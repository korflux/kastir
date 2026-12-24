/**
 * Leitor de corpo cru de `Request` com teto de bytes informado pelo chamador.
 *
 * Responsabilidade: devolver os bytes (`Uint8Array`) sem decodificar. A
 * decodificação UTF-8 estrita (`fatal: true`, `ignoreBOM: true`, para
 * preservar o BOM) e o mapeamento do erro para HTTP (413) ficam na borda da
 * rota, não aqui.
 *
 * Mecanismo:
 * 1. `Content-Length` presente e inválido (não é só dígitos) ou acima do teto
 *    é recusado antes de abrir o stream.
 * 2. Os bytes são contados em streaming; ao passar do teto o reader é
 *    cancelado. Vale também sem `Content-Length` ou com `Content-Length`
 *    mentiroso (menor que o corpo real), pois o cabeçalho é só atalho.
 *
 * Usado só pelas rotas novas de pull/push de conteúdo. Há leitores
 * equivalentes em `MutationSecurity.ts`, `app/api/mcp/route.ts` e
 * `OAuthResourcePolicy.ts`, uma duplicação a unificar depois.
 */

/** Corpo acima do teto ou `Content-Length` inválido; a borda mapeia para 413. */
export class BodyTooLargeError extends Error {
  constructor(readonly maxBytes: number) {
    super(`Request body exceeds ${maxBytes} bytes.`);
    this.name = "BodyTooLargeError";
  }
}

/**
 * Lê o corpo do request até `maxBytes` inclusive.
 * Corpo ausente ou vazio devolve 0 bytes.
 * @throws BodyTooLargeError acima do teto ou com `Content-Length` inválido.
 */
export async function readBoundedBody(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array> {
  const declaredLength = request.headers.get("content-length");
  if (
    declaredLength !== null &&
    (!/^\d+$/.test(declaredLength) || Number(declaredLength) > maxBytes)
  ) {
    throw new BodyTooLargeError(maxBytes);
  }

  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new BodyTooLargeError(maxBytes);
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
