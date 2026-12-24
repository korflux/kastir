/**
 * Pull (GET) e push (PUT) do rascunho de uma página por URL assinada, para o
 * agente com shell baixar e devolver o conteúdo com `curl` sem passá-lo pelo
 * modelo. A credencial é o cabeçalho `X-Kastir-Signature`, emitido por
 * `kastir_pages_pull` e `kastir_pages_push`; sem sessão nem bearer.
 *
 * Rota fina: assinatura, reautorização, rate limit, leitura, gravação e
 * envelope de erro vivem em `lib/Modules/Mcp/DraftTransfer.ts`. O PUT só
 * grava `content` do rascunho (não publica); publicar é `kastir_pages_publish`.
 */
import {
  handleDraftPull,
  handleDraftPush,
} from "@/lib/Modules/Mcp/DraftTransfer";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ pageId: string }>;
};

export async function GET(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { pageId } = await context.params;
  return handleDraftPull("page", pageId, request);
}

export async function PUT(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { pageId } = await context.params;
  return handleDraftPush("page", pageId, request);
}
