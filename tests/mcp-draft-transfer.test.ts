/**
 * Pull e push de rascunho por URL assinada (phase-6, passos 3 e 4), nível unitário: a rota
 * (`handleDraftPull` e `handleDraftPush`) e as tools de páginas e scripts (`pullMcpPage`,
 * `pushMcpPage`, `pullMcpScript` e `pushMcpScript`) rodam reais; só as fronteiras são trocadas:
 * o Prisma (consent, token e usuário), o Redis do rate limit (`@upstash/ratelimit`), o env e os
 * serviços de páginas e de scripts. O caminho com Postgres real (A1, A2, A3, A5 com revogação,
 * A6, A7, A9) está em `tests/integration/mcp-draft-transfer*.test.ts`.
 *
 * Critérios provados aqui, cada título começa pelo ID:
 *  - phase-6:A4: assinatura ausente, adulterada, vencida, de outro método, id, tipo ou da finalidade de
 *    mídia responde o mesmo 404 e não lê nem grava o rascunho;
 *  - phase-6:A5: usuário com papel inválido responde 404 e não lê o rascunho (os demais casos de A5 usam
 *    o banco real);
 *  - phase-6:A8: o teto de 2.097.152 bytes, 413 acima dele, 400 para UTF-8 inválido e BOM preservado;
 *  - phase-6:A10: 429 e 503 do rate limit por par, com os tetos de leitura (120) e de mutação (30);
 *  - phase-6:A15: a assinatura não aparece no path nem na query da URL emitida (páginas e
 *    scripts);
 *  - phase-6:A3 e phase-6:A9 no nível da rota de scripts: o serviço de scripts, a tool de audit
 *    `kastir_scripts_push`, o teto de bytes de script e a lixeira (o rascunho real está na
 *    integração);
 *  - a recusa das tools sem `accessTokenId` no contexto, o envelope seguro de erro (mensagem
 *    fixa no CONFLICT, 500 genérico que registra só o nome e o `code` do erro) e a reconferência
 *    da conexão depois de ler o corpo do PUT.
 *
 * Import estático do módulo sob teste, como `tests/mcp-rate-limit.test.ts`: o
 * `vi.resetModules()` de `tests/setup.ts` não afeta referências já importadas, e a coleta
 * (sem timeout por teste) paga o carregamento do grafo.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const findUser = vi.hoisted(() => vi.fn());
const findConsent = vi.hoisted(() => vi.fn());
const findToken = vi.hoisted(() => vi.fn());
const getPage = vi.hoisted(() => vi.fn());
const updatePage = vi.hoisted(() => vi.fn());
const getSnippet = vi.hoisted(() => vi.fn());
const updateSnippet = vi.hoisted(() => vi.fn());
const { limit, Ratelimit } = vi.hoisted(() => {
  const limit = vi.fn();
  // Cada instância sabe o teto da própria janela (120 leitura, 30 mutação) e o repassa ao mock
  // de `limit`, para o teste enxergar qual bucket a rota usou.
  class Ratelimit {
    static fixedWindow = (requests: number) => ({ requests });
    private readonly requests: number;
    constructor(options: { limiter: { requests: number } }) {
      this.requests = options.limiter.requests;
    }
    limit = (key: string) => limit(key, this.requests);
  }
  return { limit, Ratelimit };
});

vi.mock("@upstash/ratelimit", () => ({ Ratelimit }));
vi.mock("@/lib/ratelimit", () => ({
  createRedisRateLimitClient: vi.fn(() => ({})),
}));
vi.mock("@/lib/env", () => ({
  env: {
    NEXTAUTH_SECRET: "test-secret-with-at-least-32-characters",
    BETTER_AUTH_URL: "http://localhost:3000",
    REDIS_URL: "redis://localhost:6379",
    AUTH_TRUST_PROXY: true,
  },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: findUser },
    oauthConsent: { findFirst: findConsent },
    oauthAccessToken: { findUnique: findToken },
  },
}));
vi.mock("@/lib/Modules/Pages/Service", () => ({
  pageService: { getPage, updatePage },
}));
vi.mock("@/lib/Modules/CustomCode/Service", () => ({
  customCodeService: { getSnippet, updateSnippet },
}));
vi.mock("@/lib/Modules/Pages/FolderService", () => ({ folderService: {} }));
vi.mock("@/lib/Modules/Settings/Service", () => ({ settingsService: {} }));

import {
  DRAFT_TRANSFER_PURPOSE,
  DRAFT_TRANSFER_SIGNATURE_HEADER,
  encodeDraftTransferHeader,
  handleDraftPull,
  handleDraftPush,
  issueDraftTransfer,
  type DraftTransferPayload,
} from "@/lib/Modules/Mcp/DraftTransfer";
import { signMcpPayload } from "@/lib/Modules/Mcp/Signature";
import { pullMcpPage, pushMcpPage } from "@/lib/Modules/Mcp/Tools/Pages";
import { pullMcpScript, pushMcpScript } from "@/lib/Modules/Mcp/Tools/Scripts";
import type { McpToolContext } from "@/lib/Modules/Mcp/Types";
import { CustomCodeDomainError } from "@/lib/Modules/CustomCode/Types";
import { PagesDomainError } from "@/lib/Modules/Pages/Types";

const HASH = "a".repeat(64);
const MAX_BYTES = 2_097_152;

const context: McpToolContext = {
  actor: { id: "user-1", name: "Editor", email: "editor@example.test" },
  userId: "user-1",
  role: "EDITOR",
  scopes: ["cms:read", "cms:pages:write", "cms:scripts:write"],
  clientId: "client-1",
  resource: "http://localhost:3000/api/mcp",
  requestId: "request-1",
  accessTokenId: "token-1",
};

/** Conexão válida: usuário EDITOR, consent com leitura e escrita de páginas e scripts e token emissor ativo. */
function allowConnection() {
  findUser.mockResolvedValue({ role: "EDITOR", isMaster: false });
  findConsent.mockResolvedValue({
    scopes: ["cms:read", "cms:pages:write", "cms:scripts:write"],
  });
  findToken.mockResolvedValue({
    clientId: "client-1",
    userId: "user-1",
    expiresAt: new Date(Date.now() + 60_000),
    revoked: null,
    oauthclient: { disabled: false },
  });
  limit.mockResolvedValue({ success: true });
}

