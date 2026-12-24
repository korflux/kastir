"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FileImage,
  FolderInput,
  Link as LinkIcon,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

import {
  RowMenu,
  useListCopy,
  type RowMenuItem,
} from "@/components/Shared/ContentList";
import { IconButton } from "@/components/Shared/IconButton";
import { Input } from "@/components/ui/input";
import { isWebpConvertible } from "@/lib/Modules/Media/Components/MediaGrid";
import type {
  MediaCopy,
  MediaDto,
} from "@/lib/Modules/Media/Components/MediaWorkspaceTypes";
import {
  formatMediaBytes,
  mediaStatusLabel,
} from "@/lib/Modules/Media/Components/MediaWorkspaceTypes";
import type { MediaUse } from "@/lib/Modules/Media/Usage";
import { requestJson, type ApiError } from "@/lib/requestJson";

const AUTOSAVE_MS = 450;

/** Onde o arquivo aparece; null enquanto carrega. Falha não atrapalha o resto do painel. */
function useMediaUses(mediaId: string): MediaUse[] | "error" | null {
  const [uses, setUses] = useState<MediaUse[] | "error" | null>(null);
  useEffect(() => {
    let current = true;
    requestJson<{ uses: MediaUse[] }>(`/api/admin/media/${mediaId}/usage`)
      .then((payload) => current && setUses(payload.uses))
      .catch(() => current && setUses("error"));
    return () => {
      current = false;
    };
  }, [mediaId]);
  return uses;
}

/**
 * Detalhes do arquivo aberto: nome, imagem, texto alternativo e onde ele aparece. Mover, substituir,
 * converter e excluir ficam no `⋯`. Nome e textos são salvos sozinhos, pouco depois de digitar.
 *
 * Quem usa monta com `key` do arquivo: o formulário nasce com os valores dele.
 */
