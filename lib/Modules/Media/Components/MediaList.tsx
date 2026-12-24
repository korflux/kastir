"use client";

import Image from "next/image";

import { folderDragProps } from "@/components/Shared/FolderChips";
import type { MediaGridItem } from "@/lib/Modules/Media/Components/MediaGrid";
import { cn } from "@/lib/utils";

/** Item de lista — inclui createdAt que o grid não precisa. */
export type MediaListItem = MediaGridItem & {
  createdAt?: string;
};

/** A mesma biblioteca em linhas, para quem procura por tamanho ou data. */
export function MediaList({
  items,
  selectedIds = [],
  onToggle,
  onOpenDetails,
  selectionOnly = false,
  selectedLabel = "Select media",
  formatSize = (bytes) => bytes + " B",
  formatDate = (item) => {
    if (!item.createdAt) return "—";
    const date = new Date(item.createdAt);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
  },
  statusLabel = (status) => status,
  nameLabel = "Name",
  sizeLabel = "Size",
  dateLabel = "Date",
  selectionAtLimit = false,
  selectionDisabled = false,
}: {
  items: readonly MediaListItem[];
  selectedIds?: readonly string[];
  onToggle?: (id: string) => void;
  onOpenDetails?: (item: MediaListItem) => void;
  selectionOnly?: boolean;
  selectedLabel?: string | ((item: MediaListItem) => string);
  formatSize?: (bytes: number) => string;
  formatDate?: (item: MediaListItem) => string;
  statusLabel?: (status: MediaListItem["processingStatus"]) => string;
  nameLabel?: string;
  sizeLabel?: string;
  dateLabel?: string;
  selectionAtLimit?: boolean;
  selectionDisabled?: boolean;
}) {
  return (
    <div className="overflow-x-auto" role="table">
      {/* Sem coluna dimensões — schema ainda não guarda width/height. */}
      <div
        className="text-muted-foreground mb-1 grid min-w-[648px] grid-cols-[2.5rem_3rem_minmax(10rem,1.4fr)_5.5rem_7rem] gap-3 px-1 text-sm"
        role="row"
      >
        <div role="columnheader" />
        <div role="columnheader" />
        <div role="columnheader">{nameLabel}</div>
        <div role="columnheader">{sizeLabel}</div>
        <div role="columnheader">{dateLabel}</div>
      </div>
      <div className="divide-border min-w-[640px] divide-y" role="rowgroup">
        {items.map((item) => {
          const selected = selectedIds.includes(item.id);
          const image =
            item.category === "IMAGE_RASTER" || item.category === "IMAGE_SVG";
          const label =
            typeof selectedLabel === "function"
              ? selectedLabel(item)
              : item.name + " " + selectedLabel;

          return (
            <div
              key={item.id}
              className={cn(
                "grid grid-cols-[2.5rem_3rem_minmax(10rem,1.4fr)_5.5rem_7rem] items-center gap-3 py-2.5",
                selected && "bg-primary/5",
              )}
              {...(selectionOnly || selectionDisabled
                ? {}
                : folderDragProps(item.id))}
              data-testid="media-list-row"
              role="row"
            >
              <div className="flex justify-center" role="cell">
                {onToggle ? (
                  <input
                    name="selected-media"
                    aria-label={label}
                    checked={selected}
                    className="accent-primary size-4"
                    disabled={
                      selectionDisabled || (selectionAtLimit && !selected)
                    }
                    type="checkbox"
                    onChange={() => onToggle(item.id)}
                  />
                ) : null}
              </div>

              <div role="cell">
                <button
                  className="bg-muted/40 relative flex size-10 items-center justify-center overflow-hidden rounded-md"
                  type="button"
                  onClick={() => {
                    if (selectionOnly && onToggle) onToggle(item.id);
                    else onOpenDetails?.(item);
                  }}
                >
                  {image && item.processingStatus === "READY" ? (
                    <Image
                      alt={item.alt ?? item.name}
                      className="object-contain p-0.5"
                      fill
                      sizes="40px"
                      src={item.url}
                      unoptimized
                    />
                  ) : (
                    <span className="text-muted-foreground px-0.5 text-[9px] leading-tight">
                      {item.processingStatus === "PROCESSING"
                        ? statusLabel(item.processingStatus)
                        : item.mimeType.split("/").pop()}
                    </span>
                  )}
                </button>
              </div>

              <div className="min-w-0" role="cell">
                <button
                  className="hover:text-foreground flex w-full min-w-0 items-center gap-1.5 text-left"
                  type="button"
                  onClick={() => {
                    if (selectionOnly && onToggle) onToggle(item.id);
                    else onOpenDetails?.(item);
                  }}
                >
                  <span className="truncate font-medium">{item.name}</span>
                </button>
              </div>

              <div
                className="text-muted-foreground text-sm tabular-nums"
                role="cell"
              >
                {formatSize(item.sizeBytes)}
              </div>
              <div className="text-muted-foreground text-sm" role="cell">
                {formatDate(item)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
