"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, List } from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { FolderChips } from "@/components/Shared/FolderChips";
import { IconButton } from "@/components/Shared/IconButton";
import { ListErrorBanner } from "@/components/Shared/ListErrorBanner";
import { NoticeToast } from "@/components/Shared/NoticeToast";
import { useDismissibleNotice } from "@/components/Shared/useDismissibleNotice";
import { useFolderMoves } from "@/components/Shared/useFolderMoves";
import { useListActions } from "@/components/Shared/useListActions";
import { useRowSelection } from "@/components/Shared/useRowSelection";
import { MediaDetailsPanel } from "@/lib/Modules/Media/Components/MediaDetailsPanel";
import { isWebpConvertible } from "@/lib/Modules/Media/Components/MediaGrid";
import { MediaLibrary } from "@/lib/Modules/Media/Components/MediaLibrary";
import { MediaUploadDropzone } from "@/lib/Modules/Media/Components/MediaUploadDropzone";
import type {
  FolderCopy,
  FolderDto,
  MediaCopy,
  MediaDto,
} from "@/lib/Modules/Media/Components/MediaWorkspaceTypes";
import { requestJson, type ApiError } from "@/lib/requestJson";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { cn } from "@/lib/utils";

const API = "/api/admin/media";
const MEDIA_PAGE_SIZE = 8;
type PendingConfirmation = { kind: "delete-media"; ids: string[] };

/** Calcula as páginas que a UI já mostrou e precisa revalidar após uma mutação. */
export function getMediaRefreshPages(loadedCount: number): number[] {
  const boundedCount = Math.max(MEDIA_PAGE_SIZE, loadedCount);
  return Array.from(
    { length: Math.ceil(boundedCount / MEDIA_PAGE_SIZE) },
    (_, index) => index + 1,
  );
}

