import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/Modules/Pages/Service", () => ({
  pageService: { countOverview: vi.fn(), listPages: vi.fn() },
}));
vi.mock("@/lib/Modules/Media/Service", () => ({
  mediaService: { countOverview: vi.fn() },
}));
vi.mock("@/lib/Modules/CustomCode/Service", () => ({
  customCodeService: { countOverview: vi.fn(), listSnippets: vi.fn() },
}));
vi.mock("@/lib/Modules/SplitTests/Service", () => ({
  splitTestsService: { countOverview: vi.fn() },
}));
vi.mock("@/lib/Modules/Logs/Service", () => ({
  logsService: { listLogs: vi.fn() },
}));
vi.mock("@/lib/Modules/Backup/Service", () => ({
  backupService: { listSnapshots: vi.fn() },
}));
vi.mock("@/lib/Modules/Mcp/Connections", () => ({
  listMcpConnections: vi.fn(),
}));
vi.mock("@/lib/Modules/Users/Service", () => ({
  usersService: { countOverview: vi.fn() },
}));

import { customCodeService } from "@/lib/Modules/CustomCode/Service";
import { backupService } from "@/lib/Modules/Backup/Service";
import { getHomeFeed, getPanelOverview } from "@/lib/Modules/Home/Service";
import { logsService } from "@/lib/Modules/Logs/Service";
import { listMcpConnections } from "@/lib/Modules/Mcp/Connections";
import { mediaService } from "@/lib/Modules/Media/Service";
import { pageService } from "@/lib/Modules/Pages/Service";
import { splitTestsService } from "@/lib/Modules/SplitTests/Service";
import { usersService } from "@/lib/Modules/Users/Service";

describe("getPanelOverview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(pageService.countOverview).mockResolvedValue({
      total: 32,
      publishedThisWeek: 8,
    });
    vi.mocked(mediaService.countOverview).mockResolvedValue({
      total: 63,
      totalSizeBytes: 183 * 1024 * 1024,
    });
    vi.mocked(customCodeService.countOverview).mockResolvedValue({
      total: 8,
      draftCount: 0,
    });
    vi.mocked(splitTestsService.countOverview).mockResolvedValue({
      total: 3,
      inactiveCount: 2,
    });
    vi.mocked(usersService.countOverview).mockResolvedValue({
      total: 6,
      adminCount: 3,
    });
  });

  it("returns the five module blocks", async () => {
    await expect(getPanelOverview("ADMIN")).resolves.toEqual({
      pages: { total: 32, publishedThisWeek: 8 },
      media: { total: 63, totalSizeBytes: 183 * 1024 * 1024 },
      scripts: { total: 8, draftCount: 0 },
      splitTests: { total: 3, inactiveCount: 2 },
      users: { total: 6, adminCount: 3 },
    });
  });

  it("falls back to zeros when one module rejects", async () => {
    vi.mocked(mediaService.countOverview).mockRejectedValue(
      new Error("db down"),
    );

    await expect(getPanelOverview("ADMIN")).resolves.toMatchObject({
      pages: { total: 32 },
      media: { total: 0, totalSizeBytes: 0 },
      scripts: { total: 8 },
    });
  });

  it("does not query user counts for EDITOR", async () => {
    const overview = await getPanelOverview("EDITOR");

    expect(usersService.countOverview).not.toHaveBeenCalled();
    expect(overview.users).toEqual({ total: 0, adminCount: 0 });
  });
});

describe("getHomeFeed", () => {
  const change = (source: "PANEL" | "MCP", day: string) => ({
    source,
    at: new Date(`2026-12-${day}T00:00:00.000Z`),
    by: "Ana",
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(pageService.listPages).mockResolvedValue([
      {
        id: "p-old",
        title: "Antiga",
        status: "PUBLISHED",
        hasUnpublishedChanges: true,
        lastChange: change("PANEL", "01"),
      },
      {
        id: "p-same",
        title: "Igual",
        status: "PUBLISHED",
        hasUnpublishedChanges: false,
      },
    ] as never);
    vi.mocked(customCodeService.listSnippets).mockResolvedValue({
      items: [
        {
          id: "s-new",
          name: "Pixel",
          status: "DRAFT",
          hasUnpublishedChanges: true,
          lastChange: change("MCP", "05"),
        },
      ],
    } as never);
    vi.mocked(logsService.listLogs).mockResolvedValue({ items: [] } as never);
    vi.mocked(backupService.listSnapshots).mockResolvedValue([
      { createdAt: "2026-12-01T00:00:00.000Z" },
      { createdAt: "2026-12-03T00:00:00.000Z" },
      { createdAt: "2026-12-04T00:00:00.000Z", safety: true },
    ] as never);
    vi.mocked(listMcpConnections).mockResolvedValue([
      { active: true },
      { active: false },
    ] as never);
  });

  it("junta páginas e scripts pendentes, mudança mais recente primeiro", async () => {
    const feed = await getHomeFeed("u1", "ADMIN");
    expect(feed.pending?.map((item) => item.id)).toEqual(["s-new", "p-old"]);
    expect(feed).toMatchObject({
      livePages: 2,
      activeAgents: 1,
      recent: [],
      // O de segurança não conta como backup do site.
      lastBackupAt: "2026-12-03T00:00:00.000Z",
    });
  });

  it("não consulta registro nem backup para EDITOR", async () => {
    const feed = await getHomeFeed("u1", "EDITOR");
    expect(logsService.listLogs).not.toHaveBeenCalled();
    expect(backupService.listSnapshots).not.toHaveBeenCalled();
    expect(feed).not.toHaveProperty("recent");
    expect(feed).not.toHaveProperty("lastBackupAt");
    expect(feed.pending).toHaveLength(2);
  });

  it("falha de leitura vira null, nunca 'tudo publicado' nem 'sem backup'", async () => {
    vi.mocked(pageService.listPages).mockRejectedValue(new Error("db down"));
    vi.mocked(backupService.listSnapshots).mockRejectedValue(new Error("disk"));
    const feed = await getHomeFeed("u1", "ADMIN");
    expect(feed.pending).toBeNull();
    expect(feed.livePages).toBeNull();
    expect(feed).toMatchObject({ lastBackupAt: null, backupKnown: false });
  });
});
