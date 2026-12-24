import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  env: { NEXTAUTH_SECRET: "test-secret-with-at-least-32-characters" },
}));

import {
  isValidMcpSignature,
  signMcpPayload,
} from "@/lib/Modules/Mcp/Signature";

const DRAFT = "kastir:mcp:draft-transfer:v1";
const OTHER = "kastir:mcp:outra-finalidade:v1";
const payload = "page|PUT|page-1|user-1|client-1|1800000000";

describe("MCP HMAC signature helper", () => {
  it("assina e verifica com o mesmo rótulo, em base64url sem padding", () => {
    const signature = signMcpPayload(DRAFT, payload);

    expect(signature).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(isValidMcpSignature(DRAFT, payload, signature)).toBe(true);
  });

  it("rótulo diferente gera assinatura diferente para o mesmo payload e não valida", () => {
    const draft = signMcpPayload(DRAFT, payload);
    const other = signMcpPayload(OTHER, payload);

    expect(other).not.toBe(draft);
    expect(isValidMcpSignature(OTHER, payload, draft)).toBe(false);
    expect(isValidMcpSignature(DRAFT, payload, other)).toBe(false);
  });

  it("o modo legado (null) não coincide com nenhuma chave derivada", () => {
    const legacy = signMcpPayload(null, payload);

    expect(legacy).not.toBe(signMcpPayload(DRAFT, payload));
    expect(isValidMcpSignature(DRAFT, payload, legacy)).toBe(false);
    expect(isValidMcpSignature(null, payload, legacy)).toBe(true);
  });

  it("recusa assinatura adulterada ou de payload diferente", () => {
    const signature = signMcpPayload(DRAFT, payload);
    const flipped = `${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`;

    expect(isValidMcpSignature(DRAFT, payload, flipped)).toBe(false);
    expect(isValidMcpSignature(DRAFT, `${payload}x`, signature)).toBe(false);
  });

  it("recusa assinatura de tamanho diferente, vazia ou ausente sem lançar", () => {
    const signature = signMcpPayload(DRAFT, payload);

    expect(isValidMcpSignature(DRAFT, payload, signature.slice(0, -1))).toBe(
      false,
    );
    expect(isValidMcpSignature(DRAFT, payload, `${signature}A`)).toBe(false);
    expect(isValidMcpSignature(DRAFT, payload, "")).toBe(false);
    expect(isValidMcpSignature(DRAFT, payload, null)).toBe(false);
    expect(isValidMcpSignature(DRAFT, payload, undefined)).toBe(false);
  });

  it("recusa rótulo vazio para não cair silenciosamente numa chave fraca", () => {
    expect(() => signMcpPayload("", payload)).toThrow();
  });
});
