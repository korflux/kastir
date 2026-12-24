"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  Eye,
  FileText,
  Link as LinkIcon,
  Pencil,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";

import { BulkActionBar } from "@/components/Shared/BulkActionBar";
import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import {
  ContentRow,
  ContentRows,
  ListToolbar,
  PublishButton,
  publishMenuItems,
  RowAuthor,
  RowMedia,
  RowMenu,
  StatePill,
  TrashRow,
  useListCopy,
  type RowMenuItem,
  type RowSelection,
} from "@/components/Shared/ContentList";
import { FolderFilter } from "@/components/Shared/FolderFilter";
import { collectFolderSubtreeIds } from "@/components/Shared/FolderTree";
import { ListHeader } from "@/components/Shared/ListHeader";
import {
  countTabs,
  matchesTab,
  publishableRowState,
  type ListTab,
} from "@/components/Shared/listTabs";
import { ListEmptyState } from "@/components/Shared/ResponsiveList";
import { SelectChevron } from "@/components/Shared/SelectChevron";
import { useFolderCrud } from "@/components/Shared/useFolderCrud";
import { useMutationLock } from "@/components/Shared/mutationLock";
import { useRowSelection } from "@/components/Shared/useRowSelection";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  findMediaReferenceRanges,
  isPreviewableImageUrl,
} from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import { PagePreviewDialog } from "@/lib/Modules/Pages/Components/PagePreview";
import {
  PageQuickEditPopover,
  type PageQuickEditInput,
} from "@/lib/Modules/Pages/Components/PageQuickEditPopover";
import type { ListLastChangeDto } from "@/lib/Modules/Revisions/listState";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  getListedPageAbsoluteUrl,
  getListedPagePath,
  getPublishedPagePath,
} from "@/lib/Modules/Pages/publicUrl";
import {
  formatPanelDate,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import type { BulkResult } from "@/lib/Modules/Shared/Bulk";
import {
  turnOn,
  turnOnNoticeKey,
} from "@/lib/Modules/Revisions/Components/revisionEditorState";
import { requestJson, type ApiError } from "@/lib/requestJson";
import { cn } from "@/lib/utils";
import { compareByName, type NameSortDir } from "@/lib/utils/nameSort";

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

type WorkspaceCopy = PanelDictionary["pages"];
type FolderCopy = PanelDictionary["folders"];
type BulkCopy = PanelDictionary["bulk"];

/** Ações de ciclo de vida de uma página, uma por endpoint `/api/admin/pages/:id/...`. */
type PageAction =
  | "publish"
  | "activate"
  | "unpublish"
  | "duplicate"
  | "restore"
  | "trash"
  | "permanently-delete";

type PendingConfirmation =
  | { kind: "trash-page"; id: string }
  | { kind: "trash-pages"; ids: string[] }
  | { kind: "permanent-page"; id: string }
  | { kind: "permanent-pages"; ids: string[] }
  | { kind: "delete-folder"; id: string; reassignToFolderId: string }
  // Tirar do ar pede confirmação (F4): a URL pública passa a dar 404.
  | { kind: "unpublish-page"; id: string }
  | null;

/** Chamada crua ao endpoint da ação; lança o `ApiError` (código e mensagem do servidor). */
function callPageAction(pageId: string, action: PageAction) {
  const method = action === "trash" ? "DELETE" : "POST";
  return requestJson(
    `/api/admin/pages/${pageId}${action === "trash" ? "" : `/${action}`}`,
    action === "permanently-delete"
      ? { method, body: JSON.stringify({ confirmed: true }) }
      : { method },
  );
}

/**
 * Título, frase e botão do diálogo de confirmação conforme a ação pendente. Sem ação
 * pendente o diálogo está fechado e devolve o texto da lixeira (campos são obrigatórios).
 */
function confirmationCopy(
  pending: PendingConfirmation,
  dictionary: PanelDictionary["pages"],
  bulkDictionary: PanelDictionary["bulk"],
  folderDictionary: PanelDictionary["folders"],
): { title: string; description: string; confirmLabel: string } {
  switch (pending?.kind) {
    case "permanent-page":
      return {
        title: dictionary.confirmPermanentTitle,
        description: dictionary.confirmPermanentDescription,
        confirmLabel: dictionary.permanentlyDelete,
      };
    case "permanent-pages":
      return {
        title: dictionary.confirmBulkPermanentTitle,
        description: formatBulkCopy(
          dictionary.confirmBulkPermanentDescription,
          {
            count: pending.ids.length,
          },
        ),
        confirmLabel: dictionary.permanentlyDelete,
      };
    case "trash-pages":
      return {
        title: dictionary.confirmBulkTrashTitle,
        description: formatBulkCopy(dictionary.confirmBulkTrashDescription, {
          count: pending.ids.length,
        }),
        confirmLabel: bulkDictionary.moveToTrash,
      };
    case "delete-folder":
      return {
        title: dictionary.confirmFolderDeleteTitle,
        description: dictionary.confirmFolderDeleteDescription,
        confirmLabel: folderDictionary.delete,
      };
    case "unpublish-page":
      return {
        title: dictionary.publishing.unpublishTitle,
        description: dictionary.publishing.unpublishDescription,
        confirmLabel: dictionary.publishing.unpublishConfirm,
      };
    default:
      return {
        title: dictionary.confirmTrashTitle,
        description: dictionary.confirmTrashDescription,
        confirmLabel: dictionary.moveToTrash,
      };
  }
}

function folderPath(folderId: string, folders: FolderDto[]): string {
  const parts: string[] = [];
  let current = folders.find((folder) => folder.id === folderId);
  while (current) {
    parts.unshift(current.name);
    current = current.parentId
      ? folders.find((folder) => folder.id === current!.parentId)
      : undefined;
  }
  return parts.join(" / ");
}

/** Formata mensagens de lote sem acoplar a barra compartilhada ao i18n do módulo. */
function formatBulkCopy(
  template: string,
  values: Record<string, number>,
): string {
  return Object.entries(values).reduce(
    (copy, [key, value]) => copy.replace(`{${key}}`, String(value)),
    template,
  );
}

/** Abas da lista, na ordem da tela. */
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
 * Listagem de Páginas: abas de estado, filtro de pasta, seleção em massa e linhas (ou a lixeira).
 * As peças da lista são de `ContentList`; aqui ficam os dados e as ações de Páginas.
 *
 * As abas filtram o que já foi carregado (a API devolve todas as páginas); a lixeira é outra
 * consulta. A árvore de pastas abre num popover e continua criando, editando, movendo e excluindo
 * pastas; as confirmações dela moram aqui fora, então sobrevivem ao fechamento do popover.
 *
 * Só a seção rola, em todas as larguras.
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
  bulkDictionary: BulkCopy;
  canBulk: boolean;
  dictionary: WorkspaceCopy;
  folderDictionary: FolderCopy;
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
  /** Edição rápida aberta pelo menu da linha, presa ao botão `⋯` que a abriu. */
  const [quickEdit, setQuickEdit] = useState<{
    id: string;
    anchor: HTMLElement | null;
  } | null>(null);
  const [search, setSearch] = useState("");
  // Ordenação só de apresentação: a API devolve por criação. Vale na lista e na lixeira.
  const [sortDir, setSortDir] = useState<NameSortDir>("asc");
  const toggleSortDir = () =>
    setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const {
    busyAction,
    finish: finishMutation,
    isBusy: mutationBusy,
    start: beginMutation,
  } = useMutationLock();
  const [bulkFolderId, setBulkFolderId] = useState("");
  /** Página aberta no diálogo "Ver". */
  const [viewing, setViewing] = useState<PageDto | null>(null);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation>(null);
  const [folderDeleteDraft, setFolderDeleteDraft] = useState<{
    id: string;
    reassignToFolderId: string;
    needsReassign: boolean;
  } | null>(null);
  const router = useRouter();
  const listCopy = useListCopy();

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const params = new URLSearchParams();
      if (trashMode) params.set("trash", "1");
      if (search.trim()) params.set("search", search.trim());
      const query = params.size ? `?${params.toString()}` : "";
      const payload = await requestJson<{
        pages: PageDto[];
        folders: FolderDto[];
      }>(`/api/admin/pages${query}`);
      setPages(payload.pages);
      setFolders(payload.folders);
      // Pasta escolhida que deixou de existir (excluída) cai na Base; sem escolha, segue "todas".
      setSelectedFolderId((current) =>
        current === null ||
        payload.folders.some((folder) => folder.id === current)
          ? current
          : (payload.folders.find((folder) => folder.isBase)?.id ?? null),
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

  const selectedFolderPath = useMemo(() => {
    if (!selectedFolderId) return dictionary.allPages;
    return folderPath(selectedFolderId, folders) || dictionary.allPages;
  }, [dictionary.allPages, folders, selectedFolderId]);

  const selectFolder = (id: string | null) => {
    setSelectedFolderId(id);
    setBulkFolderId("");
  };

  /** Páginas da pasta escolhida (com subpastas), antes da aba: é sobre elas que as abas contam. */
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

  const visiblePageIds = useMemo(
    () => visiblePages.map((page) => page.id),
    [visiblePages],
  );
  const selection = useRowSelection({
    resetKey: `${selectedFolderId ?? "all"}:${search}:${tab}`,
    visibleIds: visiblePageIds,
  });

  /** Ações da linha que passam pelo gate de mutação (ligar tem fluxo próprio: `turnOnPage`). */
  const performPageAction = async (
    pageId: string,
    action: Exclude<PageAction, "publish" | "activate">,
  ) => {
    const key = `${action}:${pageId}`;
    if (!beginMutation(key)) return;
    setNotice(null);
    try {
      await callPageAction(pageId, action);
      if (
        action === "trash" ||
        action === "restore" ||
        action === "permanently-delete"
      ) {
        // A ação individual muda o dataset atual; não deixe o ID órfão na barra.
        selection.remove([pageId]);
      }
      await loadWorkspace();
      // `loadWorkspace` limpa o aviso ao começar; o resultado entra depois do recarregamento.
      if (action === "unpublish") {
        setNotice(dictionary.publishing.noticeTakenOffline);
      }
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
      setPendingConfirmation(null);
    }
  };

  /**
   * Põe a página no ar pelo menu ou pelo botão da linha: publica o rascunho salvo e, só quando o servidor recusa
   * por "sem alteração não publicada", volta ao ar a versão publicada (`turnOn`, T1). A
   * listagem não salva nem compara conteúdo: o servidor decide, então nunca vai ao ar uma
   * versão diferente do rascunho salvo. Falha (inclusive mídia não pronta, `VALIDATION_ERROR`)
   * mostra a mensagem do servidor na faixa de erro e o estado continua como estava.
   */
  const turnOnPage = async (pageId: string) => {
    if (!beginMutation(`turn-on:${pageId}`)) return;
    setError(null);
    setNotice(null);
    try {
      const result = await turnOn({
        publish: () => callPageAction(pageId, "publish"),
        activate: () => callPageAction(pageId, "activate"),
      });
      await loadWorkspace();
      if (result) setNotice(dictionary.publishing[turnOnNoticeKey(result)]);
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  const saveQuickEdit = async (
    pageId: string,
    input: PageQuickEditInput,
  ): Promise<void> => {
    if (!beginMutation(`quick-edit:${pageId}`)) {
      throw new Error(dictionary.working);
    }
    try {
      await requestJson<{ page: PageDto }>(`/api/admin/pages/${pageId}`, {
        method: "PUT",
        body: JSON.stringify(input),
      });
      // O servidor normaliza slug/pasta e devolve o DTO; a lista deve relê-lo.
      await loadWorkspace();
    } finally {
      finishMutation();
    }
  };

  const performPagesBulk = async (
    payload:
      | { action: "move-folder"; ids: string[]; folderId: string }
      | { action: "trash"; ids: string[] }
      | { action: "restore"; ids: string[] }
      | { action: "permanently-delete"; ids: string[]; confirmed: true },
  ) => {
    if (!beginMutation(`bulk:${payload.action}`)) return;
    setError(null);
    try {
      const result = await requestJson<BulkResult>("/api/admin/pages/bulk", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      // Falhas permanecem selecionadas para retry; somente sucessos saem.
      selection.remove(result.ok);
      await loadWorkspace();

      if (result.failed.length > 0) {
        setError(
          result.ok.length > 0
            ? formatBulkCopy(bulkDictionary.partial, {
                ok: result.ok.length,
                failed: result.failed.length,
              })
            : bulkDictionary.failed,
        );
      } else {
        setNotice(
          formatBulkCopy(bulkDictionary.success, { count: result.ok.length }),
        );
      }
    } catch (bulkError) {
      setError((bulkError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
      setPendingConfirmation(null);
    }
  };

  const moveSelectedPages = () => {
    if (!bulkFolderId || selection.selectedIds.length === 0) return;
    void performPagesBulk({
      action: "move-folder",
      ids: [...selection.selectedIds],
      folderId: bulkFolderId,
    });
  };

  const { createFolder, updateFolder, moveFolder, deleteFolder } =
    useFolderCrud({
      basePath: "/api/admin/pages/folders",
      beginMutation,
      finishMutation,
      onSuccess: loadWorkspace,
      setError,
      errorFallback: dictionary.error,
    });

  const confirmCopy = confirmationCopy(
    pendingConfirmation,
    dictionary,
    bulkDictionary,
    folderDictionary,
  );

  const formatDate = (value: string) =>
    formatPanelDate(value, formatSettings, locale);

  const rowSelection = (page: PageDto): RowSelection | undefined =>
    canBulk
      ? {
          checked: selection.selectedIds.includes(page.id),
          disabled:
            mutationBusy ||
            (selection.atLimit && !selection.selectedIds.includes(page.id)),
          label: `${bulkDictionary.selectItem}: ${page.title}`,
          name: "selected-pages",
          onToggle: () => selection.toggle(page.id),
        }
      : undefined;

  /** Itens do `⋯`, na ordem da tela; a lixeira é sempre o último. */
  const rowMenuItems = (page: PageDto): RowMenuItem[] => {
    const live = page.status === "PUBLISHED";
    return [
      {
        key: "view",
        label: dictionary.viewer.view,
        icon: Eye,
        onSelect: () => setViewing(page),
      },
      {
        key: "edit",
        label: dictionary.edit,
        icon: Pencil,
        onSelect: () => router.push(`/admin/pages/${page.id}`),
      },
      {
        key: "quick-edit",
        label: dictionary.quickEdit,
        icon: Zap,
        disabled: mutationBusy,
        opensPopover: true,
        onSelect: (anchor) => setQuickEdit({ id: page.id, anchor }),
      },
      {
        key: "duplicate",
        label: dictionary.duplicate,
        icon: Copy,
        disabled: mutationBusy,
        onSelect: () => void performPageAction(page.id, "duplicate"),
      },
      {
        key: "copy-url",
        label: dictionary.copyUrl,
        icon: LinkIcon,
        onSelect: () =>
          void navigator.clipboard.writeText(
            getListedPageAbsoluteUrl(
              publicOrigin,
              page.slug,
              page.id === homePageId,
            ),
          ),
      },
      ...publishMenuItems({
        copy: dictionary.publishing,
        publishChangesLabel: listCopy.publishChanges,
        disabled: mutationBusy,
        live,
        pending: Boolean(page.hasUnpublishedChanges),
        onTurnOn: () => void turnOnPage(page.id),
        onTurnOff: () =>
          setPendingConfirmation({ kind: "unpublish-page", id: page.id }),
      }),
      {
        key: "trash",
        label: dictionary.moveToTrash,
        icon: Trash2,
        destructive: true,
        disabled: mutationBusy,
        onSelect: () =>
          setPendingConfirmation({ kind: "trash-page", id: page.id }),
      },
    ];
  };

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
                  disabled: mutationBusy,
                  onClick: () =>
                    setPendingConfirmation({
                      kind: "permanent-page",
                      id: page.id,
                    }),
                }
              : undefined
          }
          restore={{
            label: dictionary.restore,
            disabled: mutationBusy,
            onClick: () => void performPageAction(page.id, "restore"),
          }}
          selection={rowSelection(page)}
          title={page.title}
        />
      );
    }
    const folder = folders.find((item) => item.id === page.folderId);
    return (
      <ContentRow
        actions={
          <>
            <Button
              aria-haspopup="dialog"
              aria-label={`${dictionary.viewer.view}: ${page.title}`}
              type="button"
              variant="outline"
              onClick={() => setViewing(page)}
            >
              <Eye aria-hidden className="size-4" />
              <span className="hidden sm:inline">{dictionary.viewer.view}</span>
            </Button>
            {page.hasUnpublishedChanges ? (
              <PublishButton
                disabled={mutationBusy}
                label={
                  page.status === "PUBLISHED"
                    ? listCopy.publishChanges
                    : dictionary.publishing.switchTurnOn
                }
                name={page.title}
                onClick={() => void turnOnPage(page.id)}
              />
            ) : null}
            <RowMenu items={rowMenuItems(page)} name={page.title} />
            {quickEdit?.id === page.id ? (
              <PageQuickEditPopover
                anchor={quickEdit.anchor}
                disabled={
                  mutationBusy && busyAction !== `quick-edit:${page.id}`
                }
                dictionary={dictionary}
                folders={folders}
                page={page}
                onClose={() => setQuickEdit(null)}
                onSave={(input) => saveQuickEdit(page.id, input)}
              />
            ) : null}
          </>
        }
        detail={path}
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
          <RowAuthor
            change={page.lastChange}
            fallback={{
              by: page.author?.name,
              at: page.updatedAt ?? page.createdAt,
            }}
            format={formatDate}
          />
        }
        middle={
          <span className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden
              className="bg-muted-foreground size-2 shrink-0 rounded-full"
              style={
                folder?.color ? { backgroundColor: folder.color } : undefined
              }
            />
            <span className="truncate">
              {folderPath(page.folderId, folders) || "—"}
            </span>
          </span>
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
            row={publishableRowState(page)}
          />
        }
        title={
          <Link className="hover:underline" href={`/admin/pages/${page.id}`}>
            {page.title}
          </Link>
        }
      />
    );
  };

  return (
    <section
      className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-4 py-4 md:gap-4 md:px-8 md:py-5 xl:px-10"
      data-testid="pages-workspace"
    >
      {/* Header: título + Search by + New page. */}
      <ListHeader
        className="border-border shrink-0 border-b pb-3"
        disabled={mutationBusy}
        searchAriaLabel={dictionary.searchBy}
        searchPlaceholder={dictionary.searchBy}
        searchValue={search}
        subtitle={dictionary.description}
        title={dictionary.title}
        onSearchChange={setSearch}
      >
        <Link
          className={cn(
            buttonVariants({ size: "default", variant: "go" }),
            "px-4",
          )}
          href={`/admin/pages/new${selectedFolderId ? `?folderId=${selectedFolderId}` : ""}`}
        >
          <Plus className="size-4" />
          {dictionary.newPage}
        </Link>
      </ListHeader>

      {error ? (
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive flex shrink-0 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
          role="alert"
        >
          <span>{error}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadWorkspace()}
          >
            {dictionary.retry}
          </Button>
        </div>
      ) : null}
      {notice ? (
        <div
          className="border-primary/30 bg-primary/10 text-primary flex shrink-0 items-center rounded-lg border px-3 py-2 text-sm"
          role="status"
        >
          {notice}
        </div>
      ) : null}

      <ListToolbar
        active={tab}
        counts={counts}
        disabled={mutationBusy}
        sortDir={sortDir}
        tabs={TABS}
        onChange={(next) => {
          setTab(next);
          setBulkFolderId("");
        }}
        onToggleSort={toggleSortDir}
      >
        {trashMode ? null : (
          <FolderFilter
            allLabel={dictionary.allFolders}
            busy={mutationBusy}
            currentPath={selectedFolderPath}
            title={dictionary.folders}
            createMode="sub-or-root"
            folders={folders}
            labels={folderDictionary}
            selectedFolderId={selectedFolderId}
            onCreate={createFolder}
            onDelete={(folder) => {
              const subtree = collectFolderSubtreeIds(folder.id, folders);
              const hasContent = pages.some(
                (page) => page.deletedAt == null && subtree.has(page.folderId),
              );
              const baseId = folders.find((item) => item.isBase)?.id ?? "";
              const defaultTarget =
                folders.find(
                  (item) => item.id !== folder.id && !subtree.has(item.id),
                )?.id ?? baseId;
              if (!hasContent && baseId) {
                setPendingConfirmation({
                  kind: "delete-folder",
                  id: folder.id,
                  reassignToFolderId: baseId,
                });
                return;
              }
              setFolderDeleteDraft({
                id: folder.id,
                reassignToFolderId: defaultTarget,
                needsReassign: true,
              });
            }}
            onMove={moveFolder}
            onSelect={selectFolder}
            onUpdate={updateFolder}
          />
        )}
      </ListToolbar>

      {!canBulk ? (
        <p className="text-muted-foreground text-xs" role="note">
          {bulkDictionary.noPermission}
        </p>
      ) : null}
      {canBulk ? (
        <BulkActionBar
          allSelected={selection.allSelected}
          busy={mutationBusy}
          clearLabel={bulkDictionary.clear}
          onClear={selection.clear}
          onToggleAll={() => selection.toggleAll(visiblePageIds)}
          selectedCount={selection.selectedIds.length}
          selectedLabel={bulkDictionary.selected}
          selectAllLabel={bulkDictionary.selectAll}
          selectionLimitLabel={bulkDictionary.selectionLimit}
          someSelected={selection.someSelected}
          visibleCount={visiblePageIds.length}
          actions={
            trashMode ? (
              <Button
                disabled={mutationBusy}
                onClick={() =>
                  void performPagesBulk({
                    action: "restore",
                    ids: [...selection.selectedIds],
                  })
                }
                size="sm"
                type="button"
                variant="outline"
              >
                {dictionary.restore}
              </Button>
            ) : (
              <>
                <label className="sr-only" htmlFor="pages-bulk-folder">
                  {bulkDictionary.moveFolder}
                </label>
                <div className="relative">
                  <select
                    className="border-input bg-background text-foreground h-8 max-w-44 appearance-none rounded-lg border py-1 pr-7 pl-2 text-xs"
                    disabled={mutationBusy}
                    id="pages-bulk-folder"
                    value={bulkFolderId}
                    onChange={(event) => setBulkFolderId(event.target.value)}
                  >
                    <option value="">{dictionary.selectFolder}</option>
                    {folders.map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        {folderPath(folder.id, folders) || folder.name}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
                <Button
                  disabled={!bulkFolderId || mutationBusy}
                  onClick={moveSelectedPages}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {bulkDictionary.moveFolder}
                </Button>
              </>
            )
          }
          destructiveActions={
            trashMode ? (
              <Button
                disabled={mutationBusy}
                onClick={() =>
                  setPendingConfirmation({
                    kind: "permanent-pages",
                    ids: [...selection.selectedIds],
                  })
                }
                size="sm"
                type="button"
                variant="destructive"
              >
                {dictionary.permanentlyDelete}
              </Button>
            ) : (
              <Button
                disabled={mutationBusy}
                onClick={() =>
                  setPendingConfirmation({
                    kind: "trash-pages",
                    ids: [...selection.selectedIds],
                  })
                }
                size="sm"
                type="button"
                variant="destructive"
              >
                {bulkDictionary.moveToTrash}
              </Button>
            )
          }
        />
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

      <ConfirmDialog
        busy={mutationBusy}
        busyLabel={dictionary.working}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={confirmCopy.confirmLabel}
        destructive
        description={confirmCopy.description}
        open={Boolean(pendingConfirmation)}
        title={confirmCopy.title}
        onConfirm={() => {
          if (!pendingConfirmation) return;
          if (pendingConfirmation.kind === "unpublish-page") {
            void performPageAction(pendingConfirmation.id, "unpublish");
            return;
          }
          if (pendingConfirmation.kind === "delete-folder") {
            void deleteFolder(
              pendingConfirmation.id,
              pendingConfirmation.reassignToFolderId,
            )
              .then(() => {
                setSelectedFolderId(null);
                setPendingConfirmation(null);
              })
              .catch(() => {
                setPendingConfirmation(null);
              });
            return;
          }
          if (pendingConfirmation.kind === "trash-pages") {
            void performPagesBulk({
              action: "trash",
              ids: pendingConfirmation.ids,
            });
            return;
          }
          if (pendingConfirmation.kind === "permanent-pages") {
            void performPagesBulk({
              action: "permanently-delete",
              ids: pendingConfirmation.ids,
              confirmed: true,
            });
            return;
          }
          void performPageAction(
            pendingConfirmation.id,
            pendingConfirmation.kind === "permanent-page"
              ? "permanently-delete"
              : "trash",
          );
        }}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setPendingConfirmation(null);
        }}
      />

      <ConfirmDialog
        busy={mutationBusy}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={folderDictionary.delete}
        destructive
        description={folderDictionary.reassignHint}
        open={Boolean(folderDeleteDraft)}
        title={dictionary.confirmFolderDeleteTitle}
        onConfirm={() => {
          if (!folderDeleteDraft?.reassignToFolderId) return;
          void deleteFolder(
            folderDeleteDraft.id,
            folderDeleteDraft.reassignToFolderId,
          )
            .then(() => {
              setSelectedFolderId(null);
              setFolderDeleteDraft(null);
            })
            .catch(() => {
              setFolderDeleteDraft(null);
            });
        }}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setFolderDeleteDraft(null);
        }}
      >
        {folderDeleteDraft ? (
          <label className="block space-y-1 text-sm">
            <span>{folderDictionary.reassignTo}</span>
            <div className="relative">
              <select
                name="reassign-folder"
                className="border-input bg-background w-full appearance-none rounded-lg border py-2 pr-8 pl-3 text-sm"
                value={folderDeleteDraft.reassignToFolderId}
                onChange={(event) =>
                  setFolderDeleteDraft((current) =>
                    current
                      ? { ...current, reassignToFolderId: event.target.value }
                      : current,
                  )
                }
              >
                {folders
                  .filter((folder) => {
                    const subtree = collectFolderSubtreeIds(
                      folderDeleteDraft.id,
                      folders,
                    );
                    return !subtree.has(folder.id);
                  })
                  .map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
              </select>
              <SelectChevron />
            </div>
          </label>
        ) : null}
      </ConfirmDialog>
    </section>
  );
}
