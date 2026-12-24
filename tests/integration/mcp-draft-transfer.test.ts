/**
 * Prova no Postgres real do pull e do push de rascunho de página e de script por URL assinada
 * (phase-6, passos 3 e 4): as rotas reais (`app/api/mcp/pages/[pageId]/content/route.ts` e
 * `app/api/mcp/scripts/[scriptId]/content/route.ts`), o `DraftTransfer.ts` real, a checagem de
 * conexão real (`Connections.ts`: consent mais recente, access token emissor e usuário lidos do
 * banco de teste) e os serviços reais de páginas (`PageService`) e de scripts
 * (`CustomCodeService`).
 *
 * Critérios provados aqui, cada título começa pelo ID da phase:
 *  - phase-6:A1: o GET devolve os bytes exatos do rascunho (CRLF, caracteres fora do BMP, BOM),
 *    o `X-Content-Sha256` e os cabeçalhos de conteúdo não confiável;
 *  - phase-6:A2: o PUT grava só o rascunho (não publica nem cria revisão), responde
 *    `contentSha256`, `contentBytes` e `hasUnpublishedChanges`, e o log leva source MCP e a tool
 *    `kastir_pages_push`; o BOM enviado chega ao rascunho e volta no pull;
 *  - phase-6:A3: o mesmo ciclo para o rascunho de um script (`kastir_scripts_push` no log);
 *  - phase-6:A5: URL emitida antes de uma revogação real (`revokeMcpConnection`), mesmo com nova
 *    autorização do par dentro da validade, com o usuário da conexão removido do banco ou com o
 *    consent mais recente do par sem o escopo exigido responde 404 e não grava; o mesmo vale
 *    para a revogação real que acontece enquanto o corpo do PUT ainda está sendo enviado;
 *  - phase-6:A6: rascunho alterado depois da emissão da URL de push responde 409 e fica intacto;
 *  - phase-6:A9: página ou script na lixeira responde 404 no GET e no PUT.
 * A7 (PUTs simultâneos) está em `mcp-draft-transfer-concurrency.test.ts`. O papel inválido de A5
 * (que o enum `Role` do Postgres não deixa gravar) e as variantes de assinatura de A4 estão em
 * `tests/mcp-draft-transfer.test.ts`.
 *
 * Só roda com o gate do helper aberto (`DATABASE_URL` igual a `TEST_DATABASE_URL`, loopback,
 * banco `_test`); senão a suíte é pulada sem abrir conexão. Como rodar: `AGENTS.md`, seção
 * Comandos.
 *
 * Mocks só na fronteira do processo: `@/lib/env` (o módulo real valida o ambiente inteiro ao ser
 * importado, o que quebraria a coleta quando o gate está fechado), o Redis do rate limit
 * (`@upstash/ratelimit`), a fila de publicação e o singleton `pageService`, trocado por uma
 * instância da classe real ligada ao banco de teste em `beforeAll` (o gate decide depois da
 * coleta, então o singleton só pode repassar a chamada). `@/lib/prisma` também repassa ao client
 * do banco de teste, para `Connections.ts` e o `DraftTransfer.ts` consultarem o banco real.
 */
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const bound = vi.hoisted(() => {
  const target: Record<"page" | "snippet" | "prisma", object | undefined> = {
    page: undefined,
    snippet: undefined,
    prisma: undefined,
  };
  /** Repassa cada acesso ao alvo ligado depois do gate; antes dele, não há nada a repassar. */
  const delegate = (key: "page" | "snippet" | "prisma") =>
    new Proxy(
      {},
      {
        get: (_proxied, property) => {
          const service = target[key] as
            Record<string | symbol, unknown> | undefined;
          const value = service?.[property];
          return typeof value === "function"
            ? (value as (...args: unknown[]) => unknown).bind(service)
            : value;
        },
      },
    );
  return { target, delegate };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  env: {
    NEXTAUTH_SECRET: "test-secret-with-at-least-32-characters",
    BETTER_AUTH_URL: "http://localhost:3000",
    REDIS_URL: "redis://localhost:6379",
    AUTH_TRUST_PROXY: true,
  },
}));
vi.mock("@upstash/ratelimit", () => {
  class Ratelimit {
    static fixedWindow = () => ({});
    limit = async () => ({ success: true });
  }
  return { Ratelimit };
});
vi.mock("@/lib/ratelimit", () => ({
  createRedisRateLimitClient: vi.fn(() => ({})),
}));
vi.mock("@/lib/prisma", () => ({ prisma: bound.delegate("prisma") }));
vi.mock("@/lib/Publishing/queue", () => ({
  TRACKED_JOB_RETENTION: { age: 3600, count: 1000 },
  getPublishingQueue: vi.fn(),
}));
vi.mock("@/lib/Modules/Pages/FolderService", () => ({ folderService: {} }));
vi.mock("@/lib/Modules/Settings/Service", () => ({ settingsService: {} }));
vi.mock("@/lib/Modules/Pages/Service", async (importActual) => {
  const actual =
    await importActual<typeof import("@/lib/Modules/Pages/Service")>();
  return { ...actual, pageService: bound.delegate("page") };
});
vi.mock("@/lib/Modules/CustomCode/Service", async (importActual) => {
  const actual =
    await importActual<typeof import("@/lib/Modules/CustomCode/Service")>();
  return { ...actual, customCodeService: bound.delegate("snippet") };
});

