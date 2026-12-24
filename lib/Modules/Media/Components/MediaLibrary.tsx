"use client";

import { useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";

import { BulkActionBar } from "@/components/Shared/BulkActionBar";
import {
  ListEmptyState,
  ListViewport,
} from "@/components/Shared/ResponsiveList";
import { Button } from "@/components/ui/button";
import { MediaGrid } from "@/lib/Modules/Media/Components/MediaGrid";
import { MediaList } from "@/lib/Modules/Media/Components/MediaList";
import type {
  MediaCopy,
  MediaDto,
} from "@/lib/Modules/Media/Components/MediaWorkspaceTypes";
import {
  formatMediaBytes,
  mediaStatusLabel,
} from "@/lib/Modules/Media/Components/MediaWorkspaceTypes";
import type { PanelDictionary } from "@/lib/i18n/panel";

/** Renderiza a biblioteca e encerra corretamente polling e observer ao desmontar. */
export function MediaLibrary({
  bulkDictionary,
  busyAction,
  canBulk,
  dictionary,
  hasMoreMedia,
  loading,
  loadingMore,
  media,
  selectedIds,
  selectionAtLimit,
  allSelected,
  someSelected,
  viewMode,
  onConvertSelected: convertSelected,
  onDeleteSelected: requestDeleteMedia,
  onClearSelection,
  onToggleAllSelection,
  onMoveSelected,
  onLoadMore,
  onOpenDetails: openMediaDetails,
  onRefresh,
  onToggleSelected: toggleSelected,
}: {
  bulkDictionary: PanelDictionary["bulk"];
  busyAction: string | null;
  canBulk: boolean;
  dictionary: MediaCopy;
  allSelected: boolean;
  hasMoreMedia: boolean;
  loading: boolean;
  loadingMore: boolean;
  media: MediaDto[];
  selectedIds: string[];
  selectionAtLimit: boolean;
  someSelected: boolean;
  viewMode: "grid" | "list";
  onConvertSelected: () => void;
  onDeleteSelected: (ids: string[]) => void;
  onClearSelection: () => void;
  onToggleAllSelection: () => void;
  onMoveSelected: () => void;
  onLoadMore: () => void;
  onOpenDetails: (media: MediaDto) => void;
  onRefresh: () => void;
  onToggleSelected: (mediaId: string) => void;
}) {
  const gridScrollRef = useRef<HTMLDivElement>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      busyAction ||
      !media.some((item) => item.processingStatus === "PROCESSING")
    )
      return;
    const timer = window.setInterval(onRefresh, 2000);
    return () => window.clearInterval(timer);
  }, [busyAction, media, onRefresh]);

  useEffect(() => {
    const root = gridScrollRef.current;
    const sentinel = loadMoreSentinelRef.current;
    if (!root || !sentinel || !hasMoreMedia) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || loading || loadingMore || busyAction)
          return;
        onLoadMore();
      },
      { root, rootMargin: "120px", threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [busyAction, hasMoreMedia, loading, loadingMore, onLoadMore]);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {canBulk ? (
        <BulkActionBar
          allSelected={allSelected}
          busy={Boolean(busyAction)}
          clearLabel={bulkDictionary.clear}
          onClear={onClearSelection}
          onToggleAll={onToggleAllSelection}
          selectedCount={selectedIds.length}
          selectedLabel={bulkDictionary.selected}
          selectAllLabel={bulkDictionary.selectAll}
          selectionLimitLabel={bulkDictionary.selectionLimit}
          someSelected={someSelected}
          visibleCount={media.length}
          actions={
            <>
              <Button
                disabled={Boolean(busyAction)}
                onClick={onMoveSelected}
                size="sm"
                type="button"
                variant="outline"
              >
                {bulkDictionary.moveFolder}
              </Button>
              <Button
                disabled={Boolean(busyAction)}
                onClick={() => void convertSelected()}
                size="sm"
                type="button"
                variant="outline"
              >
                {busyAction === "convert-bulk"
                  ? dictionary.converting
                  : bulkDictionary.convertWebp}
              </Button>
            </>
          }
          destructiveActions={
            <Button
              disabled={Boolean(busyAction)}
              onClick={() => requestDeleteMedia(selectedIds)}
              size="sm"
              type="button"
              variant="destructive"
            >
              <Trash2 className="size-3.5" />
              {bulkDictionary.delete}
            </Button>
          }
        />
      ) : null}

      <ListViewport ref={gridScrollRef}>
        {loading && !media.length ? (
          <div
            className="text-muted-foreground py-12 text-center text-sm"
            role="status"
          >
            {dictionary.loading}
          </div>
        ) : media.length ? (
          <>
            {viewMode === "grid" ? (
              <MediaGrid
                items={media}
                selectedIds={selectedIds}
                selectionAtLimit={selectionAtLimit}
                selectionDisabled={Boolean(busyAction)}
                selectedLabel={(item) => item.name + " " + dictionary.selected}
                statusLabel={(status) => mediaStatusLabel(status, dictionary)}
                onOpenDetails={(item) => {
                  const fullItem = media.find(
                    (candidate) => candidate.id === item.id,
                  );
                  if (fullItem) openMediaDetails(fullItem);
                }}
                onToggle={canBulk ? toggleSelected : undefined}
              />
            ) : (
              <MediaList
                dateLabel={dictionary.date}
                formatSize={formatMediaBytes}
                items={media}
                nameLabel={dictionary.name}
                selectedIds={selectedIds}
                selectionAtLimit={selectionAtLimit}
                selectionDisabled={Boolean(busyAction)}
                selectedLabel={(item) => item.name + " " + dictionary.selected}
                sizeLabel={dictionary.size}
                statusLabel={(status) => mediaStatusLabel(status, dictionary)}
                onOpenDetails={(item) => {
                  const fullItem = media.find(
                    (candidate) => candidate.id === item.id,
                  );
                  if (fullItem) openMediaDetails(fullItem);
                }}
                onToggle={canBulk ? toggleSelected : undefined}
              />
            )}
            {/* Sentinel — carrega mais 8 ao rolar. */}
            <div
              aria-hidden
              className="flex h-8 items-center justify-center"
              ref={loadMoreSentinelRef}
            >
              {loadingMore ? (
                <span className="text-muted-foreground text-xs">
                  {dictionary.loading}
                </span>
              ) : null}
            </div>
          </>
        ) : (
          <ListEmptyState>{dictionary.empty}</ListEmptyState>
        )}
      </ListViewport>
    </div>
  );
}
