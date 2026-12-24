/**
 * Transferência do rascunho de páginas e scripts por URL assinada: o agente
 * com shell baixa o rascunho com `curl` (pull), edita o arquivo local e o
 * devolve com `curl -X PUT` (push), sem o conteúdo passar pelo modelo.
 * Publicar continua sendo `kastir_pages_publish` e `kastir_scripts_publish`.
 *
 * Responsabilidade: tudo o que a credencial curta exige, num lugar só.
 *  1. Emissão (`issueDraftTransfer`, chamada pelas tools): URL só com path e
 *     valor do cabeçalho `X-Kastir-Signature`.
 *  2. Verificação (`readSignedPayload`): assinatura, validade e vínculo com
 *     tipo, método e id da rota.
 *  3. Reautorização (`authorizeDraftTransfer`): usuário, papel efetivo
 *     atual, escopo, consent mais recente e access token emissor, mais o
 *     rate limit por par. Roda a cada uso; a credencial só prova que foi
 *     emitida, nunca que ainda vale.
 *  4. Rotas (`handleDraftPull` e `handleDraftPush`): leitura e gravação, e o
 *     mapeamento de erro para o envelope `{error: {code, message}}`.
 *
 * Decisões não óbvias:
 *  - A assinatura viaja no cabeçalho, não na URL: o Nginx registra a query e
 *    proxies a copiam. O valor do cabeçalho é `<payload base64url>.<HMAC>`; a
 *    assinatura cobre o texto base64url transmitido, então não há
 *    canonicalização de JSON e o payload só é interpretado depois de
 *    autenticado.
 *  - O payload vincula tipo, método, id, usuário, cliente, token emissor,
 *    validade e, no PUT, o hash esperado do rascunho. O token emissor é o
 *    `id` da linha de `oauthAccessToken`: revogar a conexão apaga a linha e
 *    invalida toda URL emitida antes, mesmo que o agente autorize de novo.
 *  - Finalidade própria (`kastir:mcp:draft-transfer:v1`): uma assinatura de
 *    mídia nunca vale aqui, nem o contrário.
 *  - Toda negação de autorização (assinatura, validade, vínculo, usuário,
 *    papel, consent, token) responde o mesmo 404 e não lê o rascunho: quem
 *    não tem credencial válida não aprende qual parte falhou. 429 e 503 do
 *    rate limit só aparecem para quem já passou na autorização.
 *  - Repetir o mesmo PUT não precisa de nonce: depois da primeira gravação o
 *    hash do rascunho muda e a repetição recebe CONFLICT; corpo idêntico ao
 *    rascunho termina sem escrita (guardas de `updatePage`).
 *  - Erro de fora (domínios de páginas e scripts, rate limit) passa por uma allowlist de
 *    códigos com mensagem fixa; qualquer outro vira 500 genérico e o log leva
 *    só o nome e o `code` do erro (a mensagem pode citar o corpo enviado).
 *  - O PUT reconfere a conexão depois de ler o corpo e antes de gravar: um
 *    upload lento não pode gravar depois de a conexão ser revogada.
 *
 * Genérico por tipo: `DRAFT_TRANSFER_KINDS` descreve escopos, segmento de
 * rota, tool de auditoria, teto de bytes e leitura/gravação de cada tipo
 * (`page` sobre `pageService`, `script` sobre `customCodeService`); um tipo
 * novo entra como mais uma entrada da tabela.
 */
import { z } from "zod";

import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import type { LogEventContext } from "@/lib/Logging/logEvent";
import {
  hasLatestMcpConsentScopes,
  isMcpIssuerTokenActive,
} from "@/lib/Modules/Mcp/Connections";
import { McpAuthenticationError } from "@/lib/Modules/Mcp/Errors";
import { roleAllowsMcpScope } from "@/lib/Modules/Mcp/Policy";
import { assertMcpRateLimitForPair } from "@/lib/Modules/Mcp/RateLimit";
import {
  getMcpResourceUrl,
  MCP_DOMAIN_CAPABILITY_SCOPES,
  type McpScope,
} from "@/lib/Modules/Mcp/Scopes";
import {
  isValidMcpSignature,
  signMcpPayload,
} from "@/lib/Modules/Mcp/Signature";
import { getRequestId } from "@/lib/Modules/Mcp/TokenVerification";
import type { McpToolContext } from "@/lib/Modules/Mcp/Types";
import { toEffectiveRole } from "@/lib/Modules/Panel/Permissions";
import { MAX_SNIPPET_CONTENT_BYTES } from "@/lib/Modules/CustomCode/Schema";
import { customCodeService } from "@/lib/Modules/CustomCode/Service";
import { pageService } from "@/lib/Modules/Pages/Service";
import { MAX_PAGE_CONTENT_BYTES } from "@/lib/Modules/Pages/Schema";
import {
  BodyTooLargeError,
  readBoundedBody,
} from "@/lib/Modules/Shared/BoundedBody";
import { contentBytes, contentSha256 } from "@/lib/Modules/Shared/ContentPatch";
import { CONTENT_SHA256_PATTERN } from "@/lib/Modules/Shared/ContentPatchContract";

