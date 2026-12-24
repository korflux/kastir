"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Folder, ImageIcon, Upload } from "lucide-react";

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
import { ExpandingSearch } from "@/components/Shared/ExpandingSearch";
import { chipClass } from "@/components/Shared/FolderChips";
import { IconButton } from "@/components/Shared/IconButton";
import { usePanelCommonCopy } from "@/components/Shared/PanelCommonCopy";
import {
  imageLabel,
  isPreviewableImageUrl,
} from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import { requestJson, type ApiError } from "@/lib/requestJson";
import { cn } from "@/lib/utils";

type PickerFolder = {
  id: string;
  name: string;
  color?: string | null;
  isBase: boolean;
};

type PickerPage = { media: MediaGridItem[]; folders: PickerFolder[] };

/** Espera entre consultas e quantas fazer até a imagem enviada ficar pronta (cerca de 30 s). */
const PROCESSING_POLL_MS = 1500;
const PROCESSING_POLLS = 20;

/** Imagens prontas da biblioteca, com as pastas para o filtro. */
async function fetchImages(
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<PickerPage> {
  const query = new URLSearchParams({ status: "READY", ...params });
  const response = await fetch(`/api/admin/media?${query}`, { signal });
  if (!response.ok) throw new Error("Unable to load media");
  const page = (await response.json()) as PickerPage;
  return {
    folders: page.folders,
    media: page.media.filter(
      (item) =>
        item.processingStatus === "READY" &&
        (item.category === "IMAGE_RASTER" || item.category === "IMAGE_SVG"),
    ),
  };
}

/**
 * Seletor de imagem da biblioteca de mídia (pastas, busca, envio e grade de seleção única), compartilhado
 * pelo editor de código (Pages e Scripts) e pelo favicon em Settings.
 *
 * Rótulos de fechar: `cancelLabel` nomeia o botão do rodapé e `closeLabel` nomeia o X do canto
 * (texto só para leitor de tela). São separados e obrigatórios, como no `ConfirmDialog`: o X
 * anuncia "Fechar"/"Close" do dicionário e o rodapé "Cancelar"/"Cancel" (fase 4, A3, design ›
 * Diálogos e decisão humana de estender o "Fechar" a este seletor). Quem usa o componente passa
 * os dois do dicionário do módulo, pois ele é client e não conhece o idioma do painel.
 *
 * Com `current` (troca de imagem no código) o rodapé mostra a imagem atual e, depois da escolha, a
 * nova ao lado. Quando a linha tem várias imagens, as miniaturas atuais escolhem qual será trocada.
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
    upload: "Upload from this computer",
    uploading: "Uploading…",
    uploadError: "Unable to upload the image.",
  };
  const [items, setItems] = useState<MediaGridItem[]>([]);
  const [folders, setFolders] = useState<PickerFolder[]>([]);
  const [folderId, setFolderId] = useState("");
  const [query, setQuery] = useState("");
  const [selectedOverride, setSelectedOverride] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  /** Muda a cada abertura ou fechamento: um envio antigo não escolhe imagem num diálogo novo. */
  const sessionRef = useRef(0);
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
        fetchImages(
          {
            ...(folderId ? { folderId } : {}),
            ...(query.trim() ? { q: query.trim() } : {}),
          },
          controller.signal,
        )
          .then((page) => {
            setItems(page.media);
            setFolders(page.folders);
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

  useEffect(() => {
    sessionRef.current += 1;
  }, [open]);

  /**
   * Envia do computador para a pasta aberta (ou a base) e já deixa a imagem escolhida. O servidor
   * processa em segundo plano, por isso a lista é relida até ela ficar pronta.
   */
  const upload = async (file: File | undefined) => {
    const target = folderId || folders.find((folder) => folder.isBase)?.id;
    if (!file || !target || uploading) return;
    const session = sessionRef.current;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("folderId", target);
      form.append("files", file);
      const { items: sent, errors } = await requestJson<{
        items: Array<{ id: string }>;
        errors: Array<{ message: string }>;
      }>("/api/admin/media", { method: "POST", body: form });
      if (!sent[0]) throw new Error(errors[0]?.message);
      for (let attempt = 0; attempt < PROCESSING_POLLS; attempt += 1) {
        const page = await fetchImages({ folderId: target });
        if (sessionRef.current !== session) return;
        if (page.media.some((item) => item.id === sent[0].id)) {
          setQuery("");
          setFolderId(folderId);
          setItems(page.media);
          setSelectedOverride(sent[0].id);
          return;
        }
        await new Promise((done) => setTimeout(done, PROCESSING_POLL_MS));
      }
      throw new Error();
    } catch (uploadError) {
      if (sessionRef.current === session)
        setError((uploadError as ApiError).message || copy.uploadError);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  /** Fecha por qualquer caminho sem levar a escolha para a próxima abertura. */
  const close = () => {
    setSelectedOverride(null);
    setError(null);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => (nextOpen ? onOpenChange(true) : close())}
    >
      {/* X do canto = `closeLabel` ("Fechar"); botão do rodapé = `cancelLabel` ("Cancelar"). */}
      <DialogContent className="sm:max-w-[54rem]" closeLabel={closeLabel}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-1">
          <div
            aria-label={copy.folder}
            className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto p-1"
            role="group"
          >
            {[{ id: "", name: copy.allMedia, color: null }, ...folders].map(
              (folder) => (
                <button
                  aria-pressed={folder.id === folderId}
                  className={chipClass(folder.id === folderId, false)}
                  key={folder.id}
                  type="button"
                  onClick={() => setFolderId(folder.id)}
                >
                  {folder.id ? (
                    <Folder
                      aria-hidden
                      className="size-4 shrink-0"
                      style={{ color: folder.color ?? undefined }}
                    />
                  ) : null}
                  <span className="truncate">{folder.name}</span>
                </button>
              ),
            )}
          </div>
          <ExpandingSearch
            label={copy.search}
            value={query}
            onChange={setQuery}
          />
          <input
            accept=".jpg,.jpeg,.png,.webp,.gif,.svg"
            aria-label={copy.upload}
            className="sr-only"
            name="media-picker-upload"
            ref={fileRef}
            tabIndex={-1}
            type="file"
            onChange={(event) => void upload(event.target.files?.[0])}
          />
          <IconButton
            disabled={uploading || !folders.length}
            icon={Upload}
            label={copy.upload}
            onClick={() => fileRef.current?.click()}
          />
        </div>
        {uploading ? (
          <p className="text-muted-foreground text-sm" role="status">
            {copy.uploading}
          </p>
        ) : null}
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
        <div className="h-[50svh] overflow-y-auto">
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
        <DialogFooter className="items-center">
          {current ? (
            <div
              aria-live="polite"
              className="mr-auto flex min-w-0 items-center gap-2 text-sm"
            >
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
              {selectedItem ? (
                <>
                  <ArrowRight
                    aria-hidden
                    className="text-muted-foreground size-4 shrink-0"
                  />
                  <span className="sr-only">
                    {copy.replacement}: {imageLabel(selectedItem.url)}
                  </span>
                  <SwapImage url={selectedItem.url} />
                </>
              ) : (
                <span className="text-muted-foreground">{copy.current}</span>
              )}
            </div>
          ) : null}
          <Button variant="outline" onClick={close}>
            {cancelLabel}
          </Button>
          <Button
            disabled={!selectedItem}
            onClick={() => {
              if (!selectedItem) return;
              onSelect(selectedItem);
              close();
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
    <span className="border-border bg-muted grid h-[2.625rem] w-[4.125rem] shrink-0 place-items-center overflow-hidden rounded-lg border">
      {isPreviewableImageUrl(url) ? (
        // eslint-disable-next-line @next/next/no-img-element -- arquivo da biblioteca, sem otimização
        <img alt="" className="size-full object-contain" src={url} />
      ) : (
        <ImageIcon aria-hidden className="text-muted-foreground size-5" />
      )}
    </span>
  );
}
