/**
 * Prévia embutida no painel (`/api/admin/pages/preview`): a moldura só aceita iframe da própria
 * origem e HTML do painel que a emoldura; a compilação exige sessão, origem confiável e limite de
 * uso, e nunca grava. O serviço é real, sobre um banco simulado só de leitura.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());
const isPreviewRequestAllowed = vi.hoisted(() => vi.fn());
const compileDraftPreview = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/lib/Modules/Pages/PreviewRateLimit", () => ({
  isPreviewRequestAllowed,
}));
vi.mock("@/lib/Modules/Pages/Service", async (original) => ({
  ...(await original<typeof import("@/lib/Modules/Pages/Service")>()),
  pageService: { compileDraftPreview },
}));

import { GET, POST } from "@/app/api/admin/pages/preview/route";
import { PageService } from "@/lib/Modules/Pages/Service";
import { PagesDomainError } from "@/lib/Modules/Pages/Types";

const URL_PREVIEW = "http://localhost:3000/api/admin/pages/preview";

function post(body: unknown, origin = "http://localhost:3000") {
  return POST(
    new Request(URL_PREVIEW, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  getSession.mockResolvedValue({ user: { id: "u1", role: "EDITOR" } });
  isPreviewRequestAllowed.mockResolvedValue(true);
  compileDraftPreview.mockResolvedValue("<p>draft</p>");
});

describe("embedded preview frame", () => {
  it("allows framing only by the panel and keeps the opaque sandbox", async () => {
    const response = await GET(new Request(URL_PREVIEW));
    const csp = response.headers.get("content-security-policy");

    expect(response.status).toBe(200);
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("sandbox allow-scripts;");
    expect(csp).not.toContain("allow-same-origin");
  });

  it("only writes HTML sent by the panel window that frames it", async () => {
    const html = await (await GET(new Request(URL_PREVIEW))).text();
    expect(html).toContain("event.source !== parent");
    expect(html).toContain("event.origin !== panel");
  });

  it("requires a session", async () => {
    getSession.mockResolvedValue(null);
    expect((await GET(new Request(URL_PREVIEW))).status).toBe(401);
  });
});

describe("embedded preview compile", () => {
  it("returns the compiled draft without caching", async () => {
    const response = await post({ pageId: "p1", content: "<p>x</p>" });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ html: "<p>draft</p>" });
    expect(compileDraftPreview).toHaveBeenCalledWith({
      pageId: "p1",
      content: "<p>x</p>",
    });
  });

  it.each([
    ["no session", () => getSession.mockResolvedValue(null), undefined, 401],
    ["another origin", () => {}, "https://evil.example", 403],
    [
      "exhausted rate limit",
      () => isPreviewRequestAllowed.mockResolvedValue(false),
      undefined,
      429,
    ],
  ])("refuses %s before compiling", async (_name, arrange, origin, status) => {
    arrange();
    expect((await post({ pageId: "p1" }, origin)).status).toBe(status);
    expect(compileDraftPreview).not.toHaveBeenCalled();
  });

  it("maps a missing page to 404", async () => {
    compileDraftPreview.mockRejectedValue(
      new PagesDomainError("NOT_FOUND", "Page was not found"),
    );
    expect((await post({ pageId: "gone" })).status).toBe(404);
  });
});

describe("compileDraftPreview", () => {
  const stored = {
    id: "p1",
    title: "Home",
    slug: "home",
    content: "<p>saved</p>",
    status: "DRAFT",
    deletedAt: null as Date | null,
    publishedRevisionId: null,
  };
  // Só leitura: qualquer escrita do serviço quebraria por método inexistente.
  const service = (page: typeof stored | null) =>
    new PageService({
      page: { findUnique: async () => page },
      snippet: { findMany: async () => [] },
    } as never);

  it("uses the unsaved text over the saved draft", async () => {
    const html = await service(stored).compileDraftPreview({
      pageId: "p1",
      content: "<p>typed</p>",
    });
    expect(html).toContain("<p>typed</p>");
    expect(html).not.toContain("<p>saved</p>");
    expect(html).not.toContain("admin-bar.js");
  });

  it("marks texts and images only when the editor asks for it", async () => {
    const content = '<p>typed</p><img src="/uploads/a.webp">';
    const html = await service(null).compileDraftPreview({
      content,
      editable: true,
    });
    expect(html).toContain("<!--kastir:text:0-->typed");
    expect(html).toContain("<!--kastir:image:0--><img");
    expect(await service(null).compileDraftPreview({ content })).not.toContain(
      "kastir:text",
    );
    await expect(
      service(null).compileDraftPreview({ content, editable: "yes" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("falls back to the saved draft and previews a page never saved", async () => {
    expect(
      await service(stored).compileDraftPreview({ pageId: "p1" }),
    ).toContain("<p>saved</p>");
    expect(
      await service(null).compileDraftPreview({ content: "<p>new</p>" }),
    ).toContain("<p>new</p>");
  });

  it("shows the edited script in place of its published version, on any page", async () => {
    const published = {
      id: "s1",
      status: "PUBLISHED",
      deletedAt: null,
      publishedRevisionId: "r1",
      createdAt: new Date("2026-01-01"),
      publishedRevision: {
        id: "r1",
        name: "Banner",
        location: "BODY_END",
        content: "<b>published</b>",
        priority: null,
        scopeType: "ALL_PAGES",
        pageIds: [],
        triggerType: null,
        triggerConfig: null,
        maxDisplays: null,
        displayResetDays: null,
      },
    };
    const database = {
      page: {
        findUnique: async () => ({ ...stored, content: "<body>x</body>" }),
      },
      snippet: { findMany: async () => [published] },
    };
    const html = await new PageService(database as never).compileDraftPreview({
      pageId: "p1",
      script: { id: "s1", location: "BODY_START", content: "<b>edited</b>" },
    });
    expect(html).toContain("<body><b>edited</b>");
    expect(html).not.toContain("published");
    await expect(
      service(null).compileDraftPreview({
        content: "<p>new</p>",
        script: { id: "s1", location: "HEADER", content: "x" },
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("refuses trashed pages, empty requests and content above the limit", async () => {
    await expect(
      service({ ...stored, deletedAt: new Date() }).compileDraftPreview({
        pageId: "p1",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service(null).compileDraftPreview({})).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await expect(
      service(null).compileDraftPreview({
        content: "a".repeat(2 * 1024 * 1024 + 1),
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
