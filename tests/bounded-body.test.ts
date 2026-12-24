/**
 * Prova do leitor de corpo cru com teto (`BoundedBody`), critério A8 na parte
 * do mecanismo: limite exato, Content-Length inválido/maior/mentiroso, corpo
 * em stream sem Content-Length e corpo vazio. A resposta 413/400 pela rota é
 * provada no passo 3.
 */
import { describe, expect, it } from "vitest";

import {
  BodyTooLargeError,
  readBoundedBody,
} from "@/lib/Modules/Shared/BoundedBody";

const LIMIT = 2_097_152;

/** Monta um Request cujo corpo é um stream de chunks, sem Content-Length automático. */
function streamRequest(
  chunks: Uint8Array[],
  headers: Record<string, string> = {},
  onCancel?: () => void,
): Request {
  let index = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < chunks.length) controller.enqueue(chunks[index++]);
      else controller.close();
    },
    cancel() {
      onCancel?.();
    },
  });
  return new Request("http://localhost/x", {
    method: "PUT",
    body,
    headers,
    // @ts-expect-error duplex é exigido pelo Node para corpo em stream
    duplex: "half",
  });
}

function bytes(size: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(size).fill(97);
}

describe("readBoundedBody", () => {
  it("aceita exatamente o teto", async () => {
    const request = new Request("http://localhost/x", {
      method: "PUT",
      body: new Blob([bytes(LIMIT)]),
    });
    const body = await readBoundedBody(request, LIMIT);
    expect(body.byteLength).toBe(LIMIT);
  });

  it("recusa um byte acima do teto", async () => {
    const request = new Request("http://localhost/x", {
      method: "PUT",
      body: new Blob([bytes(LIMIT + 1)]),
    });
    await expect(readBoundedBody(request, LIMIT)).rejects.toBeInstanceOf(
      BodyTooLargeError,
    );
  });

  it("recusa Content-Length maior que o teto sem ler o corpo", async () => {
    const request = streamRequest([bytes(10)], {
      "content-length": String(LIMIT + 1),
    });
    await expect(readBoundedBody(request, LIMIT)).rejects.toBeInstanceOf(
      BodyTooLargeError,
    );
    // Sem getReader, o stream segue livre: o corpo não foi tocado.
    expect(request.body?.locked).toBe(false);
  });

  it("recusa Content-Length mentiroso (menor que o corpo real) pela contagem e cancela o stream", async () => {
    let cancelled = false;
    const request = streamRequest(
      [bytes(LIMIT), bytes(1)],
      { "content-length": "10" },
      () => {
        cancelled = true;
      },
    );
    await expect(readBoundedBody(request, LIMIT)).rejects.toBeInstanceOf(
      BodyTooLargeError,
    );
    expect(cancelled).toBe(true);
  });

  it("aceita corpo em stream sem Content-Length no limite exato", async () => {
    const half = LIMIT / 2;
    const request = streamRequest([bytes(half), bytes(half)]);
    const body = await readBoundedBody(request, LIMIT);
    expect(body.byteLength).toBe(LIMIT);
  });

  it("recusa corpo em stream sem Content-Length um byte acima do teto", async () => {
    const request = streamRequest([bytes(LIMIT), bytes(1)]);
    await expect(readBoundedBody(request, LIMIT)).rejects.toBeInstanceOf(
      BodyTooLargeError,
    );
  });

  it("recusa Content-Length não numérico", async () => {
    for (const value of ["abc", "-1", "1.5", "0x10", ""]) {
      const request = streamRequest([bytes(5)], { "content-length": value });
      await expect(readBoundedBody(request, LIMIT)).rejects.toBeInstanceOf(
        BodyTooLargeError,
      );
    }
  });

  it("devolve 0 bytes para corpo vazio", async () => {
    const request = new Request("http://localhost/x", { method: "PUT" });
    const body = await readBoundedBody(request, LIMIT);
    expect(body.byteLength).toBe(0);
  });

  it("preserva os bytes sem decodificar (inclusive BOM e UTF-8 inválido)", async () => {
    const raw = new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0xff]);
    const request = new Request("http://localhost/x", {
      method: "PUT",
      body: new Blob([raw]),
    });
    expect(Array.from(await readBoundedBody(request, LIMIT))).toEqual(
      Array.from(raw),
    );
  });
});
