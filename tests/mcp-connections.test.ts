import { beforeEach, describe, expect, it, vi } from "vitest";

const findConsents = vi.hoisted(() => vi.fn());
const findAccessTokens = vi.hoisted(() => vi.fn());
const findRefreshTokens = vi.hoisted(() => vi.fn());
const findConsent = vi.hoisted(() => vi.fn());
const findLatestConsent = vi.hoisted(() => vi.fn());
const findIssuerToken = vi.hoisted(() => vi.fn());
const deleteAccessTokens = vi.hoisted(() => vi.fn());
const deleteRefreshTokens = vi.hoisted(() => vi.fn());
const deleteConsents = vi.hoisted(() => vi.fn());

vi.mock("@/lib/prisma", () => ({
  prisma: {
    oauthConsent: {
      findMany: findConsents,
      findUnique: findConsent,
      findFirst: findLatestConsent,
      deleteMany: deleteConsents,
    },
    oauthAccessToken: {
      findMany: findAccessTokens,
      findUnique: findIssuerToken,
      deleteMany: deleteAccessTokens,
    },
    oauthRefreshToken: {
      findMany: findRefreshTokens,
      deleteMany: deleteRefreshTokens,
    },
    $transaction: vi.fn(async (operations: Promise<unknown>[]) =>
      Promise.all(operations),
    ),
  },
}));

const editor = {
  id: "editor-1",
  name: "Editor",
  email: "editor@example.test",
  role: "EDITOR",
  isMaster: false,
};

const consent = {
  id: "consent-1",
  clientId: "claude-client",
  userId: "editor-1",
  scopes: ["cms:read"],
  createdAt: new Date("2026-07-22T10:00:00.000Z"),
  updatedAt: new Date("2026-07-22T10:05:00.000Z"),
  oauthclient: { name: "Claude", uri: "https://claude.ai" },
  user: editor,
};