type Kind = "page" | "script";
const SEGMENT: Record<Kind, string> = { page: "pages", script: "scripts" };

const routeUrl = (id: string, kind: Kind = "page") =>
  `http://localhost:3000/api/mcp/${SEGMENT[kind]}/${id}/content`;

/** Valor do cabeçalho de um vínculo qualquer, assinado com a finalidade do pull e push. */
function header(overrides: Partial<DraftTransferPayload> = {}): string {
  return encodeDraftTransferHeader({
    kind: "page",
    method: "GET",
    id: "page-1",
    userId: "user-1",
    clientId: "client-1",
    accessTokenId: "token-1",
    expiresAt: Math.floor(Date.now() / 1000) + 300,
    ...overrides,
  });
}

const pushHeader = (overrides: Partial<DraftTransferPayload> = {}) =>
  header({ method: "PUT", expectedContentSha256: HASH, ...overrides });

function pull(signature: string | null, id = "page-1", kind: Kind = "page") {
  return handleDraftPull(
    kind,
    id,
    new Request(routeUrl(id, kind), {
      headers: signature
        ? { [DRAFT_TRANSFER_SIGNATURE_HEADER]: signature }
        : {},
    }),
  );
}

function push(
  signature: string | null,
  body: string | Uint8Array,
  id = "page-1",
  kind: Kind = "page",
) {
  return handleDraftPush(
    kind,
    id,
    new Request(routeUrl(id, kind), {
      method: "PUT",
      headers: signature
        ? { [DRAFT_TRANSFER_SIGNATURE_HEADER]: signature }
        : {},
      body: body as BodyInit,
    }),
  );
}

async function errorOf(response: Response) {
  return (await response.json()) as {
    error: { code: string; message: string };
  };
}

/** Troca um caractere do trecho `index` (0 = payload, 1 = assinatura) do cabeçalho. */
function tamper(value: string, index: 0 | 1): string {
  const parts = value.split(".");
  const target = parts[index]!;
  const flipped = (target[0] === "A" ? "B" : "A") + target.slice(1);
  parts[index] = flipped;
  return parts.join(".");
}

beforeEach(() => {
  vi.clearAllMocks();
  allowConnection();
  getPage.mockResolvedValue({ content: "<p>draft</p>" });
  getSnippet.mockResolvedValue({ content: "console.log(1);" });
  updateSnippet.mockImplementation(
    async (_userId: string, input: { content: string }) => ({
      content: input.content,
      hasUnpublishedChanges: true,
    }),
  );
  updatePage.mockImplementation(
    async (_userId: string, input: { content: string }) => ({
      content: input.content,
      hasUnpublishedChanges: true,
    }),
  );
});