import {
  GET as GET_PAGE,
  PUT as PUT_PAGE,
} from "@/app/api/mcp/pages/[pageId]/content/route";
import {
  GET as GET_SCRIPT,
  PUT as PUT_SCRIPT,
} from "@/app/api/mcp/scripts/[scriptId]/content/route";
import { CustomCodeService } from "@/lib/Modules/CustomCode/Service";
import { revokeMcpConnection } from "@/lib/Modules/Mcp/Connections";
import { issueDraftTransfer } from "@/lib/Modules/Mcp/DraftTransfer";
import type { McpToolContext } from "@/lib/Modules/Mcp/Types";
import { PageService, type PageDatabase } from "@/lib/Modules/Pages/Service";
import { createMediaStorage } from "@/lib/Processing/mediaStorage";
import { createPageFileStore } from "@/lib/Publishing/fileStore";

import {
  describeIntegration,
  openIntegrationDatabase,
  type IntegrationDatabase,
  type OauthConnection,
} from "./helpers/db";

/** SHA-256 calculado direto no `node:crypto`, independente do código sob teste. */
const sha256 = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");

/** Rascunho com tudo o que costuma quebrar um ciclo de ida e volta de texto. */
const DRAFT = "<p>\r\n  texto  \r\n</p>   \r\n🚀 é   \n";