describe("MCP connections", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists only the viewer's consent for an Editor", async () => {
    findConsents.mockResolvedValueOnce([consent]);
    findAccessTokens.mockResolvedValueOnce([
      {
        clientId: "claude-client",
        userId: "editor-1",
        createdAt: new Date("2099-07-22T10:06:00.000Z"),
        expiresAt: new Date("2099-07-22T11:06:00.000Z"),
      },
    ]);
    findRefreshTokens.mockResolvedValueOnce([]);

    const { listMcpConnections } =
      await import("@/lib/Modules/Mcp/Connections");
    const result = await listMcpConnections("editor-1", "EDITOR");

    expect(findConsents).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "editor-1" } }),
    );
    expect(result).toEqual([
      expect.objectContaining({
        clientName: "Claude",
        user: {
          id: "editor-1",
          name: "Editor",
          email: editor.email,
          role: "EDITOR",
        },
        active: true,
        lastTokenIssuedAt: "2099-07-22T10:06:00.000Z",
      }),
    ]);
  });

  it("allows an Admin to revoke every consent and token row of the pair", async () => {
    findConsent.mockResolvedValueOnce({
      id: "consent-1",
      clientId: "claude-client",
      userId: "editor-1",
    });
    deleteAccessTokens.mockResolvedValueOnce({ count: 1 });
    deleteRefreshTokens.mockResolvedValueOnce({ count: 1 });
    deleteConsents.mockResolvedValueOnce({ count: 2 });

    const { revokeMcpConnection } =
      await import("@/lib/Modules/Mcp/Connections");
    await revokeMcpConnection("consent-1", "admin-1", "ADMIN");

    expect(deleteAccessTokens).toHaveBeenCalledWith({
      where: { clientId: "claude-client", userId: "editor-1" },
    });
    expect(deleteRefreshTokens).toHaveBeenCalledWith({
      where: { clientId: "claude-client", userId: "editor-1" },
    });
    expect(deleteConsents).toHaveBeenCalledWith({
      where: { clientId: "claude-client", userId: "editor-1" },
    });
  });

  it("denies an Editor from revoking another user's consent", async () => {
    findConsent.mockResolvedValueOnce({
      id: "consent-1",
      clientId: "claude-client",
      userId: "other-user",
    });

    const { revokeMcpConnection } =
      await import("@/lib/Modules/Mcp/Connections");

    await expect(
      revokeMcpConnection("consent-1", "editor-1", "EDITOR"),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    expect(deleteConsents).not.toHaveBeenCalled();
  });

  describe("hasLatestMcpConsentScopes", () => {
    it("A5: reads the most recent consent of the client and user pair", async () => {
      findLatestConsent.mockResolvedValueOnce({
        scopes: ["cms:read", "cms:pages:write"],
      });

      const { hasLatestMcpConsentScopes } =
        await import("@/lib/Modules/Mcp/Connections");

      await expect(
        hasLatestMcpConsentScopes("claude-client", "user-1", ["cms:read"]),
      ).resolves.toBe(true);
      expect(findLatestConsent).toHaveBeenCalledWith({
        where: { clientId: "claude-client", userId: "user-1" },
        orderBy: { updatedAt: "desc" },
        select: { scopes: true },
      });
    });

    it.each([
      ["no consent", null],
      ["a most recent consent without the required scope", { scopes: [] }],
      ["a consent covering only part of the scopes", { scopes: ["cms:read"] }],
    ])("A5: refuses %s", async (_reason, consentRow) => {
      findLatestConsent.mockResolvedValueOnce(consentRow);

      const { hasLatestMcpConsentScopes } =
        await import("@/lib/Modules/Mcp/Connections");

      await expect(
        hasLatestMcpConsentScopes("claude-client", "user-1", [
          "cms:read",
          "cms:pages:write",
        ]),
      ).resolves.toBe(false);
    });
  });

  describe("isMcpIssuerTokenActive", () => {
    const now = Date.now();
    const activeToken = {
      clientId: "claude-client",
      userId: "user-1",
      expiresAt: new Date(now + 60_000),
      revoked: null,
      oauthclient: { disabled: false },
    };

    it("A5: accepts an unexpired, unrevoked token of the pair, looked up by row id", async () => {
      findIssuerToken.mockResolvedValueOnce(activeToken);

      const { isMcpIssuerTokenActive } =
        await import("@/lib/Modules/Mcp/Connections");

      await expect(
        isMcpIssuerTokenActive("token-row-1", "claude-client", "user-1"),
      ).resolves.toBe(true);
      expect(findIssuerToken).toHaveBeenCalledWith({
        where: { id: "token-row-1" },
        select: {
          clientId: true,
          userId: true,
          expiresAt: true,
          revoked: true,
          oauthclient: { select: { disabled: true } },
        },
      });
    });

    it("A5: accepts a client whose disabled flag was never set", async () => {
      findIssuerToken.mockResolvedValueOnce({
        ...activeToken,
        oauthclient: { disabled: null },
      });

      const { isMcpIssuerTokenActive } =
        await import("@/lib/Modules/Mcp/Connections");

      await expect(
        isMcpIssuerTokenActive("token-row-1", "claude-client", "user-1"),
      ).resolves.toBe(true);
    });

    it.each([
      ["deleted token", null],
      ["token of another client", { ...activeToken, clientId: "other-client" }],
      ["token of another user", { ...activeToken, userId: "user-2" }],
      ["token without a user", { ...activeToken, userId: null }],
      ["revoked token", { ...activeToken, revoked: new Date(now - 1_000) }],
      ["expired token", { ...activeToken, expiresAt: new Date(now - 1_000) }],
      [
        "token expiring right now",
        { ...activeToken, expiresAt: new Date(now) },
      ],
      [
        "token of a disabled client",
        { ...activeToken, oauthclient: { disabled: true } },
      ],
    ])("A5: refuses %s", async (_reason, token) => {
      findIssuerToken.mockResolvedValueOnce(token);
      vi.useFakeTimers({ now });

      try {
        const { isMcpIssuerTokenActive } =
          await import("@/lib/Modules/Mcp/Connections");

        await expect(
          isMcpIssuerTokenActive("token-row-1", "claude-client", "user-1"),
        ).resolves.toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
