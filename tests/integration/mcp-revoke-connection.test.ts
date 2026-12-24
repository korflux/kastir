/**
 * Revogação de conexão MCP no Postgres de teste. O provider OAuth grava o consent sem unique em
 * (cliente, usuário), então o par pode ter mais de uma linha: revogar tem de apagar todas, senão a
 * que sobra deixa o agente receber acesso de novo sem passar pela tela de autorização.
 */
import { afterAll, beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  describeIntegration,
  openIntegrationDatabase,
  type IntegrationDatabase,
} from "./helpers/db";

type Pair = { clientId: string; userId: string };

describeIntegration("revogação de conexão MCP", () => {
  let db: IntegrationDatabase;

  beforeAll(async () => {
    db = await openIntegrationDatabase();
  });
  afterAll(async () => {
    await db.close();
  });

  const remaining = async ({ clientId, userId }: Pair) => ({
    consents: await db.prisma.oauthConsent.count({
      where: { clientId, userId },
    }),
    tokens: await db.prisma.oauthAccessToken.count({
      where: { clientId, userId },
    }),
  });

  it("apaga todas as autorizações do par, qualquer que seja a linha revogada", async () => {
    const { hasLatestMcpConsentScopes, revokeMcpConnection } =
      await import("@/lib/Modules/Mcp/Connections");

    for (const row of ["older", "newer"] as const) {
      const connection = await db.createOauthConnection();
      const again = await db.authorizeAgain(connection);
      const id = row === "older" ? connection.consentId : again.consentId;

      await revokeMcpConnection(id, connection.userId, "EDITOR");

      expect(await remaining(connection), row).toEqual({
        consents: 0,
        tokens: 0,
      });
      expect(
        await hasLatestMcpConsentScopes(
          connection.clientId,
          connection.userId,
          ["cms:read"],
        ),
        row,
      ).toBe(false);
    }
  });

  it("preserva o mesmo agente de outro usuário e outro agente do mesmo usuário", async () => {
    const { revokeMcpConnection } =
      await import("@/lib/Modules/Mcp/Connections");
    const target = await db.createOauthConnection();
    const other = await db.createOauthConnection();
    const sameClient = { ...target, userId: other.userId };
    const sameUser = { ...target, clientId: other.clientId };
    await db.authorizeAgain(sameClient);
    await db.authorizeAgain(sameUser);

    await revokeMcpConnection(target.consentId, target.userId, "EDITOR");

    expect(await remaining(target)).toEqual({ consents: 0, tokens: 0 });
    for (const kept of [other, sameClient, sameUser]) {
      expect(await remaining(kept)).toEqual({ consents: 1, tokens: 1 });
    }
  });

  it("duas revogações simultâneas não terminam em erro interno", async () => {
    const { McpConnectionNotFoundError } =
      await import("@/lib/Modules/Mcp/Errors");
    const { revokeMcpConnection } =
      await import("@/lib/Modules/Mcp/Connections");
    const connection = await db.createOauthConnection();
    await db.authorizeAgain(connection);

    const results = await Promise.allSettled(
      [1, 2].map(() =>
        revokeMcpConnection(connection.consentId, connection.userId, "EDITOR"),
      ),
    );

    // A segunda pode chegar antes ou depois do commit da primeira: conclui ou responde 404.
    expect(results.some((result) => result.status === "fulfilled")).toBe(true);
    for (const result of results) {
      if (result.status === "rejected") {
        expect(result.reason).toBeInstanceOf(McpConnectionNotFoundError);
      }
    }
    expect(await remaining(connection)).toEqual({ consents: 0, tokens: 0 });
  });

  it("Editor não revoga a conexão de outra pessoa; Administrador revoga", async () => {
    const { revokeMcpConnection } =
      await import("@/lib/Modules/Mcp/Connections");
    const connection = await db.createOauthConnection();
    const outsider = await db.createOauthConnection();
    await db.authorizeAgain(connection);

    await expect(
      revokeMcpConnection(connection.consentId, outsider.userId, "EDITOR"),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await remaining(connection)).toEqual({ consents: 2, tokens: 2 });

    await revokeMcpConnection(connection.consentId, outsider.userId, "ADMIN");
    expect(await remaining(connection)).toEqual({ consents: 0, tokens: 0 });
  });
});
