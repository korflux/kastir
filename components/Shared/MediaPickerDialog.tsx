"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ImageIcon } from "lucide-react";

import {
  MediaGrid,
  type MediaGridItem,
} from "@/lib/Modules/Media/Components/MediaGrid";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePanelCommonCopy } from "@/components/Shared/PanelCommonCopy";
import {
  imageLabel,
  isPreviewableImageUrl,
} from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import { cn } from "@/lib/utils";

type PickerFolder = { id: string; name: string; isBase: boolean };

/**
 * Seletor de imagem da biblioteca de mídia (busca, pasta e grade de seleção única), compartilhado
 * pelo editor de código (Pages e Scripts) e pelo favicon em Settings.
 *
 * Rótulos de fechar: `cancelLabel` nomeia o botão do rodapé e `closeLabel` nomeia o X do canto
 * (texto só para leitor de tela). São separados e obrigatórios, como no `ConfirmDialog`: o X
 * anuncia "Fechar"/"Close" do dicionário e o rodapé "Cancelar"/"Cancel" (fase 4, A3, design ›
 * Diálogos e decisão humana de estender o "Fechar" a este seletor). Quem usa o componente passa
 * os dois do dicionário do módulo, pois ele é client e não conhece o idioma do painel.
 *
 * Com `current` (troca de imagem no código) mostra a imagem atual ao lado da escolhida, antes de
 * confirmar. Quando a linha tem várias imagens, as miniaturas atuais escolhem qual será trocada.
 */
export function MediaPickerDialog({
  open,
  title,
  cancelLabel,
  closeLabel,
  selectLabel,
  onOpenChange,
  selectedId,
  current,
  onSelect,
}: {
  open: boolean;
  title: string;
  /** Texto do botão de cancelar do rodapé. */
  cancelLabel: string;
  /** Nome acessível do X do canto, vindo da chave `close` do dicionário do módulo. */
  closeLabel: string;
  selectLabel: string;
  onOpenChange: (open: boolean) => void;
  selectedId: string;
  /** Imagens em uso no ponto da troca e qual delas será substituída. */
  current?: {
    urls: string[];
    index: number;
    onIndexChange: (index: number) => void;
  };
  onSelect: (item: MediaGridItem) => void;
}) {
  // Textos do idioma do painel; fora do layout do painel (testes isolados), inglês.
  const copy = usePanelCommonCopy()?.mediaPicker ?? {
    folder: "Folder",
    allMedia: "All media",
    search: "Search media",
    empty: "No media found.",
    loading: "Loading…",
    current: "Current",
    replacement: "New",
    chooseBelow: "Choose below",
  };
  const [items, setItems] = useState<MediaGridItem[]>([]);
  const [folders, setFolders] = useState<PickerFolder[]>([]);
  const [folderId, setFolderId] = useState("");
  const [query, setQuery] = useState("");
  const [selectedOverride, setSelectedOverride] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const selected = selectedOverride ?? selectedId;
  const selectedItem = items.find((item) => item.id === selected);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    // Debounce keystrokes like MediaWorkspace's own search (250ms) — folder
    // switches fire immediately since they aren't typed character-by-character.
    const timer = window.setTimeout(
      () => {
        setLoading(true);
        const params = new URLSearchParams({ status: "READY" });
        if (folderId) params.set("folderId", folderId);
        if (query.trim()) params.set("q", query.trim());
        fetch("/api/admin/media?" + params.toString(), {
          signal: controller.signal,
        })
          .then(async (response) => {
            if (!response.ok) throw new Error("Unable to load media");
            return (await response.json()) as {
              media: MediaGridItem[];
              folders: PickerFolder[];
            };
          })
          .then((payload) => {
            setItems(
              payload.media.filter(
                (item) =>
                  item.processingStatus === "READY" &&
                  (item.category === "IMAGE_RASTER" ||
                    item.category === "IMAGE_SVG"),
              ),
            );
            setFolders(payload.folders);
          })
          .catch(() => {
            if (!controller.signal.aborted) {
              setItems([]);
              setFolders([]);
            }
          })
          .finally(() => {
            if (!controller.signal.aborted) setLoading(false);
          });
      },
      query ? 250 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [folderId, open, query]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setSelectedOverride(null);
        onOpenChange(nextOpen);
      }}
    >
      {/* X do canto = `closeLabel` ("Fechar"); botão do rodapé = `cancelLabel` ("Cancelar"). */}
      <DialogContent className="sm:max-w-3xl" closeLabel={closeLabel}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {current ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
            <div className="min-w-0">
              <p className="text-muted-foreground mb-1.5 text-xs">
                {copy.current}
              </p>
              <div className="flex gap-2 overflow-x-auto p-0.5">
                {current.urls.map((url, index) => (
                  <button
                    aria-label={`${copy.current}: ${imageLabel(url)}`}
                    aria-pressed={index === current.index}
                    className={cn(
                      "shrink-0 rounded-lg",
                      current.urls.length > 1 &&
                        (index === current.index
                          ? "ring-foreground ring-2"
                          : "opacity-60 hover:opacity-100"),
                    )}
                    disabled={current.urls.length === 1}
                    key={index}
                    type="button"
                    onClick={() => current.onIndexChange(index)}
                  >
                    <SwapImage url={url} />
                  </button>
                ))}
              </div>
              <p className="mt-1.5 truncate text-xs">
                {imageLabel(current.urls[current.index])}
              </p>
            </div>
            <ArrowRight aria-hidden className="text-muted-foreground size-4" />
            <div aria-live="polite" className="min-w-0">
              <p className="text-muted-foreground mb-1.5 text-xs">
                {copy.replacement}
              </p>
              <div className="p-0.5">
                <SwapImage url={selectedItem?.url ?? ""} />
              </div>
              <p className="mt-1.5 truncate text-xs">
                {selectedItem ? imageLabel(selectedItem.url) : copy.chooseBelow}
              </p>
            </div>
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
          <select
            aria-label={copy.folder}
            name="media-picker-folder"
            className="border-input bg-background h-9 rounded-lg border px-2 text-sm"
            value={folderId}
            onChange={(event) => setFolderId(event.target.value)}
          >
            <option value="">{copy.allMedia}</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
          <Input
            aria-label={copy.search}
            name="media-picker-search"
            placeholder={copy.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="max-h-[42vh] overflow-y-auto">
          {loading ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              {copy.loading}
            </p>
          ) : items.length ? (
            <MediaGrid
              items={items}
              selectedIds={selected ? [selected] : []}
              selectionOnly
              onToggle={setSelectedOverride}
            />
          ) : (
            <p className="text-muted-foreground py-8 text-center text-sm">
              {copy.empty}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            disabled={!selectedItem}
            onClick={() => {
              if (!selectedItem) return;
              onSelect(selectedItem);
              onOpenChange(false);
            }}
          >
            {selectLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Quadro da comparação: a imagem, ou um ícone quando o painel não pode desenhar o endereço. */
function SwapImage({ url }: { url: string }) {
  return (
    <span className="border-border bg-muted grid h-20 w-32 place-items-center overflow-hidden rounded-lg border">
      {isPreviewableImageUrl(url) ? (
        // eslint-disable-next-line @next/next/no-img-element -- arquivo da biblioteca, sem otimização
        <img alt="" className="size-full object-contain" src={url} />
      ) : (
        <ImageIcon aria-hidden className="text-muted-foreground size-5" />
      )}
    </span>
  );
}
