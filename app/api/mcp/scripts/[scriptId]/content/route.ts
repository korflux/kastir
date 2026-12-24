/**
 * Pull (GET) e push (PUT) do rascunho de um script por URL assinada, para o
 * agente com shell baixar e devolver o código com `curl` sem passá-lo pelo
 * modelo. A credencial é o cabeçalho `X-Kastir-Signature`, emitido por
 * `kastir_scripts_pull` e `kastir_scripts_push`; sem sessão nem bearer.
 *
 * Rota fina: assinatura, reautorização, rate limit, leitura, gravação e
 * envelope de erro vivem em `lib/Modules/Mcp/DraftTransfer.ts`. O PUT só
 * grava `content` do rascunho (não publica); publicar é `kastir_scripts_publish`.
 */
import {
  handleDraftPull,
  handleDraftPush,
} from "@/lib/Modules/Mcp/DraftTransfer";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ scriptId: string }>;
};

export async function GET(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { scriptId } = await context.params;
  return handleDraftPull("script", scriptId, request);
}

export async function PUT(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { scriptId } = await context.params;
  return handleDraftPush("script", scriptId, request);
}