/** Rótulo de finalidade do HMAC; distinto do legado (`null`) da mídia. */
export const DRAFT_TRANSFER_PURPOSE = "kastir:mcp:draft-transfer:v1";

/** Cabeçalho que carrega payload e assinatura (a URL não leva segredo). */
export const DRAFT_TRANSFER_SIGNATURE_HEADER = "X-Kastir-Signature";

/** Validade da credencial, em segundos. */
export const DRAFT_TRANSFER_TTL_SECONDS = 5 * 60;

/** Teto do valor do cabeçalho: o payload real tem cerca de 400 bytes. */
const MAX_SIGNATURE_HEADER_LENGTH = 2048;

export type DraftTransferMethod = "GET" | "PUT";

/* ------------------------- tipos de recurso suportados ------------------------- */

/** Resultado de uma gravação, o suficiente para a resposta do PUT. */
type DraftWriteResult = { content: string; hasUnpublishedChanges: boolean };

/** O que um tipo de recurso precisa informar para ser transferido. */
type DraftTransferKindConfig = {
  /** Segmento da rota: `/api/mcp/<segmento>/<id>/content`. */
  routeSegment: string;
  /** Escopo exigido no pull e no push (mapa único de `Scopes.ts`). */
  pullScope: McpScope;
  pushScope: McpScope;
  /** Tool gravada no audit do push. */
  pushTool: string;
  /** Teto de bytes do corpo do PUT: o mesmo limite de conteúdo do domínio. */
  maxBytes: number;
  /** Rascunho atual; a lixeira e o id inexistente lançam NOT_FOUND. */
  read(id: string): Promise<string>;
  /** Grava só `content`, conferindo o hash esperado sob trava de linha. */
  write(
    userId: string,
    id: string,
    content: string,
    expectedContentSha256: string,
    audit: LogEventContext,
  ): Promise<DraftWriteResult>;
};

const DRAFT_TRANSFER_KINDS = {
  page: {
    routeSegment: "pages",
    pullScope: MCP_DOMAIN_CAPABILITY_SCOPES.pages.read,
    pushScope: MCP_DOMAIN_CAPABILITY_SCOPES.pages.write,
    pushTool: "kastir_pages_push",
    maxBytes: MAX_PAGE_CONTENT_BYTES,
    async read(id) {
      return (await pageService.getPage(id)).content;
    },
    async write(userId, id, content, expectedContentSha256, audit) {
      const page = await pageService.updatePage(
        userId,
        { id, content, expectedContentSha256 },
        audit,
      );
      return {
        content: page.content,
        hasUnpublishedChanges: page.hasUnpublishedChanges,
      };
    },
  },
  script: {
    routeSegment: "scripts",
    pullScope: MCP_DOMAIN_CAPABILITY_SCOPES.scripts.read,
    pushScope: MCP_DOMAIN_CAPABILITY_SCOPES.scripts.write,
    pushTool: "kastir_scripts_push",
    maxBytes: MAX_SNIPPET_CONTENT_BYTES,
    async read(id) {
      return (await customCodeService.getSnippet(id)).content;
    },
    async write(userId, id, content, expectedContentSha256, audit) {
      const script = await customCodeService.updateSnippet(
        userId,
        { id, content, expectedContentSha256 },
        audit,
      );
      return {
        content: script.content,
        hasUnpublishedChanges: script.hasUnpublishedChanges,
      };
    },
  },
} as const satisfies Record<string, DraftTransferKindConfig>;

export type DraftTransferKind = keyof typeof DRAFT_TRANSFER_KINDS;

/* ------------------------------ payload assinado ------------------------------ */