describeIntegration(
  "pull e push de rascunho de página e de script no Postgres real",
  { timeout: 60_000 },
  () => {
    let db: IntegrationDatabase;
    let publicDir: string;
    let connection: OauthConnection;

    beforeAll(async () => {
      db = await openIntegrationDatabase();
      bound.target.prisma = db.prisma;
      publicDir = await mkdtemp(join(tmpdir(), "kastir-mcp-draft-transfer-"));
      bound.target.page = new PageService(
        db.prisma as unknown as PageDatabase,
        createPageFileStore(publicDir),
        async (page) => `compiled:${page.content}`,
        createMediaStorage(publicDir, join(publicDir, ".staging")),
        publicDir,
      );
      bound.target.snippet = new CustomCodeService(
        db.prisma as never,
        { add: vi.fn(async () => ({ id: "job-id" })) } as never,
      );
    });

    afterAll(async () => {
      await db?.close();
      bound.target.prisma = undefined;
      bound.target.page = undefined;
      bound.target.snippet = undefined;
      if (publicDir) await rm(publicDir, { recursive: true, force: true });
    });

    // Conexão nova por teste: os casos de A5 revogam, removem e reautorizam o par.
    beforeEach(async () => {
      connection = await db.createOauthConnection();
    });

    /** Contexto MCP da conexão, o que as tools usariam para emitir a URL. */
    const toolContext = (): McpToolContext => ({
      actor: { id: connection.userId, name: "Agent", email: "a@x.invalid" },
      userId: connection.userId,
      role: "EDITOR",
      scopes: ["cms:read", "cms:pages:write", "cms:scripts:write"],
      clientId: connection.clientId,
      resource: "https://public.example/api/mcp",
      requestId: "request-it",
      accessTokenId: connection.accessTokenId,
    });

    const pullCredential = (
      pageId: string,
      accessTokenId = connection.accessTokenId,
    ) =>
      issueDraftTransfer(
        { ...toolContext(), accessTokenId },
        { kind: "page", method: "GET", resourceId: pageId },
      );

    const pushCredential = (
      pageId: string,
      expectedContentSha256: string,
      accessTokenId = connection.accessTokenId,
    ) =>
      issueDraftTransfer(
        { ...toolContext(), accessTokenId },
        {
          kind: "page",
          method: "PUT",
          resourceId: pageId,
          expectedContentSha256,
        },
      );

    /** Chama o GET da rota real com o cabeçalho de uma credencial emitida. */
    function pull(
      pageId: string,
      credential: { headers: Record<string, string> },
    ) {
      return GET_PAGE(
        new Request(`https://public.example/api/mcp/pages/${pageId}/content`, {
          headers: credential.headers,
        }),
        { params: Promise.resolve({ pageId }) },
      );
    }

    /** Chama o PUT da rota real com corpo cru. */
    function push(
      pageId: string,
      credential: { headers: Record<string, string> },
      body: string | Uint8Array,
    ) {
      return PUT_PAGE(
        new Request(`https://public.example/api/mcp/pages/${pageId}/content`, {
          method: "PUT",
          headers: credential.headers,
          body: body as BodyInit,
        }),
        { params: Promise.resolve({ pageId }) },
      );
    }

    /** Credenciais, GET e PUT das rotas de scripts (mesmo `DraftTransfer.ts`, tipo `script`). */
    const scriptPullCredential = (scriptId: string) =>
      issueDraftTransfer(toolContext(), {
        kind: "script",
        method: "GET",
        resourceId: scriptId,
      });

    const scriptPushCredential = (
      scriptId: string,
      expectedContentSha256: string,
    ) =>
      issueDraftTransfer(toolContext(), {
        kind: "script",
        method: "PUT",
        resourceId: scriptId,
        expectedContentSha256,
      });

    function pullScript(
      scriptId: string,
      credential: { headers: Record<string, string> },
    ) {
      return GET_SCRIPT(
        new Request(
          `https://public.example/api/mcp/scripts/${scriptId}/content`,
          { headers: credential.headers },
        ),
        { params: Promise.resolve({ scriptId }) },
      );
    }

    function pushScript(
      scriptId: string,
      credential: { headers: Record<string, string> },
      body: string | Uint8Array,
    ) {
      return PUT_SCRIPT(
        new Request(
          `https://public.example/api/mcp/scripts/${scriptId}/content`,
          {
            method: "PUT",
            headers: credential.headers,
            body: body as BodyInit,
          },
        ),
        { params: Promise.resolve({ scriptId }) },
      );
    }

    const readSnippet = (id: string) =>
      db.prisma.snippet.findUniqueOrThrow({ where: { id } });

    const savedScriptLogs = (scriptId: string) =>
      db.prisma.logEntry.findMany({
        where: { objectId: scriptId, action: "SCRIPT_UPDATED" },
        select: { tool: true, source: true, userId: true },
      });

    const readPage = (id: string) =>
      db.prisma.page.findUniqueOrThrow({ where: { id } });

    const savedLogs = (pageId: string) =>
      db.prisma.logEntry.findMany({
        where: { objectId: pageId, action: "PAGE_UPDATED" },
        select: { tool: true, source: true, userId: true },
      });

    it("phase-6:A1: o GET devolve os bytes exatos do rascunho, o hash e os cabeçalhos de conteúdo não confiável", async () => {
      const { id } = await db.createPage(DRAFT);

      const response = await pull(id, pullCredential(id));

      expect(response.status).toBe(200);
      const bytes = Buffer.from(await response.arrayBuffer());
      expect(bytes.equals(Buffer.from(DRAFT, "utf8"))).toBe(true);
      expect(response.headers.get("x-content-sha256")).toBe(sha256(DRAFT));
      expect(response.headers.get("content-type")).toBe(
        "text/plain; charset=utf-8",
      );
      expect(response.headers.get("content-disposition")).toBe("attachment");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("content-security-policy")).toBe("sandbox");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    });

    it("phase-6:A2: o PUT grava só o rascunho, responde o hash e os bytes e audita a tool kastir_pages_push", async () => {
      const original = "<p>antes</p>";
      const edited = "<p>depois\r\n🚀</p>";
      const { id } = await db.createPage(original);

      const response = await push(
        id,
        pushCredential(id, sha256(original)),
        edited,
      );

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        contentSha256: sha256(edited),
        contentBytes: Buffer.byteLength(edited, "utf8"),
        hasUnpublishedChanges: true,
      });
      const page = await readPage(id);
      expect(page.content).toBe(edited);
      // Não publica: continua rascunho, sem ponteiro publicado nem revisão.
      expect(page.status).toBe("DRAFT");
      expect(page.publishedRevisionId).toBeNull();
      expect(
        await db.prisma.pageRevision.count({ where: { pageId: id } }),
      ).toBe(0);
      expect(await savedLogs(id)).toEqual([
        { tool: "kastir_pages_push", source: "MCP", userId: connection.userId },
      ]);
    });

    it("phase-6:A2: o BOM enviado chega ao rascunho e volta byte a byte no pull seguinte", async () => {
      const { id } = await db.createPage("<p>sem bom</p>");
      const withBom = Buffer.concat([
        Buffer.from([0xef, 0xbb, 0xbf]),
        Buffer.from("<p>com bom</p>", "utf8"),
      ]);

      const pushed = await push(
        id,
        pushCredential(id, sha256("<p>sem bom</p>")),
        withBom,
      );
      const pulled = await pull(id, pullCredential(id));

      expect(pushed.status).toBe(200);
      expect((await readPage(id)).content).toBe("﻿<p>com bom</p>");
      expect(Buffer.from(await pulled.arrayBuffer()).equals(withBom)).toBe(
        true,
      );
    });

    it("phase-6:A6: rascunho alterado depois da emissão responde 409 CONFLICT e fica intacto", async () => {
      const { id } = await db.createPage("<p>v1</p>");
      const credential = pushCredential(id, sha256("<p>v1</p>"));
      await db.prisma.page.update({
        where: { id },
        data: { content: "<p>v2 de outro autor</p>" },
      });

      const response = await push(id, credential, "<p>minha edição</p>");

      expect(response.status).toBe(409);
      expect((await response.json()).error.code).toBe("CONFLICT");
      expect((await readPage(id)).content).toBe("<p>v2 de outro autor</p>");
      expect(await savedLogs(id)).toEqual([]);
    });

    it("phase-6:A9: página na lixeira responde 404 no GET e no PUT e não grava", async () => {
      const { id } = await db.createPage("<p>na lixeira</p>");
      const pullable = pullCredential(id);
      const pushable = pushCredential(id, sha256("<p>na lixeira</p>"));
      await db.prisma.page.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      const pulled = await pull(id, pullable);
      const pushed = await push(id, pushable, "<p>tentativa</p>");

      expect(pulled.status).toBe(404);
      expect(pushed.status).toBe(404);
      expect((await pulled.json()).error.code).toBe("NOT_FOUND");
      expect((await pushed.json()).error.code).toBe("NOT_FOUND");
      expect((await readPage(id)).content).toBe("<p>na lixeira</p>");
      expect(await savedLogs(id)).toEqual([]);
    });

    it("phase-6:A5: URL emitida antes da revogação não vale, mesmo com nova autorização do par", async () => {
      const { id } = await db.createPage("<p>base</p>");
      const pullable = pullCredential(id);
      const pushable = pushCredential(id, sha256("<p>base</p>"));
      // Controle: antes da revogação a mesma credencial funciona.
      expect((await pull(id, pullable)).status).toBe(200);

      await revokeMcpConnection(
        connection.consentId,
        connection.userId,
        "EDITOR",
      );
      const again = await db.authorizeAgain(connection);

      expect((await pull(id, pullable)).status).toBe(404);
      const pushed = await push(id, pushable, "<p>depois da revogação</p>");
      expect(pushed.status).toBe(404);
      expect((await pushed.json()).error.code).toBe("NOT_FOUND");
      expect((await readPage(id)).content).toBe("<p>base</p>");
      expect(await savedLogs(id)).toEqual([]);
      // A nova autorização emite credenciais novas, presas ao token novo, e elas valem.
      expect(
        (await pull(id, pullCredential(id, again.accessTokenId))).status,
      ).toBe(200);
    });

    it("phase-6:A5: usuário da conexão removido do banco responde 404 e não grava", async () => {
      const { id } = await db.createPage("<p>base</p>");
      const pullable = pullCredential(id);
      const pushable = pushCredential(id, sha256("<p>base</p>"));
      await db.prisma.user.delete({ where: { id: connection.userId } });

      const pulled = await pull(id, pullable);
      const pushed = await push(id, pushable, "<p>sem usuário</p>");

      expect(pulled.status).toBe(404);
      expect(pushed.status).toBe(404);
      expect((await readPage(id)).content).toBe("<p>base</p>");
      expect(await savedLogs(id)).toEqual([]);
    });

    it("phase-6:A5: consent mais recente do par sem o escopo exigido responde 404 e não grava", async () => {
      const { id } = await db.createPage("<p>base</p>");
      const pullable = pullCredential(id);
      const pushable = pushCredential(id, sha256("<p>base</p>"));
      // O consent novo cobre só leitura; o token emissor antigo continua ativo e o consent
      // antigo ainda tem a escrita: só o consent mais recente decide.
      await db.authorizeAgain(connection, ["cms:read"]);

      const pushed = await push(id, pushable, "<p>sem escrita</p>");

      expect(pushed.status).toBe(404);
      expect((await readPage(id)).content).toBe("<p>base</p>");
      expect(await savedLogs(id)).toEqual([]);
      // Controle: o pull pede só cms:read, que o consent mais recente tem.
      expect((await pull(id, pullable)).status).toBe(200);
    });

    it("phase-6:A5: revogação real durante o envio do corpo responde 404 e não grava", async () => {
      const { id } = await db.createPage("<p>base</p>");
      const credential = pushCredential(id, sha256("<p>base</p>"));
      // Corpo em streaming sem fila (highWaterMark 0): o `pull` só roda quando a rota começa a
      // ler, isto é, depois da autorização inicial do PUT e antes de chamar o serviço. A
      // revogação é a real e acontece dentro desse envio, sem espera por tempo.
      const body = new ReadableStream<Uint8Array>(
        {
          async pull(controller) {
            await revokeMcpConnection(
              connection.consentId,
              connection.userId,
              "EDITOR",
            );
            controller.enqueue(
              new TextEncoder().encode("<p>chegou depois da revogação</p>"),
            );
            controller.close();
          },
        },
        { highWaterMark: 0 },
      );

      const response = await PUT_PAGE(
        new Request(`https://public.example/api/mcp/pages/${id}/content`, {
          method: "PUT",
          headers: credential.headers,
          body,
          duplex: "half",
        } as RequestInit),
        { params: Promise.resolve({ pageId: id }) },
      );

      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe("NOT_FOUND");
      expect((await readPage(id)).content).toBe("<p>base</p>");
      expect(await savedLogs(id)).toEqual([]);
    });

    it("phase-6:A3: o GET devolve os bytes exatos do rascunho do script e o PUT grava só o rascunho, com o audit kastir_scripts_push", async () => {
      const original = "window.a = '🚀';\r\nconsole.log(1);  \n";
      const edited = "window.a = '🚀';\r\nconsole.log(2);  \n";
      const { id } = await db.createSnippet(original);

      const pulled = await pullScript(id, scriptPullCredential(id));

      expect(pulled.status).toBe(200);
      expect(
        Buffer.from(await pulled.arrayBuffer()).equals(
          Buffer.from(original, "utf8"),
        ),
      ).toBe(true);
      expect(pulled.headers.get("x-content-sha256")).toBe(sha256(original));
      expect(pulled.headers.get("content-type")).toBe(
        "text/plain; charset=utf-8",
      );
      expect(pulled.headers.get("content-disposition")).toBe("attachment");
      expect(pulled.headers.get("content-security-policy")).toBe("sandbox");
      expect(pulled.headers.get("x-content-type-options")).toBe("nosniff");
      expect(pulled.headers.get("cache-control")).toBe("private, no-store");
      expect(pulled.headers.get("referrer-policy")).toBe("no-referrer");

      const pushed = await pushScript(
        id,
        scriptPushCredential(id, sha256(original)),
        edited,
      );

      expect(pushed.status).toBe(200);
      expect(await pushed.json()).toEqual({
        contentSha256: sha256(edited),
        contentBytes: Buffer.byteLength(edited, "utf8"),
        hasUnpublishedChanges: true,
      });
      const script = await readSnippet(id);
      expect(script.content).toBe(edited);
      // Não publica: continua rascunho, sem ponteiro publicado nem revisão.
      expect(script.status).toBe("DRAFT");
      expect(script.publishedRevisionId).toBeNull();
      expect(
        await db.prisma.snippetRevision.count({ where: { snippetId: id } }),
      ).toBe(0);
      expect(await savedScriptLogs(id)).toEqual([
        {
          tool: "kastir_scripts_push",
          source: "MCP",
          userId: connection.userId,
        },
      ]);
    });

    it("phase-6:A9: script na lixeira responde 404 no GET e no PUT e não grava", async () => {
      const { id } = await db.createSnippet("console.log('na lixeira');");
      const pullable = scriptPullCredential(id);
      const pushable = scriptPushCredential(
        id,
        sha256("console.log('na lixeira');"),
      );
      await db.prisma.snippet.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      const pulled = await pullScript(id, pullable);
      const pushed = await pushScript(id, pushable, "console.log('x');");

      expect(pulled.status).toBe(404);
      expect(pushed.status).toBe(404);
      expect((await pulled.json()).error.code).toBe("NOT_FOUND");
      expect((await pushed.json()).error.code).toBe("NOT_FOUND");
      expect((await readSnippet(id)).content).toBe(
        "console.log('na lixeira');",
      );
      expect(await savedScriptLogs(id)).toEqual([]);
    });

    it("phase-6:A6: script alterado depois da emissão responde 409 CONFLICT e fica intacto", async () => {
      const { id } = await db.createSnippet("console.log(1);");
      const credential = scriptPushCredential(id, sha256("console.log(1);"));
      await db.prisma.snippet.update({
        where: { id },
        data: { content: "console.log('de outro autor');" },
      });

      const response = await pushScript(id, credential, "console.log('meu');");

      expect(response.status).toBe(409);
      expect((await response.json()).error.code).toBe("CONFLICT");
      expect((await readSnippet(id)).content).toBe(
        "console.log('de outro autor');",
      );
      expect(await savedScriptLogs(id)).toEqual([]);
    });
  },
);