describe("phase-6:A4: credencial inválida responde 404 genérico e não toca o rascunho", () => {
  // Cada caso é uma credencial que falha por um motivo diferente; todos devem responder igual,
  // para o chamador não aprender qual parte falhou.
  const now = Math.floor(Date.now() / 1000);
  const forgedForOtherKind = header({ kind: "script" });
  // Mesmo payload e mesma codificação da credencial válida; só a chave (finalidade) difere.
  const validHeader = header();
  const validEncoded = validHeader.split(".")[0]!;
  const mediaPurposeSignature = `${validEncoded}.${signMcpPayload(null, validEncoded)}`;

  const pullCases: Array<[string, () => Promise<Response>]> = [
    ["ausente", () => pull(null)],
    ["vazia", () => pull("")],
    ["sem ponto", () => pull("semponto")],
    ["payload adulterado", () => pull(tamper(header(), 0))],
    ["assinatura adulterada", () => pull(tamper(header(), 1))],
    ["vencida", () => pull(header({ expiresAt: now - 1 }))],
    ["emitida para PUT", () => pull(pushHeader())],
    ["emitida para outro id", () => pull(header({ id: "page-2" }))],
    ["emitida para outro tipo", () => pull(forgedForOtherKind)],
    ["com a finalidade de mídia", () => pull(mediaPurposeSignature)],
  ];
  const pushCases: Array<[string, () => Promise<Response>]> = [
    ["ausente", () => push(null, "x")],
    ["assinatura adulterada", () => push(tamper(pushHeader(), 1), "x")],
    ["vencida", () => push(pushHeader({ expiresAt: now - 1 }), "x")],
    ["emitida para GET", () => push(header(), "x")],
    ["emitida para outro id", () => push(pushHeader({ id: "page-2" }), "x")],
    [
      "emitida para outro tipo",
      () => push(pushHeader({ kind: "script" }), "x"),
    ],
    [
      "sem o hash esperado no payload",
      () => push(header({ method: "PUT" }), "x"),
    ],
  ];

  it.each(pullCases)("pull com assinatura %s", async (_name, call) => {
    const response = await call();

    expect(response.status).toBe(404);
    expect((await errorOf(response)).error.code).toBe("NOT_FOUND");
    expect(getPage).not.toHaveBeenCalled();
    expect(updatePage).not.toHaveBeenCalled();
  });

  it.each(pushCases)("push com assinatura %s", async (_name, call) => {
    const response = await call();

    expect(response.status).toBe(404);
    expect((await errorOf(response)).error.code).toBe("NOT_FOUND");
    expect(getPage).not.toHaveBeenCalled();
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("devolve a mesma mensagem em todas as negações, sem revelar o motivo", async () => {
    const messages = new Set<string>();
    for (const [, call] of [...pullCases, ...pushCases]) {
      messages.add((await errorOf(await call())).error.message);
    }
    expect(messages.size).toBe(1);
  });

  it("não aceita a assinatura de mídia legada sobre o payload do pull", async () => {
    expect(mediaPurposeSignature.split(".")[0]).toBe(validEncoded);
    expect((await pull(mediaPurposeSignature)).status).toBe(404);
    expect((await pull(validHeader)).status).toBe(200);
  });
});

describe("phase-6:A5: papel inválido", () => {
  it("responde 404 e não lê o rascunho quando o usuário tem um papel fora de ADMIN e EDITOR", async () => {
    // O enum `Role` do Postgres recusa gravar este valor, então o caso vive só aqui, com o
    // Prisma mockado; os demais casos de A5 rodam no banco real.
    findUser.mockResolvedValue({ role: "OWNER", isMaster: false });

    const pulled = await pull(header());
    const pushed = await push(pushHeader(), "x");

    expect(pulled.status).toBe(404);
    expect(pushed.status).toBe(404);
    expect((await errorOf(pulled)).error.code).toBe("NOT_FOUND");
    expect(getPage).not.toHaveBeenCalled();
    expect(updatePage).not.toHaveBeenCalled();
  });
});

describe("phase-6:A8: corpo do PUT", () => {
  it("aceita o limite exato de 2.097.152 bytes e grava o corpo inteiro", async () => {
    const body = new Uint8Array(MAX_BYTES).fill(0x61);

    const response = await push(pushHeader(), body);

    expect(response.status).toBe(200);
    expect(updatePage).toHaveBeenCalledTimes(1);
    const [, input] = updatePage.mock.calls[0]!;
    expect(input.content).toHaveLength(MAX_BYTES);
    expect(await response.json()).toMatchObject({ contentBytes: MAX_BYTES });
  });

  it("recusa 2.097.153 bytes com 413 PAYLOAD_TOO_LARGE e não grava", async () => {
    const response = await push(
      pushHeader(),
      new Uint8Array(MAX_BYTES + 1).fill(0x61),
    );

    expect(response.status).toBe(413);
    expect((await errorOf(response)).error.code).toBe("PAYLOAD_TOO_LARGE");
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("recusa UTF-8 inválido com 400 VALIDATION_ERROR e não grava", async () => {
    // 0xC3 abre uma sequência de 2 bytes e 0x28 não é continuação válida.
    const response = await push(pushHeader(), new Uint8Array([0xc3, 0x28]));

    expect(response.status).toBe(400);
    expect((await errorOf(response)).error.code).toBe("VALIDATION_ERROR");
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("preserva o BOM inicial do corpo no rascunho gravado", async () => {
    const response = await push(
      pushHeader(),
      new Uint8Array([0xef, 0xbb, 0xbf, ...Buffer.from("<p>é</p>", "utf8")]),
    );

    expect(response.status).toBe(200);
    expect(updatePage.mock.calls[0]![1].content).toBe("﻿<p>é</p>");
  });

  it("repassa ao updatePage só id, content e o hash do payload assinado, com o audit MCP", async () => {
    await push(
      pushHeader({ expectedContentSha256: HASH.toUpperCase() }),
      "<p>x</p>",
    );

    expect(updatePage).toHaveBeenCalledWith(
      "user-1",
      {
        id: "page-1",
        content: "<p>x</p>",
        expectedContentSha256: HASH.toUpperCase(),
      },
      {
        source: "MCP",
        tool: "kastir_pages_push",
        resource: "http://localhost:3000/api/mcp",
        requestId: expect.any(String),
      },
    );
  });
});

describe("phase-6:A10: rate limit por par", () => {
  it("usa o bucket de leitura (120) no pull e o de mutação (30) no push, com a chave de par", async () => {
    await pull(header());
    await push(pushHeader(), "x");

    expect(limit).toHaveBeenNthCalledWith(
      1,
      expect.stringMatching(/^pair:/),
      120,
    );
    expect(limit).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/^pair:/),
      30,
    );
  });

  it("responde 429 RATE_LIMITED acima do limite e não lê nem grava", async () => {
    limit.mockResolvedValue({ success: false });

    const pulled = await pull(header());
    const pushed = await push(pushHeader(), "x");

    expect(pulled.status).toBe(429);
    expect(pushed.status).toBe(429);
    expect((await errorOf(pulled)).error.code).toBe("RATE_LIMITED");
    expect(getPage).not.toHaveBeenCalled();
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("responde 503 MCP_RATE_LIMIT_UNAVAILABLE com o Redis indisponível (falha fechada)", async () => {
    limit.mockRejectedValue(new Error("redis unavailable"));

    const pulled = await pull(header());
    const pushed = await push(pushHeader(), "x");

    expect(pulled.status).toBe(503);
    expect(pushed.status).toBe(503);
    expect((await errorOf(pulled)).error.code).toBe(
      "MCP_RATE_LIMIT_UNAVAILABLE",
    );
    expect(getPage).not.toHaveBeenCalled();
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("não gasta o rate limit com credencial negada", async () => {
    await pull(tamper(header(), 1));
    findUser.mockResolvedValue(null);
    await pull(header());

    expect(limit).not.toHaveBeenCalled();
  });
});

describe("conexão revogada durante o envio do corpo", () => {
  /**
   * Corpo em streaming que, ao ser lido, primeiro roda `beforeBody` (a "revogação") e só então
   * entrega os bytes: a autorização inicial do PUT já passou quando a leitura começa, e o
   * serviço ainda não foi chamado.
   */
  function bodyReadAfter(beforeBody: () => void, text: string) {
    // highWaterMark 0: sem ele o stream chama `pull` já na criação, antes da autorização
    // inicial; com 0 o `pull` só roda quando a rota começa a ler o corpo.
    return new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          beforeBody();
          controller.enqueue(new TextEncoder().encode(text));
          controller.close();
        },
      },
      { highWaterMark: 0 },
    );
  }

  function pushStreaming(body: ReadableStream<Uint8Array>) {
    return handleDraftPush(
      "page",
      "page-1",
      new Request(routeUrl("page-1"), {
        method: "PUT",
        headers: { [DRAFT_TRANSFER_SIGNATURE_HEADER]: pushHeader() },
        body,
        duplex: "half",
      } as RequestInit),
    );
  }

  it("phase-6:A5: token emissor revogado entre a leitura do corpo e a gravação responde 404 e não grava", async () => {
    const response = await pushStreaming(
      bodyReadAfter(
        () => findToken.mockResolvedValue(null),
        "<p>chegou depois da revogação</p>",
      ),
    );

    expect(response.status).toBe(404);
    expect((await errorOf(response)).error.code).toBe("NOT_FOUND");
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("phase-6:A5: consent sem o escopo de escrita entre a leitura do corpo e a gravação responde 404 e não grava", async () => {
    const response = await pushStreaming(
      bodyReadAfter(
        () => findConsent.mockResolvedValue({ scopes: ["cms:read"] }),
        "<p>x</p>",
      ),
    );

    expect(response.status).toBe(404);
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("não gasta uma segunda unidade do rate limit com a reconferência", async () => {
    await pushStreaming(bodyReadAfter(() => {}, "<p>ok</p>"));

    expect(updatePage).toHaveBeenCalledTimes(1);
    expect(limit).toHaveBeenCalledTimes(1);
  });
});

describe("envelope de erro das rotas", () => {
  it("mapeia CONFLICT para 409 com mensagem fixa, sem citar o hash atual do rascunho", async () => {
    updatePage.mockRejectedValue(
      new PagesDomainError(
        "CONFLICT",
        `Page was updated by another request (current contentSha256: ${"b".repeat(64)})`,
      ),
    );

    const response = await push(pushHeader(), "x");
    const text = await response.text();

    expect(response.status).toBe(409);
    expect(JSON.parse(text).error.code).toBe("CONFLICT");
    expect(text).not.toContain("b".repeat(64));
  });

  it("mapeia a lixeira (NOT_FOUND do serviço) para 404 no pull e no push", async () => {
    getPage.mockRejectedValue(
      new PagesDomainError("NOT_FOUND", "Page was not found"),
    );
    updatePage.mockRejectedValue(
      new PagesDomainError("NOT_FOUND", "Page was not found"),
    );

    expect((await pull(header())).status).toBe(404);
    expect((await push(pushHeader(), "x")).status).toBe(404);
  });

  it("devolve 500 genérico e registra no log só o nome e o code do erro, sem trecho da mensagem", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    updatePage.mockRejectedValue(
      Object.assign(
        new Error("Invalid `prisma.page.update()` content=SEGREDO-NA-MENSAGEM"),
        {
          code: "P2002",
        },
      ),
    );

    const response = await push(pushHeader(), "SEGREDO-NO-CORPO");
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(JSON.parse(text).error.code).toBe("INTERNAL_ERROR");
    expect(text).not.toContain("SEGREDO");
    expect(text).not.toContain("P2002");
    expect(error).toHaveBeenCalledTimes(1);
    // A mensagem do Prisma pode citar os argumentos da consulta (o corpo enviado): o log leva
    // só o nome e o code do erro, nenhum pedaço da mensagem.
    const logged = JSON.stringify(error.mock.calls[0]);
    expect(logged).toContain("Error");
    expect(logged).toContain("P2002");
    expect(logged).not.toContain("SEGREDO");
    expect(logged).not.toContain("prisma.page.update");
    expect(logged).not.toContain("Invalid");
    error.mockRestore();
  });

  it("entrega o corpo do pull só com as defesas de conteúdo não confiável", async () => {
    const response = await pull(header());

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toBe("attachment");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toBe("sandbox");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });
});

describe("tools kastir_pages_pull e kastir_pages_push", () => {
  it("phase-6:A15: a assinatura não aparece no path nem na query da URL emitida", async () => {
    const pulled = await pullMcpPage(context, { pageId: "page-1" });
    const pushed = await pushMcpPage(context, {
      pageId: "page-1",
      expectedContentSha256: HASH,
    });

    for (const credential of [pulled, pushed]) {
      const signatureHeader =
        credential.headers[DRAFT_TRANSFER_SIGNATURE_HEADER];
      const [payload, signature] = signatureHeader.split(".");
      const url = new URL(credential.url);

      expect(url.pathname).toBe("/api/mcp/pages/page-1/content");
      expect(url.search).toBe("");
      expect(url.hash).toBe("");
      expect(url.username + url.password).toBe("");
      expect(credential.url).not.toContain(signature);
      expect(credential.url).not.toContain(payload);
    }
  });

  it("devolve só url, método, cabeçalho e validade de 300 s, nunca o conteúdo", async () => {
    getPage.mockResolvedValue({ id: "page-1", content: "<p>CONTEUDO</p>" });
    const before = Math.floor(Date.now() / 1000);

    const pulled = await pullMcpPage(context, { pageId: "page-1" });
    const pushed = await pushMcpPage(context, {
      pageId: "page-1",
      expectedContentSha256: HASH,
    });

    expect(Object.keys(pulled).sort()).toEqual(
      ["expiresAt", "headers", "method", "pageId", "url"].sort(),
    );
    expect(pulled.method).toBe("GET");
    expect(pushed.method).toBe("PUT");
    expect(pulled.expiresAt - before).toBeGreaterThanOrEqual(300);
    expect(pulled.expiresAt - before).toBeLessThanOrEqual(302);
    expect(JSON.stringify([pulled, pushed])).not.toContain("CONTEUDO");
  });

  it("emite uma credencial que a rota aceita e que vale só para o método emitido", async () => {
    const pulled = await pullMcpPage(context, { pageId: "page-1" });
    const pushed = await pushMcpPage(context, {
      pageId: "page-1",
      expectedContentSha256: HASH,
    });

    expect((await pull(pulled.headers["X-Kastir-Signature"])).status).toBe(200);
    expect((await push(pushed.headers["X-Kastir-Signature"], "x")).status).toBe(
      200,
    );
    expect((await push(pulled.headers["X-Kastir-Signature"], "x")).status).toBe(
      404,
    );
    expect((await pull(pushed.headers["X-Kastir-Signature"])).status).toBe(404);
  });

  it("recusa sem accessTokenId no contexto, sem emitir URL", async () => {
    const withoutToken = { ...context, accessTokenId: undefined };

    await expect(
      pullMcpPage(withoutToken, { pageId: "page-1" }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });
    await expect(
      pushMcpPage(withoutToken, {
        pageId: "page-1",
        expectedContentSha256: HASH,
      }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });
    expect(() =>
      issueDraftTransfer(withoutToken, {
        kind: "page",
        method: "GET",
        resourceId: "page-1",
      }),
    ).toThrow(expect.objectContaining({ code: "UNAUTHENTICATED" }));
  });

  it("exige o escopo de cada tool: cms:read no pull e cms:pages:write no push", async () => {
    await expect(
      pullMcpPage(
        { ...context, scopes: ["cms:pages:write"] },
        { pageId: "page-1" },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      pushMcpPage(
        { ...context, scopes: ["cms:read"] },
        { pageId: "page-1", expectedContentSha256: HASH },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("falha na emissão quando a página não existe ou está na lixeira", async () => {
    getPage.mockRejectedValue(
      new PagesDomainError("NOT_FOUND", "Page was not found"),
    );

    await expect(
      pullMcpPage(context, { pageId: "page-gone" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("vincula o hash esperado em minúsculas ao payload assinado do push", async () => {
    const pushed = await pushMcpPage(context, {
      pageId: "page-1",
      expectedContentSha256: "ABCDEF".padEnd(64, "0"),
    });

    const payload = JSON.parse(
      Buffer.from(
        pushed.headers["X-Kastir-Signature"].split(".")[0]!,
        "base64url",
      ).toString("utf8"),
    );
    expect(payload).toMatchObject({
      kind: "page",
      method: "PUT",
      id: "page-1",
      userId: "user-1",
      clientId: "client-1",
      accessTokenId: "token-1",
      expectedContentSha256: "abcdef".padEnd(64, "0"),
    });
    expect(DRAFT_TRANSFER_PURPOSE).not.toBe("");
  });
});

describe("scripts: rota de pull e push sobre o serviço de scripts", () => {
  const scriptPull = (overrides: Partial<DraftTransferPayload> = {}) =>
    header({ kind: "script", id: "script-1", ...overrides });
  const scriptPush = (overrides: Partial<DraftTransferPayload> = {}) =>
    scriptPull({ method: "PUT", expectedContentSha256: HASH, ...overrides });

  it("phase-6:A3: o pull lê o rascunho pelo serviço de scripts, com os cabeçalhos de conteúdo não confiável", async () => {
    getSnippet.mockResolvedValue({ content: "window.a = '🚀';\r\n" });

    const response = await pull(scriptPull(), "script-1", "script");

    expect(response.status).toBe(200);
    expect(getSnippet).toHaveBeenCalledWith("script-1");
    expect(getPage).not.toHaveBeenCalled();
    expect(await response.text()).toBe("window.a = '🚀';\r\n");
    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toBe("attachment");
    expect(response.headers.get("content-security-policy")).toBe("sandbox");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-content-sha256")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("phase-6:A3: o push grava só o código pelo serviço de scripts, com o audit kastir_scripts_push", async () => {
    const response = await push(
      scriptPush(),
      "console.log(2);",
      "script-1",
      "script",
    );

    expect(response.status).toBe(200);
    expect(updateSnippet).toHaveBeenCalledWith(
      "user-1",
      {
        id: "script-1",
        content: "console.log(2);",
        expectedContentSha256: HASH,
      },
      {
        source: "MCP",
        tool: "kastir_scripts_push",
        resource: "http://localhost:3000/api/mcp",
        requestId: expect.any(String),
      },
    );
    expect(updatePage).not.toHaveBeenCalled();
    expect(await response.json()).toMatchObject({
      contentBytes: Buffer.byteLength("console.log(2);", "utf8"),
      hasUnpublishedChanges: true,
    });
  });

  it("phase-6:A8: o teto do script é 2.097.152 bytes, com 413 acima dele", async () => {
    const atLimit = await push(
      scriptPush(),
      new Uint8Array(MAX_BYTES).fill(0x61),
      "script-1",
      "script",
    );
    const overLimit = await push(
      scriptPush(),
      new Uint8Array(MAX_BYTES + 1).fill(0x61),
      "script-1",
      "script",
    );

    expect(atLimit.status).toBe(200);
    expect(overLimit.status).toBe(413);
    expect(updateSnippet).toHaveBeenCalledTimes(1);
  });

  it("phase-6:A9: script na lixeira (NOT_FOUND do serviço) responde 404 no pull e no push", async () => {
    const trashed = new CustomCodeDomainError(
      "NOT_FOUND",
      "Snippet was not found",
    );
    getSnippet.mockRejectedValue(trashed);
    updateSnippet.mockRejectedValue(trashed);

    const pulled = await pull(scriptPull(), "script-1", "script");
    const pushed = await push(scriptPush(), "x", "script-1", "script");

    expect(pulled.status).toBe(404);
    expect(pushed.status).toBe(404);
    expect((await errorOf(pulled)).error.code).toBe("NOT_FOUND");
    expect((await errorOf(pushed)).error.code).toBe("NOT_FOUND");
  });

  it("phase-6:A4: a credencial de página não vale na rota de script, nem a de script na de página", async () => {
    const pageOnScript = await pull(
      header({ id: "script-1" }),
      "script-1",
      "script",
    );
    const scriptOnPage = await pull(
      scriptPull({ id: "page-1" }),
      "page-1",
      "page",
    );
    const pagePushOnScript = await push(
      pushHeader({ id: "script-1" }),
      "x",
      "script-1",
      "script",
    );

    for (const response of [pageOnScript, scriptOnPage, pagePushOnScript]) {
      expect(response.status).toBe(404);
      expect((await errorOf(response)).error.code).toBe("NOT_FOUND");
    }
    expect(getSnippet).not.toHaveBeenCalled();
    expect(getPage).not.toHaveBeenCalled();
    expect(updateSnippet).not.toHaveBeenCalled();
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("phase-6:A5: consent mais recente sem cms:scripts:write nega o push de script, mas não o de página", async () => {
    findConsent.mockResolvedValue({ scopes: ["cms:read", "cms:pages:write"] });

    const scriptPushed = await push(scriptPush(), "x", "script-1", "script");
    const pagePushed = await push(pushHeader(), "x");

    expect(scriptPushed.status).toBe(404);
    expect(pagePushed.status).toBe(200);
    expect(updateSnippet).not.toHaveBeenCalled();
  });

  it("phase-6:A5: a reconferência depois do corpo também vale para scripts", async () => {
    const stream = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          findToken.mockResolvedValue(null);
          controller.enqueue(new TextEncoder().encode("x"));
          controller.close();
        },
      },
      { highWaterMark: 0 },
    );

    const response = await handleDraftPush(
      "script",
      "script-1",
      new Request(routeUrl("script-1", "script"), {
        method: "PUT",
        headers: { [DRAFT_TRANSFER_SIGNATURE_HEADER]: scriptPush() },
        body: stream,
        duplex: "half",
      } as RequestInit),
    );

    expect(response.status).toBe(404);
    expect(updateSnippet).not.toHaveBeenCalled();
  });
});

describe("tools kastir_scripts_pull e kastir_scripts_push", () => {
  it("phase-6:A15: a assinatura não aparece no path nem na query da URL emitida", async () => {
    const pulled = await pullMcpScript(context, { scriptId: "script-1" });
    const pushed = await pushMcpScript(context, {
      scriptId: "script-1",
      expectedContentSha256: HASH,
    });

    for (const credential of [pulled, pushed]) {
      const [payload, signature] =
        credential.headers[DRAFT_TRANSFER_SIGNATURE_HEADER].split(".");
      const url = new URL(credential.url);

      expect(url.pathname).toBe("/api/mcp/scripts/script-1/content");
      expect(url.search).toBe("");
      expect(url.hash).toBe("");
      expect(url.username + url.password).toBe("");
      expect(credential.url).not.toContain(signature);
      expect(credential.url).not.toContain(payload);
    }
  });

  it("devolve só scriptId, url, método, cabeçalho e validade de 300 s, nunca o código", async () => {
    getSnippet.mockResolvedValue({
      id: "script-1",
      content: "SEGREDO-DO-CODIGO",
    });
    const before = Math.floor(Date.now() / 1000);

    const pulled = await pullMcpScript(context, { scriptId: "script-1" });
    const pushed = await pushMcpScript(context, {
      scriptId: "script-1",
      expectedContentSha256: HASH,
    });

    expect(Object.keys(pulled).sort()).toEqual(
      ["expiresAt", "headers", "method", "scriptId", "url"].sort(),
    );
    expect(pulled.method).toBe("GET");
    expect(pushed.method).toBe("PUT");
    expect(pulled.expiresAt - before).toBeGreaterThanOrEqual(300);
    expect(pulled.expiresAt - before).toBeLessThanOrEqual(302);
    expect(JSON.stringify([pulled, pushed])).not.toContain("SEGREDO");
  });

  it("emite uma credencial que a rota de scripts aceita, só para o método e o tipo emitidos", async () => {
    const pulled = await pullMcpScript(context, { scriptId: "script-1" });
    const pushed = await pushMcpScript(context, {
      scriptId: "script-1",
      expectedContentSha256: HASH,
    });
    const pullSignature = pulled.headers["X-Kastir-Signature"];
    const pushSignature = pushed.headers["X-Kastir-Signature"];

    expect((await pull(pullSignature, "script-1", "script")).status).toBe(200);
    expect((await push(pushSignature, "x", "script-1", "script")).status).toBe(
      200,
    );
    expect((await push(pullSignature, "x", "script-1", "script")).status).toBe(
      404,
    );
    expect((await pull(pullSignature, "script-1", "page")).status).toBe(404);
  });

  it("recusa sem accessTokenId no contexto, sem emitir URL", async () => {
    const withoutToken = { ...context, accessTokenId: undefined };

    await expect(
      pullMcpScript(withoutToken, { scriptId: "script-1" }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });
    await expect(
      pushMcpScript(withoutToken, {
        scriptId: "script-1",
        expectedContentSha256: HASH,
      }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });
    expect(getSnippet).not.toHaveBeenCalled();
  });

  it("exige o escopo de cada tool: cms:read no pull e cms:scripts:write no push", async () => {
    await expect(
      pullMcpScript(
        { ...context, scopes: ["cms:scripts:write"] },
        { scriptId: "script-1" },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      pushMcpScript(
        { ...context, scopes: ["cms:read", "cms:pages:write"] },
        { scriptId: "script-1", expectedContentSha256: HASH },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("falha na emissão quando o script não existe ou está na lixeira", async () => {
    getSnippet.mockRejectedValue(
      new CustomCodeDomainError("NOT_FOUND", "Snippet was not found"),
    );

    await expect(
      pullMcpScript(context, { scriptId: "script-gone" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("vincula tipo script, id e o hash esperado em minúsculas ao payload assinado do push", async () => {
    const pushed = await pushMcpScript(context, {
      scriptId: "script-1",
      expectedContentSha256: "ABCDEF".padEnd(64, "0"),
    });

    const payload = JSON.parse(
      Buffer.from(
        pushed.headers["X-Kastir-Signature"].split(".")[0]!,
        "base64url",
      ).toString("utf8"),
    );
    expect(payload).toMatchObject({
      kind: "script",
      method: "PUT",
      id: "script-1",
      expectedContentSha256: "abcdef".padEnd(64, "0"),
    });
  });
});
