import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/Modules/Pages/Service", () => ({
  pageService: { listPages: vi.fn() },
}));
vi.mock("@/lib/Modules/CustomCode/Service", () => ({
  customCodeService: { listSnippets: vi.fn() },
}));
vi.mock("@/lib/Modules/Logs/Service", () => ({
  logsService: { listLogs: vi.fn() },
}));

import { customCodeService } from "@/lib/Modules/CustomCode/Service";
import { getHomeFeed } from "@/lib/Modules/Home/Service";
import { logsService } from "@/lib/Modules/Logs/Service";
import { pageService } from "@/lib/Modules/Pages/Service";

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
  });

  it("junta páginas e scripts pendentes, mudança mais recente primeiro", async () => {
    const feed = await getHomeFeed("u1", "ADMIN");
    expect(feed.pending?.map((item) => item.id)).toEqual(["s-new", "p-old"]);
    expect(feed.recent).toEqual([]);
  });

  it("não consulta o registro para EDITOR", async () => {
    const feed = await getHomeFeed("u1", "EDITOR");
    expect(logsService.listLogs).not.toHaveBeenCalled();
    expect(feed).not.toHaveProperty("recent");
    expect(feed.pending).toHaveLength(2);
  });

  it("falha de leitura vira null, nunca 'tudo publicado'", async () => {
    vi.mocked(pageService.listPages).mockRejectedValue(new Error("db down"));
    vi.mocked(logsService.listLogs).mockRejectedValue(new Error("db down"));
    const feed = await getHomeFeed("u1", "ADMIN");
    expect(feed.pending).toBeNull();
    expect(feed.recent).toBeNull();
  });
});
