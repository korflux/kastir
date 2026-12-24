"use client";

import Image from "next/image";

import { folderDragProps } from "@/components/Shared/FolderChips";
import { cn } from "@/lib/utils";

export type MediaGridItem = {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  category: "IMAGE_RASTER" | "IMAGE_SVG" | "DOCUMENT_PDF" | "VIDEO_MP4";
  sizeBytes: number;
  alt: string | null;
  processingStatus: "PROCESSING" | "READY" | "FAILED";
};

/** Mesmos critérios do convert individual e da rota bulk no servidor. */
export function isWebpConvertible(item: MediaGridItem): boolean {
  return (
    item.category === "IMAGE_RASTER" &&
    item.mimeType !== "image/webp" &&
    item.processingStatus === "READY"
  );
}

/**
 * Grade de imagens: a imagem e o nome. A caixa de seleção aparece ao passar o mouse, no foco, na tela
 * de toque ou quando já há algo marcado; o resto fica nos detalhes, que abrem ao tocar na imagem.
 */
export function MediaGrid({
  items,
  selectedIds = [],
  onToggle,
  onOpenDetails,
  selectionOnly = false,
  selectedLabel = "Select media",
  statusLabel = (status) => status,
  selectionAtLimit = false,
  selectionDisabled = false,
}: {
  items: readonly MediaGridItem[];
  selectedIds?: readonly string[];
  onToggle?: (id: string) => void;
  onOpenDetails?: (item: MediaGridItem) => void;
  selectionOnly?: boolean;
  selectedLabel?: string | ((item: MediaGridItem) => string);
  statusLabel?: (status: MediaGridItem["processingStatus"]) => string;
  selectionAtLimit?: boolean;
  selectionDisabled?: boolean;
}) {
  return (
    // 2→6 colunas conforme largura (sm/md/lg/2xl).
    <div className="group/grid grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
      {items.map((item) => {
        const selected = selectedIds.includes(item.id);
        const image =
          item.category === "IMAGE_RASTER" || item.category === "IMAGE_SVG";
        const label =
          typeof selectedLabel === "function"
            ? selectedLabel(item)
            : item.name + " " + selectedLabel;

        return (
          // overflow-hidden só na miniatura — ring do card selecionado não corta.
          <article
            key={item.id}
            {...(selectionOnly || selectionDisabled
              ? {}
              : folderDragProps(item.id))}
            className={cn(
              "group border-border bg-card relative rounded-xl border transition-colors",
              selected && "border-primary ring-primary/20 ring-2",
              !selected && "hover:border-primary/40",
            )}
            data-testid="media-grid-card"
          >
            <button
              className="focus-visible:ring-ring/50 block w-full text-left outline-none focus-visible:ring-2"
              type="button"
              onClick={() => {
                if (selectionOnly && onToggle) onToggle(item.id);
                else onOpenDetails?.(item);
              }}
            >
              <div className="bg-muted/40 relative flex aspect-square items-center justify-center overflow-hidden rounded-t-xl">
                {image && item.processingStatus === "READY" ? (
                  <Image
                    alt={item.alt ?? item.name}
                    className="object-contain p-2"
                    draggable={false}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, (max-width: 1536px) 20vw, 16vw"
                    src={item.url}
                    unoptimized
                  />
                ) : (
                  <span className="text-muted-foreground px-4 text-center text-xs">
                    {item.processingStatus === "PROCESSING"
                      ? statusLabel(item.processingStatus)
                      : item.mimeType}
                  </span>
                )}
              </div>
              <span className="block truncate px-2.5 py-2 text-xs font-medium">
                {item.name}
              </span>
            </button>

            {onToggle ? (
              <input
                name="selected-media"
                aria-label={label}
                checked={selected}
                className={cn(
                  "accent-primary absolute top-2.5 left-2.5 z-10 size-5",
                  !selectionOnly &&
                    "opacity-0 group-hover:opacity-100 group-has-[input:checked]/grid:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100",
                )}
                disabled={selectionDisabled || (selectionAtLimit && !selected)}
                type="checkbox"
                onChange={() => onToggle(item.id)}
                onClick={(event) => event.stopPropagation()}
              />
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