/** Mantém todos os itens das páginas e remove apenas duplicatas de borda. */
export function mergeMediaPages<T extends { id: string }>(
  pages: readonly T[][],
): T[] {
  const seen = new Set<string>();
  return pages.flat().filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/** Orquestra filtros, seleção e ações entre os componentes focados de Mídia. */
export function MediaWorkspace({
  bulkDictionary,
  canBulk,
  dictionary,
  folderDictionary,
}: {
  bulkDictionary: PanelDictionary["bulk"];
  canBulk: boolean;
  dictionary: MediaCopy;
  folderDictionary: FolderCopy;
}) {
  const [media, setMedia] = useState<MediaDto[]>([]);
  const [folders, setFolders] = useState<FolderDto[]>([]);
  const [folderCounts, setFolderCounts] = useState<Record<string, number>>({});
  const [mediaTotal, setMediaTotal] = useState(0);
  const [mediaPage, setMediaPage] = useState(1);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeMediaId, setActiveMediaId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Sucesso some sozinho; erro (abaixo) fica fixo.
  const {
    action: noticeAction,
    notice,
    show: showNotice,
    clear: clearNotice,
  } = useDismissibleNotice(4000);
  // Grid padrão; lista é só apresentação (sem persistir).
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(
    null,
  );
  const mediaLenRef = useRef(0);

  const activeMedia = media.find((item) => item.id === activeMediaId) ?? null;
  const baseFolder = folders.find((folder) => folder.isBase) ?? null;
  const uploadFolderId = selectedFolderId ?? baseFolder?.id ?? "";
  const countByFolder = useMemo(
    () => new Map(Object.entries(folderCounts)),
    [folderCounts],
  );
  const hasMoreMedia = media.length < mediaTotal;
  const visibleIds = useMemo(() => media.map((item) => item.id), [media]);
  const selection = useRowSelection({
    resetKey: `${selectedFolderId ?? "all"}:${query}`,
    visibleIds,
  });
  const selectedIds = selection.selectedIds;

  useEffect(() => {
    mediaLenRef.current = media.length;
  }, [media]);

  /** Carrega mídia e folders numa única requisição, com modos de append e refresh. */
  const loadWorkspace = useCallback(
    async (options?: {
      append?: boolean;
      page?: number;
      /** Re-fetch páginas já visíveis (poll de PROCESSING / pós-upload). */
      refreshVisible?: boolean;
    }): Promise<{
      media: MediaDto[];
      folders: FolderDto[];
      total: number;
    } | null> => {
      const append = options?.append === true;
      const refreshVisible = options?.refreshVisible === true;
      const pageToLoad = append
        ? (options?.page ?? mediaPage + 1)
        : refreshVisible
          ? 1
          : (options?.page ?? 1);
      const pagesToLoad = refreshVisible
        ? getMediaRefreshPages(mediaLenRef.current)
        : [pageToLoad];

      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const loadPage = async (page: number) => {
          const params = new URLSearchParams();
          params.set("page", String(page));
          params.set("pageSize", String(MEDIA_PAGE_SIZE));
          if (selectedFolderId) params.set("folderId", selectedFolderId);
          if (query.trim()) params.set("q", query.trim());
          return requestJson<{
            media: MediaDto[];
            folders: FolderDto[];
            folderCounts: Record<string, number>;
            total: number;
            page: number;
            pageSize: number;
          }>(`${API}?${params.toString()}`);
        };
        const payloads = await Promise.all(pagesToLoad.map(loadPage));
        const firstPayload = payloads[0]!;
        const refreshedMedia = refreshVisible
          ? mergeMediaPages(payloads.map((page) => page.media))
          : firstPayload.media;

        // O primeiro payload é a fonte única de folders e total da tela.
        setFolders(firstPayload.folders);
        setFolderCounts(firstPayload.folderCounts);
        setMediaTotal(firstPayload.total);
        if (append) {
          setMedia((current) => {
            const seen = new Set(current.map((item) => item.id));
            return [
              ...current,
              ...firstPayload.media.filter((item) => !seen.has(item.id)),
            ];
          });
          setMediaPage(firstPayload.page);
        } else {
          setMedia(refreshedMedia);
          setMediaPage(refreshVisible ? pagesToLoad.length : firstPayload.page);
          setActiveMediaId((current) =>
            current && refreshedMedia.some((item) => item.id === current)
              ? current
              : null,
          );
        }
        return {
          media: refreshedMedia,
          folders: firstPayload.folders,
          total: firstPayload.total,
        };
      } catch (loadError) {
        setError((loadError as ApiError).message || dictionary.error);
        return null;
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [dictionary.error, mediaPage, query, selectedFolderId],
  );

  // Busca/pasta: reseta para página 1.
  useEffect(() => {
    const timer = window.setTimeout(
      () => void loadWorkspace({ page: 1 }),
      query ? 250 : 0,
    );
    return () => window.clearTimeout(timer);
    // loadWorkspace muda com query/folder — intencional.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reage a filtros
  }, [query, selectedFolderId]);

  /** Troca o filtro de pasta e limpa seleções que pertenciam ao recorte anterior. */
  const selectFolder = (folderId: string | null) => {
    setSelectedFolderId(folderId);
    selection.clear();
    setActiveMediaId(null);
    setMediaPage(1);
  };

  /** Seleciona a mídia; o painel de detalhes hidrata o próprio formulário. */
  const openMediaDetails = (item: MediaDto) => setActiveMediaId(item.id);

  /** Alterna um ID na seleção múltipla sem duplicatas. */
  const toggleSelected = (mediaId: string) => {
    selection.toggle(mediaId);
  };

  /** Atualiza todas as páginas visíveis sem criar uma segunda cadeia de polling. */
  const refreshVisible = useCallback(async () => {
    await loadWorkspace({ refreshVisible: true });
  }, [loadWorkspace]);

  const actions = useListActions({
    bulkCopy: bulkDictionary,
    bulkPath: `${API}/bulk`,
    clearNotice,
    deselect: selection.remove,
    errorFallback: dictionary.error,
    reload: refreshVisible,
    setError,
    showNotice,
  });
  const {
    beginMutation,
    busyAction,
    finishMutation,
    isBusy: mutationBusy,
  } = actions;
  const moves = useFolderMoves({
    actions,
    bulkPath: `${API}/bulk`,
    folders,
    items: media,
    labels: folderDictionary,
    moveOne: (id, folderId) =>
      requestJson(`${API}/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ folderId }),
      }),
  });

  /** Converte o arquivo aberto; a troca termina em segundo plano e o polling a acompanha. */
  const convertToWebp = (target: MediaDto) => {
    if (!isWebpConvertible(target)) return;
    void actions.run(
      `convert:${target.id}`,
      () => requestJson(`${API}/${target.id}/convert`, { method: "POST" }),
      { notice: () => ({ message: dictionary.processing }) },
    );
  };

  /** Abre confirmação somente quando existe ao menos uma mídia para excluir. */
  const requestDeleteMedia = (ids: string[]) => {
    if (!ids.length || mutationBusy) return;
    setConfirmation({ kind: "delete-media", ids });
  };

  /** Executa a exclusão somente após a confirmação explícita. */
  const runConfirmation = async () => {
    if (!confirmation) return;
    if (await actions.runBulk({ action: "delete", ids: confirmation.ids })) {
      setActiveMediaId(null);
    }
    setConfirmation(null);
  };

  const bulkDeleteNeedsPhrase = Boolean(
    confirmation && confirmation.ids.length > 1,
  );

  /** Atualiza uma mídia sem invalidar seleção, paginação ou as demais áreas. */
  const updateMedia = useCallback((updated: MediaDto) => {
    setMedia((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
  }, []);

  /** Carrega exatamente a próxima página quando o sentinel da biblioteca aparece. */
  const loadMore = useCallback(() => {
    if (mutationBusy || loading || loadingMore || !hasMoreMedia) return;
    void loadWorkspace({ append: true, page: mediaPage + 1 });
  }, [
    hasMoreMedia,
    loadWorkspace,
    loading,
    loadingMore,
    mediaPage,
    mutationBusy,
  ]);

  return (
    <MediaUploadDropzone
      dictionary={dictionary}
      folderId={uploadFolderId}
      query={query}
      mutationBusy={mutationBusy}
      uploadBusy={busyAction === "upload"}
      viewControls={
        <IconButton
          icon={viewMode === "grid" ? List : LayoutGrid}
          label={
            viewMode === "grid" ? dictionary.viewAsList : dictionary.viewAsGrid
          }
          onClick={() =>
            setViewMode((mode) => (mode === "grid" ? "list" : "grid"))
          }
        />
      }
      onBeginMutation={beginMutation}
      onFinishMutation={finishMutation}
      onClearNotice={clearNotice}
      onError={setError}
      onNotice={showNotice}
      onQueryChange={setQuery}
      onRefresh={() => loadWorkspace({ page: 1 }).then(() => undefined)}
      onResolveFolderId={async () => {
        const fresh = await loadWorkspace({ page: 1 });
        return (
          selectedFolderId ??
          fresh?.folders.find((folder) => folder.isBase)?.id ??
          ""
        );
      }}
    >
      <ListErrorBanner
        error={error}
        retryLabel={dictionary.retry}
        onRetry={() => void loadWorkspace()}
      />
      <FolderChips
        basePath={`${API}/folders`}
        beginMutation={beginMutation}
        busy={mutationBusy}
        confirm={{
          title: dictionary.confirmFolderDeleteTitle,
          description: dictionary.confirmFolderDeleteDescription,
          working: dictionary.working,
        }}
        counts={countByFolder}
        errorFallback={dictionary.error}
        finishMutation={finishMutation}
        folders={folders}
        labels={folderDictionary}
        selectedId={selectedFolderId}
        onDropItem={(id, folderId) => moves.move([id], folderId)}
        onError={setError}
        onRefresh={() => loadWorkspace({ page: 1 })}
        onSelect={selectFolder}
      />

      {/*
        Os detalhes só ocupam espaço com um arquivo aberto: coluna à direita de `xl` em diante; abaixo,
        no lugar da biblioteca, que fica montada (escondida) para não perder rolagem e páginas lidas.
      */}
      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden">
        <div
          className={cn(
            "min-h-0 min-w-0 flex-1",
            activeMedia && "hidden xl:block",
          )}
        >
          <MediaLibrary
            allSelected={selection.allSelected}
            bulkDictionary={bulkDictionary}
            busyAction={busyAction}
            canBulk={canBulk}
            dictionary={dictionary}
            hasMoreMedia={hasMoreMedia}
            loading={loading}
            loadingMore={loadingMore}
            media={media}
            selectedIds={selectedIds}
            selectionAtLimit={selection.atLimit}
            someSelected={selection.someSelected}
            viewMode={viewMode}
            onConvertSelected={() =>
              void actions.runBulk({
                action: "convert-webp",
                ids: [...selectedIds],
              })
            }
            onDeleteSelected={requestDeleteMedia}
            onClearSelection={selection.clear}
            onMoveSelected={() => moves.openDialog([...selectedIds], true)}
            onLoadMore={loadMore}
            onOpenDetails={openMediaDetails}
            onRefresh={refreshVisible}
            onToggleAllSelection={() => selection.toggleAll(visibleIds)}
            onToggleSelected={toggleSelected}
          />
        </div>
        {activeMedia ? (
          <div className="min-h-0 w-full xl:w-80 xl:shrink-0">
            <MediaDetailsPanel
              key={activeMedia.id}
              activeMedia={activeMedia}
              busyAction={busyAction}
              dictionary={dictionary}
              onBeginMutation={beginMutation}
              onFinishMutation={finishMutation}
              onClose={() => setActiveMediaId(null)}
              onConvert={() => convertToWebp(activeMedia)}
              onDelete={requestDeleteMedia}
              onError={setError}
              onMove={() => moves.openDialog([activeMedia.id])}
              onMediaChange={updateMedia}
              onNotice={showNotice}
              onRefresh={refreshVisible}
            />
          </div>
        ) : null}
      </div>

      {moves.dialog}
      <NoticeToast
        action={noticeAction}
        closeLabel={dictionary.close}
        notice={notice}
        onClose={clearNotice}
      />
      <ConfirmDialog
        busy={mutationBusy}
        busyLabel={dictionary.working}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.delete}
        destructive
        description={dictionary.confirmDeleteDescription}
        expectedText={
          bulkDeleteNeedsPhrase ? dictionary.confirmBulkDeletePhrase : undefined
        }
        expectedTextLabel={
          bulkDeleteNeedsPhrase
            ? dictionary.confirmBulkDeletePhraseLabel
            : undefined
        }
        open={Boolean(confirmation)}
        title={dictionary.confirmDeleteTitle}
        onConfirm={() => void runConfirmation()}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setConfirmation(null);
        }}
      />
    </MediaUploadDropzone>
  );
}