export function MediaDetailsPanel({
  activeMedia,
  busyAction,
  dictionary,
  onBeginMutation,
  onFinishMutation,
  onClose,
  onConvert: convertToWebp,
  onDelete: requestDeleteMedia,
  onMove,
  onError,
  onMediaChange,
  onNotice,
  onRefresh,
}: {
  activeMedia: MediaDto;
  busyAction: string | null;
  dictionary: MediaCopy;
  onBeginMutation: (action: string) => boolean;
  onFinishMutation: () => void;
  onClose: () => void;
  onConvert: () => void;
  onDelete: (ids: string[]) => void;
  onMove: () => void;
  onError: (message: string | null) => void;
  onMediaChange: (media: MediaDto) => void;
  onNotice: (message: string) => void;
  onRefresh: () => Promise<void>;
}) {
  const listCopy = useListCopy();
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [editName, setEditName] = useState(activeMedia.name ?? "");
  const [editAlt, setEditAlt] = useState(activeMedia.alt ?? "");
  const [editDescription, setEditDescription] = useState(
    activeMedia.description ?? "",
  );
  const activeIsImage =
    activeMedia.category === "IMAGE_RASTER" ||
    activeMedia.category === "IMAGE_SVG";
  const mutationBusy = busyAction !== null;

  /** Persiste somente campos alterados e devolve o registro atualizado ao workspace. */
  const persistDetails = useCallback(async () => {
    const name = editName.trim();
    if (!name) return;
    if (
      activeMedia.name === name &&
      (activeMedia.alt ?? "") === editAlt &&
      (activeMedia.description ?? "") === editDescription
    ) {
      return;
    }
    if (!onBeginMutation(`save:${activeMedia.id}`)) return;
    onError(null);
    try {
      const payload = await requestJson<{ media: MediaDto }>(
        `/api/admin/media/${activeMedia.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name,
            alt: editAlt,
            description: editDescription,
          }),
        },
      );
      onMediaChange(payload.media);
    } catch (saveError) {
      onError((saveError as ApiError).message || dictionary.error);
    } finally {
      onFinishMutation();
    }
  }, [
    activeMedia,
    dictionary.error,
    editAlt,
    editDescription,
    editName,
    onBeginMutation,
    onFinishMutation,
    onError,
    onMediaChange,
  ]);

  useEffect(() => {
    if (mutationBusy) return;
    const timer = window.setTimeout(() => void persistDetails(), AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [activeMedia, mutationBusy, persistDetails]);

  /** Copia somente URLs prontas e as resolve contra a origem atual. */
  const copyLink = async () => {
    if (activeMedia.processingStatus !== "READY") return;
    await navigator.clipboard.writeText(
      new URL(activeMedia.url, window.location.origin).toString(),
    );
    onNotice(listCopy.linkCopied);
  };

  /** Substitui o arquivo ativo, atualiza a biblioteca e libera nova seleção do mesmo arquivo. */
  const submitReplacement = async (file: File | undefined) => {
    if (!file) return;
    if (!onBeginMutation(`replace:${activeMedia.id}`)) return;
    onError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      await requestJson(`/api/admin/media/${activeMedia.id}/replace`, {
        method: "POST",
        body: form,
      });
      onNotice(dictionary.uploadHint);
      await onRefresh();
    } catch (replaceError) {
      onError((replaceError as ApiError).message || dictionary.error);
    } finally {
      onFinishMutation();
      if (replaceInputRef.current) replaceInputRef.current.value = "";
    }
  };

  const uses = useMediaUses(activeMedia.id);
  const menuItems: RowMenuItem[] = [
    {
      key: "move",
      label: dictionary.moveToFolder,
      icon: FolderInput,
      disabled: mutationBusy,
      onSelect: onMove,
    },
    {
      key: "replace",
      label: dictionary.replace,
      icon: RefreshCw,
      disabled: mutationBusy,
      onSelect: () => replaceInputRef.current?.click(),
    },
    ...(isWebpConvertible(activeMedia)
      ? [
          {
            key: "convert",
            label: dictionary.convertToWebp,
            icon: FileImage,
            disabled: mutationBusy,
            onSelect: convertToWebp,
          },
        ]
      : []),
    {
      key: "delete",
      label: dictionary.delete,
      icon: Trash2,
      destructive: true,
      disabled: mutationBusy,
      onSelect: () => requestDeleteMedia([activeMedia.id]),
    },
  ];

  return (
    <aside
      aria-label={dictionary.details}
      className="bg-card border-border flex h-full min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl border p-3"
      data-testid="media-details"
    >
      <div className="flex shrink-0 items-center gap-1">
        <Input
          aria-label={dictionary.name}
          className="hover:border-input min-w-0 flex-1 border-transparent font-medium"
          disabled={mutationBusy}
          id="media-name"
          required
          value={editName}
          onChange={(event) => setEditName(event.target.value)}
        />
        <IconButton
          disabled={activeMedia.processingStatus !== "READY"}
          icon={LinkIcon}
          label={dictionary.copyLink}
          onClick={() => void copyLink()}
        />
        <RowMenu items={menuItems} name={activeMedia.name} />
        <IconButton
          icon={X}
          label={dictionary.close}
          // Grava antes de sair: o salvamento automático espera e seria cancelado ao desmontar.
          onClick={() => void persistDetails().then(onClose)}
        />
        <input
          accept=".jpg,.jpeg,.png,.webp,.gif,.svg,.pdf,.mp4"
          aria-label={dictionary.replace}
          className="hidden"
          disabled={mutationBusy}
          name="media-replace-file"
          ref={replaceInputRef}
          type="file"
          onChange={(event) => void submitReplacement(event.target.files?.[0])}
        />
      </div>

      <div className="bg-muted/40 relative h-56 shrink-0 overflow-hidden rounded-lg xl:h-44">
        {activeIsImage && activeMedia.processingStatus === "READY" ? (
          <Image
            alt={activeMedia.alt ?? activeMedia.name}
            className="object-contain p-1.5"
            fill
            sizes="(max-width: 1280px) 100vw, 20rem"
            src={activeMedia.url}
            unoptimized
          />
        ) : (
          <span className="text-muted-foreground flex h-full items-center justify-center px-2 text-center text-xs">
            {mediaStatusLabel(activeMedia.processingStatus, dictionary)}
          </span>
        )}
      </div>

      {activeIsImage ? (
        <label className="grid gap-1.5 text-sm" htmlFor="media-alt">
          {dictionary.alt}
          <Input
            disabled={mutationBusy}
            id="media-alt"
            value={editAlt}
            onChange={(event) => setEditAlt(event.target.value)}
          />
        </label>
      ) : null}

      <section className="grid gap-1.5 text-sm">
        <h3>{dictionary.usedIn}</h3>
        {uses === null ? (
          <p className="text-muted-foreground" role="status">
            {dictionary.loading}
          </p>
        ) : uses === "error" ? (
          <p className="text-muted-foreground">{dictionary.usedInError}</p>
        ) : uses.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {uses.map((use) => (
              <li className="min-w-0" key={`${use.type}:${use.id}`}>
                <Link
                  className="bg-muted hover:text-brand block truncate rounded-full px-2.5 py-1 text-xs"
                  href={
                    use.type === "PAGE"
                      ? `/admin/pages/${use.id}`
                      : `/admin/custom-code/${use.id}`
                  }
                >
                  {use.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{dictionary.usedNowhere}</p>
        )}
      </section>

      <details className="text-sm">
        <summary className="text-muted-foreground cursor-pointer">
          {dictionary.moreDetails}
        </summary>
        <label className="mt-2 grid gap-1.5" htmlFor="media-description">
          {dictionary.descriptionLabel}
          <textarea
            className="border-input bg-background focus-visible:ring-ring/50 min-h-16 w-full resize-none rounded-lg border px-2.5 py-1.5 outline-none focus-visible:ring-3"
            disabled={mutationBusy}
            id="media-description"
            rows={2}
            value={editDescription}
            onChange={(event) => setEditDescription(event.target.value)}
          />
        </label>
        <p className="text-muted-foreground mt-2 text-xs break-words">
          {activeMedia.fileName}, {formatMediaBytes(activeMedia.sizeBytes)}
        </p>
      </details>
      {busyAction === `save:${activeMedia.id}` ? (
        <p className="text-muted-foreground text-xs" role="status">
          {dictionary.saving}
        </p>
      ) : null}
    </aside>
  );
}
