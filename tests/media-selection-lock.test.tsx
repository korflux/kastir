import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { MediaGrid } from "@/lib/Modules/Media/Components/MediaGrid";
import { MediaLibrary } from "@/lib/Modules/Media/Components/MediaLibrary";
import { MediaList } from "@/lib/Modules/Media/Components/MediaList";
import { getPanelDictionary } from "@/lib/i18n/panel";

const item = {
  id: "media-id",
  name: "banner.png",
  url: "https://cdn.example.com/banner.png",
  mimeType: "image/png",
  category: "IMAGE_RASTER" as const,
  sizeBytes: 10,
  alt: null,
  processingStatus: "READY" as const,
};

describe("media selection lock", () => {
  it("disables grid selection while a bulk action is running", () => {
    const html = renderToStaticMarkup(
      createElement(MediaGrid, {
        items: [item],
        onToggle: vi.fn(),
        selectionDisabled: true,
      }),
    );

    expect(html).toContain("disabled");
  });

  it("keeps selected rows removable when the 200-item ceiling is reached", () => {
    const html = renderToStaticMarkup(
      createElement(MediaList, {
        items: [item],
        onToggle: vi.fn(),
        selectedIds: [item.id],
        selectionAtLimit: true,
      }),
    );

    expect(html).not.toContain('disabled=""');
  });

  it("gives a read-only role neither selection nor a bulk toolbar", () => {
    const dictionary = getPanelDictionary("en");
    const html = renderToStaticMarkup(
      createElement(MediaLibrary, {
        allSelected: false,
        bulkDictionary: dictionary.bulk,
        busyAction: null,
        canBulk: false,
        dictionary: dictionary.media,
        hasMoreMedia: false,
        loading: false,
        loadingMore: false,
        media: [
          {
            ...item,
            fileName: "banner.png",
            description: null,
            folderId: "base",
            createdAt: "2026-08-10T00:00:00.000Z",
          },
        ],
        selectedIds: [],
        selectionAtLimit: false,
        someSelected: false,
        viewMode: "grid",
        onConvertSelected: () => undefined,
        onDeleteSelected: () => undefined,
        onClearSelection: () => undefined,
        onToggleAllSelection: () => undefined,
        onMoveSelected: () => undefined,
        onLoadMore: () => undefined,
        onOpenDetails: () => undefined,
        onRefresh: () => undefined,
        onToggleSelected: () => undefined,
      }),
    );

    expect(html).toContain("banner.png");
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain('data-testid="bulk-action-bar"');
  });
});
