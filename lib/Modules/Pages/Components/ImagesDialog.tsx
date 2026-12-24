"use client";

import { ImageIcon, Replace } from "lucide-react";

import {
  findMediaReferenceRanges,
  imageLabel,
  isPreviewableImageUrl,
} from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import {
  EditorDialog,
  useEditorCopy,
} from "@/lib/Modules/Revisions/Components/EditorHeader";

/** Imagens usadas no código, na ordem em que aparecem. Tocar numa abre a troca (`onSwap`). */
export function ImagesDialog({
  closeLabel,
  content,
  onClose,
  onSwap,
}: {
  closeLabel: string;
  content: string;
  onClose: () => void;
  /** Recebe a posição da imagem entre as referências do código. */
  onSwap: (index: number) => void;
}) {
  const copy = useEditorCopy();
  const urls = findMediaReferenceRanges(content).map(({ from, to }) =>
    content.slice(from, to),
  );
  return (
    <EditorDialog
      className="sm:max-w-[45rem]"
      closeLabel={closeLabel}
      title={copy.images}
      onClose={onClose}
    >
      {urls.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {urls.map((url, index) => (
            <li key={index}>
              <button
                aria-label={copy.swapImage.replace("{name}", () =>
                  imageLabel(url),
                )}
                className="hover:bg-muted focus-visible:ring-ring/50 border-border flex w-full items-center gap-3 rounded-lg border p-2 text-left text-sm outline-none focus-visible:ring-3"
                type="button"
                onClick={() => onSwap(index)}
              >
                <span className="bg-muted grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-md">
                  {isPreviewableImageUrl(url) ? (
                    // eslint-disable-next-line @next/next/no-img-element -- arquivo da biblioteca, sem otimização
                    <img alt="" className="size-full object-cover" src={url} />
                  ) : (
                    <ImageIcon
                      aria-hidden
                      className="text-muted-foreground size-5"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {imageLabel(url)}
                </span>
                <Replace
                  aria-hidden
                  className="text-muted-foreground size-4 shrink-0"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">{copy.imagesEmpty}</p>
      )}
    </EditorDialog>
  );
}
