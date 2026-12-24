/**
 * URL assinada de download de mídia para o MCP: o agente recebe um link de
 * curta duração (5 min) e baixa os bytes sem sessão. A assinatura vincula
 * `mediaId` e o instante de expiração; a rota de download confere a validade
 * e só então lê o banco e o disco.
 *
 * O HMAC em si vive em `Signature.ts` (fonte única). Aqui ficam só o payload
 * `${mediaId}.${expiresAt}` e a URL. A mídia usa o modo legado (`purpose:
 * null`, chave `NEXTAUTH_SECRET` sem derivação) e mantém payload e nomes
 * exportados para que links já emitidos continuem válidos após a extração.
 */
import {
  isValidMcpSignature,
  signMcpPayload,
} from "@/lib/Modules/Mcp/Signature";

export const MCP_MEDIA_DOWNLOAD_TTL_SECONDS = 5 * 60;

function signaturePayload(mediaId: string, expiresAt: number): string {
  return `${mediaId}.${expiresAt}`;
}

export function createMcpMediaDownloadSignature(
  mediaId: string,
  expiresAt: number,
): string {
  return signMcpPayload(null, signaturePayload(mediaId, expiresAt));
}

export function createMcpMediaDownloadUrl({
  baseUrl,
  mediaId,
  now = Math.floor(Date.now() / 1000),
  ttlSeconds = MCP_MEDIA_DOWNLOAD_TTL_SECONDS,
}: {
  baseUrl: string;
  mediaId: string;
  now?: number;
  ttlSeconds?: number;
}): { url: string; expiresAt: number } {
  const expiresAt = now + ttlSeconds;
  const url = new URL(
    `/api/mcp/media/${encodeURIComponent(mediaId)}/download`,
    baseUrl,
  );
  url.searchParams.set("expires", String(expiresAt));
  url.searchParams.set(
    "sig",
    createMcpMediaDownloadSignature(mediaId, expiresAt),
  );
  return { url: url.toString(), expiresAt };
}

export function isValidMcpMediaDownloadSignature(
  mediaId: string,
  expiresAtValue: string | null,
  signature: string | null,
  now = Math.floor(Date.now() / 1000),
): boolean {
  if (!expiresAtValue || !signature) return false;
  const expiresAt = Number(expiresAtValue);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return false;

  return isValidMcpSignature(
    null,
    signaturePayload(mediaId, expiresAt),
    signature,
  );
}
