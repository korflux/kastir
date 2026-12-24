"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  Eye,
  FileText,
  FolderInput,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import {
  AgentMark,
  ContentRow,
  ContentRows,
  ListBar,
  PublishButton,
  publishMenuItems,
  RowMedia,
  RowMenu,
  RowWhen,
  StatePill,
  TrashRow,
  useListCopy,
  type RowMenuItem,
  type RowSelection,
} from "@/components/Shared/ContentList";
import { FolderChips, folderDragProps } from "@/components/Shared/FolderChips";
import { collectFolderSubtreeIds } from "@/components/Shared/folders";
import { ListErrorBanner } from "@/components/Shared/ListErrorBanner";
import {
  countTabs,
  matchesTab,
  publishableRowState,
  type ListTab,
} from "@/components/Shared/listTabs";
import { NoticeToast } from "@/components/Shared/NoticeToast";
import { RenameDialog } from "@/components/Shared/RenameDialog";
import { ListEmptyState } from "@/components/Shared/ResponsiveList";
import { useDismissibleNotice } from "@/components/Shared/useDismissibleNotice";
import { useFolderMoves } from "@/components/Shared/useFolderMoves";
import { useListActions } from "@/components/Shared/useListActions";
import { ListBulkBar, useListTrash } from "@/components/Shared/useListTrash";
import { useRowSelection } from "@/components/Shared/useRowSelection";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  findMediaReferenceRanges,
  isPreviewableImageUrl,
} from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import { PagePreviewDialog } from "@/lib/Modules/Pages/Components/PagePreview";
import type { ListLastChangeDto } from "@/lib/Modules/Revisions/listState";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  getListedPagePath,
  getPublishedPagePath,
} from "@/lib/Modules/Pages/publicUrl";
import {
  formatPanelDate,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import {
  turnOn,
  turnOnNoticeKey,
} from "@/lib/Modules/Revisions/Components/revisionEditorState";
import { requestJson } from "@/lib/requestJson";
import { cn } from "@/lib/utils";
import { compareByName, type NameSortDir } from "@/lib/utils/nameSort";

const API = "/api/admin/pages";

type PageDto = {
  id: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  activeSnippetCount?: number;
  folderId: string;
  authorId: string;
  author?: { id: string; name: string } | null;
  deletedBy?: { id: string; name: string } | null;
  publishedRevisionId?: string | null;
  publishedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt?: string;
  /** HTML do rascunho; a lista só tira dele a miniatura. */
  content?: string;
  hasUnpublishedChanges?: boolean;
  lastChange?: ListLastChangeDto | null;
};

type FolderDto = {
  id: string;
  name: string;
  color: string | null;
  parentId: string | null;
  isBase: boolean;
};

/** Ações de ciclo de vida de uma página; lança o `ApiError` (código e mensagem do servidor). */
const callPageAction = (
  pageId: string,
  action: "publish" | "activate" | "unpublish" | "duplicate",
) => requestJson(`${API}/${pageId}/${action}`, { method: "POST" });

/** Grava só os campos enviados; o conteúdo do rascunho não é tocado. */
const updatePage = (
  pageId: string,
  input: { title?: string; slug?: string; folderId?: string },
) =>
  requestJson(`${API}/${pageId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });

/** Filtros da lista, na ordem do menu. */
const TABS = ["all", "live", "drafts", "pending", "agent", "trash"] as const;

/** Primeira imagem da página que o painel consegue mostrar, para a miniatura da linha. */
function firstPageImage(content: string | undefined): string | null {
  if (!content) return null;
  const range = findMediaReferenceRanges(content).find(({ from, to }) =>
    isPreviewableImageUrl(content.slice(from, to)),
  );
  return range ? content.slice(range.from, range.to) : null;
}

/**
 * Listagem de Páginas: cabeçalho em uma linha, faixa de pastas, seleção em massa e linhas (ou a
 * lixeira). As peças são de `ContentList`, `FolderChips` e dos hooks de listagem; aqui ficam os dados
 * e o que é só de Páginas.
 *
 * Os filtros agem sobre o que já foi carregado (a API devolve todas as páginas); a lixeira é outra
 * consulta. Só a seção rola, em todas as larguras.
 */
export function PagesWorkspace({
  bulkDictionary,
  canBulk,
  dictionary,
  folderDictionary,
  formatSettings,
  homePageId,
  locale = "en",
  publicOrigin,
}: {
  bulkDictionary: PanelDictionary["bulk"];
  canBulk: boolean;
  dictionary: PanelDictionary["pages"];
  folderDictionary: PanelDictionary["folders"];
  formatSettings?: PanelFormatSettings;
  homePageId?: string | null;
  locale?: string;
  publicOrigin: string;
}) {
  const [pages, setPages] = useState<PageDto[]>([]);
  const [folders, setFolders] = useState<FolderDto[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [tab, setTab] = useState<ListTab>("all");
  const trashMode = tab === "trash";
  const [search, setSearch] = useState("");
  // Ordenação só de apresentação: a API devolve por criação. Vale na lista e na lixeira.
  const [sortDir, setSortDir] = useState<NameSortDir>("asc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toast = useDismissibleNotice(4000);
  /** Página aberta no diálogo "Ver", em "Mudar nome e endereço" ou na confirmação de tirar do ar. */
  const [viewing, setViewing] = useState<PageDto | null>(null);
  const [renaming, setRenaming] = useState<PageDto | null>(null);
  const [unpublishId, setUnpublishId] = useState<string | null>(null);
  const listCopy = useListCopy();

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (trashMode) params.set("trash", "1");
      if (search.trim()) params.set("search", search.trim());
      const query = params.size ? `?${params.toString()}` : "";
      const payload = await requestJson<{
        pages: PageDto[];
        folders: FolderDto[];
      }>(`${API}${query}`);
      setPages(payload.pages);
      setFolders(payload.folders);
      // Pasta escolhida que deixou de existir (excluída) volta para "Todas".
      setSelectedFolderId((current) =>
        payload.folders.some((folder) => folder.id === current)
          ? current
          : null,
      );
    } catch {
      setError(dictionary.error);
    } finally {
      setLoading(false);
    }
  }, [dictionary.error, trashMode, search]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => void loadWorkspace(),
      search ? 250 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [loadWorkspace, search]);

  /** Páginas da pasta escolhida (com subpastas), antes do filtro: é sobre elas que ele conta. */
  const folderPages = useMemo(() => {
    const subtree =
      selectedFolderId && !trashMode
        ? collectFolderSubtreeIds(selectedFolderId, folders)
        : null;
    return pages.filter(
      (page) =>
        (page.deletedAt != null) === trashMode &&
        (!subtree || subtree.has(page.folderId)),
    );
  }, [pages, selectedFolderId, trashMode, folders]);
  const visiblePages = useMemo(
    () =>
      folderPages
        .filter((page) => matchesTab(publishableRowState(page), tab))
        .sort((a, b) => compareByName(a.title, b.title, sortDir)),
    [folderPages, tab, sortDir],
  );
  const counts = countTabs(folderPages.map(publishableRowState), TABS, tab);
  const folderCounts = useMemo(() => {
    const byFolder = new Map<string, number>();
    for (const page of pages) {
      byFolder.set(page.folderId, (byFolder.get(page.folderId) ?? 0) + 1);
    }
    return byFolder;
  }, [pages]);

  const visiblePageIds = useMemo(
    () => visiblePages.map((page) => page.id),
    [visiblePages],
  );
  const selection = useRowSelection({
    resetKey: `${selectedFolderId ?? "all"}:${search}:${tab}`,
    visibleIds: visiblePageIds,
  });

  const actions = useListActions({
    bulkCopy: bulkDictionary,
    bulkPath: `${API}/bulk`,
    clearNotice: toast.clear,
    deselect: selection.remove,
    errorFallback: dictionary.error,
    reload: loadWorkspace,
    setError,
    showNotice: toast.show,
  });
  const { busyAction, isBusy } = actions;
  const trash = useListTrash({
    actions,
    basePath: API,
    copy: dictionary,
    // No ar, a página sai do site; com script próprio, a restauração não devolve o vínculo.
    needsConfirmation: (id) => {
      const page = pages.find((item) => item.id === id);
      return page?.status === "PUBLISHED" || Boolean(page?.activeSnippetCount);
    },
  });
  const moves = useFolderMoves({
    actions,
    bulkPath: `${API}/bulk`,
    folders,
    items: pages,
    labels: folderDictionary,
    moveOne: (id, folderId) => updatePage(id, { folderId }),
  });

  /**
   * Põe a página no ar: publica o rascunho salvo e, só quando o servidor recusa por "sem alteração não
   * publicada", volta ao ar a versão publicada (`turnOn`). A listagem não salva nem compara conteúdo:
   * o servidor decide, então nunca vai ao ar uma versão diferente do rascunho salvo.
   */
  const turnOnPage = (pageId: string) =>
    actions.run(
      `turn-on:${pageId}`,
      () =>
        turnOn({
          publish: () => callPageAction(pageId, "publish"),
          activate: () => callPageAction(pageId, "activate"),
        }),
      {
        notice: (result) =>
          result
            ? { message: dictionary.publishing[turnOnNoticeKey(result)] }
            : null,
      },
    );

  const formatDate = (value: string) =>
    formatPanelDate(value, formatSettings, locale);

  const rowSelection = (page: PageDto): RowSelection | undefined =>
    canBulk
      ? {
          checked: selection.selectedIds.includes(page.id),
          disabled:
            isBusy ||
            (selection.atLimit && !selection.selectedIds.includes(page.id)),
          label: `${bulkDictionary.selectItem}: ${page.title}`,
          name: "selected-pages",
          onToggle: () => selection.toggle(page.id),
        }
      : undefined;

  /** Itens do `⋯`, na ordem da tela; a lixeira é sempre o último. */
  const rowMenuItems = (page: PageDto): RowMenuItem[] => [
    ...publishMenuItems({
      copy: dictionary.publishing,
      publishChangesLabel: listCopy.publishChanges,
      disabled: isBusy,
      live: page.status === "PUBLISHED",
      pending: Boolean(page.hasUnpublishedChanges),
      onTurnOn: () => void turnOnPage(page.id),
      onTurnOff: () => setUnpublishId(page.id),
    }),
    {
      key: "rename",
      label: listCopy.rename.title,
      icon: Pencil,
      disabled: isBusy,
      onSelect: () => setRenaming(page),
    },
    {
      key: "move",
      label: listCopy.moveToFolder,
      icon: FolderInput,
      disabled: isBusy,
      onSelect: () => moves.openDialog([page.id]),
    },
    {
      key: "duplicate",
      label: dictionary.duplicate,
      icon: Copy,
      disabled: isBusy,
      onSelect: () =>
        void actions.run(`duplicate:${page.id}`, () =>
          callPageAction(page.id, "duplicate"),
        ),
    },
    {
      key: "trash",
      label: dictionary.moveToTrash,
      icon: Trash2,
      destructive: true,
      disabled: isBusy,
      onSelect: () => trash.requestTrash([page.id]),
    },
  ];

  const renderRow = (page: PageDto) => {
    const path = getListedPagePath(page.slug, page.id === homePageId);
    if (trashMode) {
      return (
        <TrashRow
          deleted={{
            by: page.deletedBy?.name ?? "—",
            at: formatDate(page.deletedAt ?? ""),
          }}
          detail={path}
          key={page.id}
          remove={
            canBulk
              ? {
                  label: dictionary.permanentlyDelete,
                  disabled: isBusy,
                  onClick: () => trash.requestRemoval([page.id]),
                }
              : undefined
          }
          restore={{
            label: dictionary.restore,
            disabled: isBusy,
            onClick: () => trash.restore([page.id]),
          }}
          selection={rowSelection(page)}
          title={page.title}
        />
      );
    }
    const state = publishableRowState(page);
    return (
      <ContentRow
        actions={
          <>
            {page.hasUnpublishedChanges ? (
              <PublishButton
                disabled={isBusy}
                label={
                  state.live
                    ? listCopy.publishChanges
                    : dictionary.publishing.switchTurnOn
                }
                name={page.title}
                onClick={() => void turnOnPage(page.id)}
              />
            ) : null}
            <Button
              aria-haspopup="dialog"
              aria-label={`${dictionary.viewer.view}: ${page.title}`}
              data-tip={dictionary.viewer.view}
              size="icon"
              type="button"
              variant="ghost"
              onClick={() => setViewing(page)}
            >
              <Eye aria-hidden className="size-4" />
            </Button>
            <RowMenu items={rowMenuItems(page)} name={page.title} />
          </>
        }
        detail={path}
        drag={isBusy ? undefined : folderDragProps(page.id)}
        key={page.id}
        media={
          // Atalho do mouse para a mesma prévia do botão "Ver"; fora do Tab para não repetir a parada.
          <button
            aria-hidden
            className="block cursor-pointer"
            tabIndex={-1}
            type="button"
            onClick={() => setViewing(page)}
          >
            <RowMedia icon={FileText} src={firstPageImage(page.content)} />
          </button>
        }
        meta={
          <RowWhen
            change={page.lastChange}
            fallback={{
              by: page.author?.name,
              at: page.updatedAt ?? page.createdAt,
            }}
            format={formatDate}
          />
        }
        selection={rowSelection(page)}
        state={
          <StatePill
            busyLabel={
              busyAction === `turn-on:${page.id}`
                ? dictionary.publishing.buttonPublishing
                : busyAction === `unpublish:${page.id}`
                  ? dictionary.working
                  : undefined
            }
            row={state}
          />
        }
        title={
          <>
            <Link
              className="truncate hover:underline"
              draggable={false}
              href={`/admin/pages/${page.id}`}
            >
              {page.title}
            </Link>
            {state.agent ? <AgentMark /> : null}
          </>
        }
      />
    );
  };

  return (
    <section
      className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-4 py-4 md:gap-4 md:px-8 md:py-5 xl:px-10"
      data-testid="pages-workspace"
    >
      <ListBar
        active={tab}
        counts={counts}
        disabled={isBusy}
        search={{
          label: dictionary.searchBy,
          value: search,
          onChange: setSearch,
        }}
        sortDir={sortDir}
        tabs={TABS}
        title={dictionary.title}
        onChange={setTab}
        onToggleSort={() =>
          setSortDir((dir) => (dir === "asc" ? "desc" : "asc"))
        }
      >
        <Link
          className={cn(buttonVariants({ variant: "go" }), "px-4")}
          href={`/admin/pages/new${selectedFolderId ? `?folderId=${selectedFolderId}` : ""}`}
        >
          <Plus aria-hidden className="size-4" />
          {dictionary.newPage}
        </Link>
      </ListBar>

      <ListErrorBanner
        error={error}
        retryLabel={dictionary.retry}
        onRetry={() => void loadWorkspace()}
      />

      {trashMode ? null : (
        <FolderChips
          basePath={`${API}/folders`}
          beginMutation={actions.beginMutation}
          busy={isBusy}
          confirm={{
            title: dictionary.confirmFolderDeleteTitle,
            description: dictionary.confirmFolderDeleteDescription,
            working: dictionary.working,
          }}
          counts={folderCounts}
          errorFallback={dictionary.error}
          finishMutation={actions.finishMutation}
          folders={folders}
          labels={folderDictionary}
          selectedId={selectedFolderId}
          onDropItem={(id, folderId) => moves.move([id], folderId)}
          onError={setError}
          onRefresh={loadWorkspace}
          onSelect={setSelectedFolderId}
        />
      )}

      {canBulk ? (
        <ListBulkBar
          bulkCopy={bulkDictionary}
          busy={isBusy}
          copy={dictionary}
          selection={selection}
          trash={trash}
          trashMode={trashMode}
          visibleIds={visiblePageIds}
        >
          <Button
            disabled={isBusy}
            size="sm"
            type="button"
            variant="outline"
            onClick={() => moves.openDialog([...selection.selectedIds], true)}
          >
            {bulkDictionary.moveFolder}
          </Button>
        </ListBulkBar>
      ) : null}

      {loading ? (
        <div
          className="text-muted-foreground py-12 text-center text-sm"
          role="status"
        >
          {dictionary.loading}
        </div>
      ) : visiblePages.length === 0 ? (
        <ListEmptyState>
          {folderPages.length ? listCopy.emptyFilter : dictionary.empty}
        </ListEmptyState>
      ) : (
        <ContentRows>{visiblePages.map(renderRow)}</ContentRows>
      )}

      <PagePreviewDialog
        closeLabel={dictionary.close}
        copy={dictionary.viewer}
        page={viewing}
        publishedPath={
          viewing?.status === "PUBLISHED"
            ? getPublishedPagePath(viewing.slug)
            : null
        }
        onClose={() => setViewing(null)}
      />

      {renaming ? (
        <RenameDialog
          copy={{
            cancel: dictionary.cancel,
            close: dictionary.close,
            save: dictionary.save,
            working: dictionary.working,
          }}
          errorFallback={dictionary.error}
          item={{ name: renaming.title, slug: renaming.slug }}
          key={renaming.id}
          prefix={`${publicOrigin.replace(/^https?:\/\//, "").replace(/\/$/, "")}/`}
          whenLive={renaming.status === "PUBLISHED" ? "onPublish" : undefined}
          onClose={() => setRenaming(null)}
          onSave={async ({ name, slug }) => {
            // O erro fica no diálogo; a lista é relida porque o servidor normaliza o endereço.
            await updatePage(renaming.id, { title: name, slug });
            await loadWorkspace();
          }}
        />
      ) : null}
      {moves.dialog}
      {trash.dialog}
      <ConfirmDialog
        busy={isBusy}
        busyLabel={dictionary.working}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.publishing.unpublishConfirm}
        description={dictionary.publishing.unpublishDescription}
        destructive
        open={Boolean(unpublishId)}
        title={dictionary.publishing.unpublishTitle}
        onConfirm={() => {
          if (!unpublishId) return;
          void actions
            .run(
              `unpublish:${unpublishId}`,
              () => callPageAction(unpublishId, "unpublish"),
              {
                notice: () => ({
                  message: dictionary.publishing.noticeTakenOffline,
                }),
              },
            )
            .finally(() => setUnpublishId(null));
        }}
        onOpenChange={(open) => {
          if (!open && !isBusy) setUnpublishId(null);
        }}
      />
      <NoticeToast
        action={toast.action}
        closeLabel={dictionary.close}
        notice={toast.notice}
        onClose={toast.clear}
      />
    </section>
  );
}
