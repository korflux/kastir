/**
 * Assinatura HMAC-SHA256 única do MCP: fonte comum das credenciais curtas que
 * o servidor emite e depois reconhece sem tabela (URL de download de mídia e
 * transferência de rascunho de `DraftTransfer.ts`).
 *
 * Responsabilidade: assinar um payload textual e verificá-lo em tempo
 * constante. Quem chama monta o payload (campos que a credencial vincula) e
 * confere validade e autorização; este módulo não conhece nenhum desses
 * conceitos.
 *
 * Separação de finalidades: `purpose` é um rótulo (ex.:
 * `kastir:mcp:draft-transfer:v1`) aplicado por chave derivada, a mesma técnica
 * de `IntrospectionClient.ts` (`HMAC(NEXTAUTH_SECRET, rótulo)`). Assim, uma
 * assinatura emitida para uma finalidade nunca valida em outra, mesmo com
 * payload idêntico, e o segredo-raiz nunca assina payload diretamente.
 *
 * `purpose: null` é o modo legado e existe só para a mídia: assina com
 * `NEXTAUTH_SECRET` sem derivação, para que URLs de download já emitidas
 * continuem válidas. Finalidade nova usa sempre um rótulo.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env";

/** Rótulo de finalidade, ou `null` para a chave legada sem derivação (mídia). */
export type McpSignaturePurpose = string | null;

/** Chave HMAC da finalidade: derivada do segredo-raiz, ou o próprio segredo no modo legado. */
function signingKey(purpose: McpSignaturePurpose): string | Buffer {
  if (purpose === null) return env.NEXTAUTH_SECRET;
  if (purpose.length === 0) {
    throw new Error("MCP signature purpose must not be empty.");
  }
  return createHmac("sha256", env.NEXTAUTH_SECRET).update(purpose).digest();
}

/** Assina `payload` para a finalidade e devolve o HMAC-SHA256 em base64url. */
export function signMcpPayload(
  purpose: McpSignaturePurpose,
  payload: string,
): string {
  return createHmac("sha256", signingKey(purpose))
    .update(payload)
    .digest("base64url");
}

/**
 * Confere em tempo constante se `signature` é a assinatura de `payload` para a
 * finalidade. Ausente, vazia, de tamanho diferente ou adulterada devolve
 * `false`; o tamanho é checado antes porque `timingSafeEqual` exige buffers
 * iguais (o tamanho do HMAC é público, então a checagem não vaza segredo).
 */
export function isValidMcpSignature(
  purpose: McpSignaturePurpose,
  payload: string,
  signature: string | null | undefined,
): boolean {
  if (!signature) return false;
  const expectedBytes = Buffer.from(signMcpPayload(purpose, payload));
  const providedBytes = Buffer.from(signature);
  return (
    providedBytes.length === expectedBytes.length &&
    timingSafeEqual(providedBytes, expectedBytes)
  );
}
