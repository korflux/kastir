/**
 * Prova no Postgres real do push de rascunho de página sob concorrência (phase-6, passo 3): a
 * rota PUT real, o `DraftTransfer.ts` real, a checagem de conexão real e o `PageService` real.
 *
 * Critério provado aqui:
 *  - phase-6:A7: dois PUTs simultâneos com a MESMA URL (o mesmo hash esperado) e corpos
 *    diferentes: exatamente um grava, o outro recebe 409 CONFLICT, e o rascunho final é só o da
 *    vencedora.
 *
 * Só roda com o gate do helper aberto (`DATABASE_URL` igual a `TEST_DATABASE_URL`, loopback,
 * banco `_test`); senão a suíte é pulada sem abrir conexão. Como rodar: `AGENTS.md`, seção
 * Comandos. Os demais critérios do passo estão em `mcp-draft-transfer.test.ts`.
 *
 * Desenho sem espera fixa nem torcida pelo relógio: uma transação "dona" segura a trava da
 * linha (`db.holdRowLock`), os dois PUTs reais entram, passam pela reautorização (que lê
 * usuário, consent e token no banco, fora dessa trava) e o teste espera, por condição
 * (`pg_blocking_pids`), que os dois estejam enfileirados na trava antes de soltá-la. Sem a trava
 * no Save os PUTs não bloqueiam e o teste falha por não ver ninguém na fila, em vez de passar
 * por acaso. Os mocks de fronteira são os de `mcp-draft-transfer.test.ts`.
 */
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, expect, it, vi } from "vitest";

const bound = vi.hoisted(() => {
  const target: Record<"page" | "prisma", object | undefined> = {
    page: undefined,
    prisma: undefined,
  };
  /** Repassa cada acesso ao alvo ligado depois do gate; antes dele, não há nada a repassar. */
  const delegate = (key: "page" | "prisma") =>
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

import { PUT } from "@/app/api/mcp/pages/[pageId]/content/route";
import { issueDraftTransfer } from "@/lib/Modules/Mcp/DraftTransfer";
import { PageService, type PageDatabase } from "@/lib/Modules/Pages/Service";
import { createMediaStorage } from "@/lib/Processing/mediaStorage";
import { createPageFileStore } from "@/lib/Publishing/fileStore";

import {
  describeIntegration,
  openIntegrationDatabase,
  type IntegrationDatabase,
} from "./helpers/db";

/** SHA-256 calculado direto no `node:crypto`, independente do código sob teste. */
const sha256 = (value: string) =>
  createHash("sha256").update(value, "utf8").digest("hex");

describeIntegration(
  "push de rascunho de página sob concorrência no Postgres real",
  { timeout: 60_000 },
  () => {
    let db: IntegrationDatabase;
    let publicDir: string;

    beforeAll(async () => {
      db = await openIntegrationDatabase();
      bound.target.prisma = db.prisma;
      publicDir = await mkdtemp(join(tmpdir(), "kastir-mcp-draft-race-"));
      bound.target.page = new PageService(
        db.prisma as unknown as PageDatabase,
        createPageFileStore(publicDir),
        async (page) => `compiled:${page.content}`,
        createMediaStorage(publicDir, join(publicDir, ".staging")),
        publicDir,
      );
    });

    afterAll(async () => {
      await db?.close();
      bound.target.prisma = undefined;
      bound.target.page = undefined;
      if (publicDir) await rm(publicDir, { recursive: true, force: true });
    });

    it("phase-6:A7: dois PUTs simultâneos com a mesma URL e corpos diferentes, um grava e o outro recebe 409 CONFLICT", async () => {
      const base = "<p>base</p>";
      const connection = await db.createOauthConnection();
      const { id } = await db.createPage(base);
      const credential = issueDraftTransfer(
        {
          actor: { id: connection.userId, name: "Agent", email: "a@x.invalid" },
          userId: connection.userId,
          role: "EDITOR",
          scopes: ["cms:read", "cms:pages:write"],
          clientId: connection.clientId,
          resource: "https://public.example/api/mcp",
          requestId: "request-it",
          accessTokenId: connection.accessTokenId,
        },
        {
          kind: "page",
          method: "PUT",
          resourceId: id,
          expectedContentSha256: sha256(base),
        },
      );
      const put = (body: string) =>
        PUT(
          new Request(`https://public.example/api/mcp/pages/${id}/content`, {
            method: "PUT",
            headers: credential.headers,
            body,
          }),
          { params: Promise.resolve({ pageId: id }) },
        );

      const holder = await db.holdRowLock("Page", id);
      const pending = Promise.all([put("<p>um</p>"), put("<p>dois</p>")]);
      await holder.waitForQueued(2);
      await holder.release();
      const responses = await pending;

      const winnerIndex = responses.findIndex(
        (response) => response.status === 200,
      );
      const bodies = ["<p>um</p>", "<p>dois</p>"];
      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409,
      ]);
      const loser = responses[1 - winnerIndex]!;
      expect((await loser.json()).error.code).toBe("CONFLICT");
      // O rascunho final é só o da vencedora, e só ela foi auditada.
      const winnerBody = bodies[winnerIndex]!;
      expect(
        (await db.prisma.page.findUniqueOrThrow({ where: { id } })).content,
      ).toBe(winnerBody);
      expect(await responses[winnerIndex]!.json()).toMatchObject({
        contentSha256: sha256(winnerBody),
      });
      expect(
        await db.prisma.logEntry.findMany({
          where: { objectId: id, action: "PAGE_UPDATED" },
          select: { tool: true, source: true },
        }),
      ).toEqual([{ tool: "kastir_pages_push", source: "MCP" }]);
    });
  },
);