/** Campos que a credencial vincula; só é interpretado depois de a assinatura valer. */
const payloadSchema = z
  .object({
    kind: z.string().min(1),
    method: z.enum(["GET", "PUT"]),
    id: z.string().min(1),
    userId: z.string().min(1),
    clientId: z.string().min(1),
    accessTokenId: z.string().min(1),
    expiresAt: z.number().int(),
    expectedContentSha256: z.string().regex(CONTENT_SHA256_PATTERN).optional(),
  })
  .strict();

export type DraftTransferPayload = z.infer<typeof payloadSchema>;

/**
 * Valor do cabeçalho `X-Kastir-Signature`: `<payload base64url>.<HMAC>`. A
 * assinatura cobre o texto base64url transmitido. Exportado para os testes
 * montarem credenciais de outro vínculo com a mesma codificação.
 */
export function encodeDraftTransferHeader(
  payload: DraftTransferPayload,
): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${encoded}.${signMcpPayload(DRAFT_TRANSFER_PURPOSE, encoded)}`;
}

/**
 * Verifica a assinatura do cabeçalho e devolve o payload, ou `null` para
 * qualquer falha (ausente, malformado, de outra finalidade ou adulterado). A
 * validade e o vínculo com a rota são conferidos por quem chama.
 */
function readSignedPayload(
  headerValue: string | null,
): DraftTransferPayload | null {
  if (!headerValue || headerValue.length > MAX_SIGNATURE_HEADER_LENGTH) {
    return null;
  }
  const parts = headerValue.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!isValidMcpSignature(DRAFT_TRANSFER_PURPOSE, encoded, signature)) {
    return null;
  }

  try {
    const parsed = payloadSchema.safeParse(
      JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/* --------------------------------- emissão --------------------------------- */

export type DraftTransferCredential = {
  url: string;
  method: DraftTransferMethod;
  headers: Record<typeof DRAFT_TRANSFER_SIGNATURE_HEADER, string>;
  /** Instante de expiração em segundos Unix, como na URL de mídia. */
  expiresAt: number;
};

/**
 * Emite a credencial de um pull (GET) ou push (PUT). A URL só tem o path; a
 * assinatura vai em `headers`. Exige `accessTokenId` no contexto: sem o token
 * emissor a decisão de revogação imediata não valeria, então recusa em vez de
 * emitir uma URL que nunca poderia ser conferida. O PUT exige o hash esperado
 * do rascunho, que a rota repassa ao `updatePage`.
 */
export function issueDraftTransfer(
  context: McpToolContext,
  input: {
    kind: DraftTransferKind;
    method: DraftTransferMethod;
    resourceId: string;
    expectedContentSha256?: string;
  },
  now = Math.floor(Date.now() / 1000),
): DraftTransferCredential {
  if (!context.accessTokenId) throw new McpAuthenticationError();
  if (input.method === "PUT" && !input.expectedContentSha256) {
    throw new Error("A push credential needs expectedContentSha256.");
  }

  const expiresAt = now + DRAFT_TRANSFER_TTL_SECONDS;
  const payload: DraftTransferPayload = {
    kind: input.kind,
    method: input.method,
    id: input.resourceId,
    userId: context.userId,
    clientId: context.clientId,
    accessTokenId: context.accessTokenId,
    expiresAt,
    ...(input.method === "PUT"
      ? { expectedContentSha256: input.expectedContentSha256!.toLowerCase() }
      : {}),
  };
  const config = DRAFT_TRANSFER_KINDS[input.kind];
  const url = new URL(
    `/api/mcp/${config.routeSegment}/${encodeURIComponent(input.resourceId)}/content`,
    context.resource,
  );

  return {
    url: url.toString(),
    method: input.method,
    headers: {
      [DRAFT_TRANSFER_SIGNATURE_HEADER]: encodeDraftTransferHeader(payload),
    },
    expiresAt,
  };
}

/* ------------------------------ erros e respostas ------------------------------ */

/** Códigos públicos das rotas, com status e mensagem fixos (decisão 9 da spec). */
const PUBLIC_ERRORS = {
  NOT_FOUND: { status: 404, message: "Draft transfer is not available" },
  CONFLICT: {
    status: 409,
    message: "The draft changed after the signed URL was issued",
  },
  VALIDATION_ERROR: {
    status: 400,
    message: "The request body was rejected as invalid",
  },
  PAYLOAD_TOO_LARGE: {
    status: 413,
    message: "The request body exceeds the size limit",
  },
  RATE_LIMITED: { status: 429, message: "Rate limit exceeded" },
  MCP_RATE_LIMIT_UNAVAILABLE: {
    status: 503,
    message: "Rate limiting is temporarily unavailable",
  },
} as const;

type PublicErrorCode = keyof typeof PUBLIC_ERRORS;

/** Falha local da rota que já nasce com um código público. */
class DraftTransferError extends Error {
  constructor(readonly code: PublicErrorCode) {
    super(PUBLIC_ERRORS[code].message);
    this.name = "DraftTransferError";
  }
}

function isPublicErrorCode(code: unknown): code is PublicErrorCode {
  return typeof code === "string" && Object.hasOwn(PUBLIC_ERRORS, code);
}

/** Cabeçalhos de toda resposta: nada de cache e nenhum Referer para a origem. */
const BASE_HEADERS = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
} as const;

/**
 * Converte qualquer falha no envelope público. Só os códigos da allowlist
 * passam, com a mensagem fixa (a original pode citar o hash atual do
 * rascunho ou detalhe interno); o resto vira 500 genérico e o detalhe vai ao
 * log com o id da requisição, sem o corpo nem a credencial.
 */
function errorResponse(error: unknown, requestId: string): Response {
  const code =
    error instanceof Error && "code" in error ? error.code : undefined;

  if (isPublicErrorCode(code)) {
    const { status, message } = PUBLIC_ERRORS[code];
    return Response.json(
      { error: { code, message } },
      { status, headers: BASE_HEADERS },
    );
  }

  // Só o nome e o `code`, nunca a mensagem: a de um erro do Prisma cita os argumentos da
  // consulta, e aí viria junto o corpo enviado (pode ter dado de usuário ou segredo).
  console.error(
    "[mcp] draft transfer failed",
    requestId,
    error instanceof Error ? error.name : typeof error,
    typeof code === "string" ? code : undefined,
  );
  return Response.json(
    { error: { code: "INTERNAL_ERROR", message: "Draft transfer failed" } },
    { status: 500, headers: BASE_HEADERS },
  );
}

/* ------------------------------- reautorização ------------------------------- */

/**
 * Verifica a credencial sem tocar o banco: assinatura, validade e vínculo com
 * tipo, método e id da rota (e, no PUT, o hash esperado). Toda falha lança o
 * mesmo NOT_FOUND, sem indicar o motivo.
 */
function verifyDraftTransfer(
  kind: DraftTransferKind,
  method: DraftTransferMethod,
  resourceId: string,
  request: Request,
): DraftTransferPayload {
  const payload = readSignedPayload(
    request.headers.get(DRAFT_TRANSFER_SIGNATURE_HEADER),
  );

  if (
    !payload ||
    payload.expiresAt <= Math.floor(Date.now() / 1000) ||
    payload.kind !== kind ||
    payload.method !== method ||
    payload.id !== resourceId ||
    (method === "PUT" && !payload.expectedContentSha256)
  ) {
    throw new DraftTransferError("NOT_FOUND");
  }
  return payload;
}

/**
 * Confere no banco que a conexão da credencial ainda vale: o usuário existe,
 * o papel efetivo atual é válido e permite o escopo do método, o consent mais
 * recente do par tem o escopo e o access token emissor segue ativo. Fonte
 * única dessa regra: roda na autorização de todo uso e de novo no PUT, depois
 * de ler o corpo. Toda negação lança o mesmo NOT_FOUND; erro de
 * infraestrutura (banco) segue o próprio caminho e nunca vira permissão.
 */
async function assertConnectionStillValid(
  kind: DraftTransferKind,
  method: DraftTransferMethod,
  payload: DraftTransferPayload,
): Promise<void> {
  const denied = () => new DraftTransferError("NOT_FOUND");

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { role: true, isMaster: true },
  });
  if (!user) throw denied();

  let role;
  try {
    role = toEffectiveRole(user);
  } catch {
    throw denied();
  }

  const config = DRAFT_TRANSFER_KINDS[kind];
  const scope = method === "GET" ? config.pullScope : config.pushScope;
  if (
    !roleAllowsMcpScope(role, scope) ||
    !(await hasLatestMcpConsentScopes(payload.clientId, payload.userId, [
      scope,
    ])) ||
    !(await isMcpIssuerTokenActive(
      payload.accessTokenId,
      payload.clientId,
      payload.userId,
    ))
  ) {
    throw denied();
  }
}

/**
 * Autoriza um uso da credencial. Ordem: assinatura e vínculo (sem banco),
 * conexão (banco) e, por fim, o rate limit por par, que só conta quem já foi
 * autorizado. Devolve o payload verificado.
 */
async function authorizeDraftTransfer(
  kind: DraftTransferKind,
  method: DraftTransferMethod,
  resourceId: string,
  request: Request,
): Promise<DraftTransferPayload> {
  const payload = verifyDraftTransfer(kind, method, resourceId, request);
  await assertConnectionStillValid(kind, method, payload);
  await assertMcpRateLimitForPair(
    payload.userId,
    payload.clientId,
    method === "GET" ? "read" : "mutation",
  );
  return payload;
}

/* ---------------------------------- rotas ---------------------------------- */

/**
 * GET: devolve o rascunho bruto como arquivo. O conteúdo é HTML ou código do
 * autor, não confiável: `text/plain` + `attachment` + `nosniff` + CSP
 * `sandbox` impedem que o navegador o interprete na origem do site, e
 * `X-Content-Sha256` dá ao agente o hash para o `expectedContentSha256` do
 * push.
 */
export async function handleDraftPull(
  kind: DraftTransferKind,
  resourceId: string,
  request: Request,
): Promise<Response> {
  try {
    await authorizeDraftTransfer(kind, "GET", resourceId, request);
    const content = await DRAFT_TRANSFER_KINDS[kind].read(resourceId);

    return new Response(Buffer.from(content, "utf8"), {
      status: 200,
      headers: {
        ...BASE_HEADERS,
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": "attachment",
        "content-security-policy": "sandbox",
        "x-content-sha256": contentSha256(content),
      },
    });
  } catch (error) {
    return errorResponse(error, getRequestId(request));
  }
}

/**
 * Lê o corpo do PUT como UTF-8 estrito. `fatal` recusa bytes inválidos em vez
 * de trocá-los por U+FFFD, e `ignoreBOM: true` mantém o BOM inicial no texto
 * (por padrão o decoder o descarta e o rascunho gravado divergiria do corpo
 * enviado, quebrando o ciclo pull e push byte a byte).
 */
function decodeUtf8Strict(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
  } catch {
    throw new DraftTransferError("VALIDATION_ERROR");
  }
}

/**
 * PUT: substitui só o `content` do rascunho pelo corpo, pelo mesmo Save do
 * update do tipo (`kastir_pages_update` ou `kastir_scripts_update`: trava de
 * linha, hash esperado do payload assinado, validação e audit com
 * `source: "MCP"`). Não publica nem cria revisão. O corpo só é lido depois da
 * autorização, com teto contado durante o recebimento, e a conexão é
 * reconferida antes de gravar.
 */
export async function handleDraftPush(
  kind: DraftTransferKind,
  resourceId: string,
  request: Request,
): Promise<Response> {
  const requestId = getRequestId(request);
  try {
    const payload = await authorizeDraftTransfer(
      kind,
      "PUT",
      resourceId,
      request,
    );
    const config = DRAFT_TRANSFER_KINDS[kind];

    let bytes: Uint8Array;
    try {
      bytes = await readBoundedBody(request, config.maxBytes);
    } catch (error) {
      if (error instanceof BodyTooLargeError) {
        throw new DraftTransferError("PAYLOAD_TOO_LARGE");
      }
      throw error;
    }

    const content = decodeUtf8Strict(bytes);

    // O corpo pode ter levado minutos para chegar: reconfere a conexão (sem novo rate limit)
    // para que um upload lento não grave depois de uma revogação.
    // ponytail: resta uma janela de milissegundos entre esta conferência e a trava de linha do
    // Save, trocar por conferência dentro da transação do serviço se a revogação precisar valer
    // até o commit.
    await assertConnectionStillValid(kind, "PUT", payload);

    const saved = await config.write(
      payload.userId,
      resourceId,
      content,
      payload.expectedContentSha256!,
      {
        source: "MCP",
        tool: config.pushTool,
        resource: getMcpResourceUrl(env.BETTER_AUTH_URL),
        requestId,
      },
    );

    return Response.json(
      {
        contentSha256: contentSha256(saved.content),
        contentBytes: contentBytes(saved.content),
        hasUnpublishedChanges: saved.hasUnpublishedChanges,
      },
      { status: 200, headers: BASE_HEADERS },
    );
  } catch (error) {
    return errorResponse(error, requestId);
  }
}
