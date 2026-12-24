"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Code2, Copy, Eye, Pencil, Plus, Trash2 } from "lucide-react";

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
import { useListActions } from "@/components/Shared/useListActions";
import { ListBulkBar, useListTrash } from "@/components/Shared/useListTrash";
import { useRowSelection } from "@/components/Shared/useRowSelection";
import { Button, buttonVariants } from "@/components/ui/button";
import type {
  CustomCodeCopy,
  SnippetDto,
} from "@/lib/Modules/CustomCode/Components/CustomCodeTypes";
import { whereItRuns } from "@/lib/Modules/CustomCode/Components/whereItRuns";
import { useEditorCopy } from "@/lib/Modules/Revisions/Components/EditorHeader";
import {
  turnOn,
  turnOnNoticeKey,
} from "@/lib/Modules/Revisions/Components/revisionEditorState";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { requestJson, type ApiError } from "@/lib/requestJson";
import { compareByName, type NameSortDir } from "@/lib/utils/nameSort";

/** Formata timestamps da API sem quebrar a lista diante de valor inválido. */
function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

const API = "/api/admin/custom-code";

/** Filtros da lista, na ordem do menu. "No site todo" e "Só em algumas páginas" agrupam os scripts. */
const TABS = [
  "all",
  "live",
  "drafts",
  "pending",
  "agent",
  "everywhere",
  "some",
  "trash",
] as const;

const rowState = (item: SnippetDto) => ({
  ...publishableRowState(item),
  everywhere: item.scopeType === "ALL_PAGES",
});

/** Onde o script da linha roda. */
const rowWhere = (item: SnippetDto, copy: CustomCodeCopy) =>
  whereItRuns(
    { scopeType: item.scopeType, pageCount: item.scopedPages?.length ?? 0 },
    copy,
  );

/** Chamada crua à ação de ciclo de vida do script; lança o `ApiError` do servidor. */
const callLifecycleAction = (
  id: string,
  action: "publish" | "activate" | "unpublish",
) => requestJson(`${API}/${id}/${action}`, { method: "POST" });

/** Lista e lixeira de scripts; concentra fetch e ações sem conhecer a rota do editor. */
export function CustomCodeList({
  bulkDictionary,
  canBulk,
  dictionary,
}: {
  bulkDictionary: PanelDictionary["bulk"];
  canBulk: boolean;
  dictionary: CustomCodeCopy;
}) {
  const router = useRouter();
  const [items, setItems] = useState<SnippetDto[]>([]);
  const [search, setSearch] = useState("");
  // Sort de apresentação só na UI — API continua createdAt desc.
  const [sortDir, setSortDir] = useState<NameSortDir>("asc");
  const [tab, setTab] = useState<ListTab>("all");
  const trashMode = tab === "trash";
  const listCopy = useListCopy();
  const editorCopy = useEditorCopy();
  const [renaming, setRenaming] = useState<SnippetDto | null>(null);
  // Tirar do ar pede confirmação (F4): o script deixa de ser injetado no site.
  const [unpublishId, setUnpublishId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toast = useDismissibleNotice(4000);

  const sortedItems = useMemo(
    () =>
      items
        .filter((item) => matchesTab(rowState(item), tab))
        .sort((a, b) => compareByName(a.name, b.name, sortDir)),
    [items, sortDir, tab],
  );
  const counts = countTabs(items.map(rowState), TABS, tab);
  const visibleIds = useMemo(
    () => sortedItems.map((item) => item.id),
    [sortedItems],
  );
  const selection = useRowSelection({
    resetKey: `${search}:${tab}`,
    visibleIds,
  });

  /** Recarrega a lista ou lixeira aplicando a busca atual na API. */
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // ponytail: uma página de 100 (teto da API); paginar quando um site passar de 100 scripts.
      const params = new URLSearchParams({ pageSize: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (trashMode) params.set("trash", "1");
      const result = await requestJson<{ items: SnippetDto[] }>(
        `${API}?${params.toString()}`,
      );
      setItems(result.items);
    } catch (loadError) {
      setError((loadError as ApiError).message || dictionary.error);
    } finally {
      setLoading(false);
    }
  }, [dictionary.error, search, trashMode]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(timer);
  }, [load]);

  const actions = useListActions({
    bulkCopy: bulkDictionary,
    bulkPath: `${API}/bulk`,
    clearNotice: toast.clear,
    deselect: selection.remove,
    errorFallback: dictionary.error,
    reload: load,
    setError,
    showNotice: toast.show,
  });
  const { busyAction, isBusy } = actions;
  const trash = useListTrash({
    actions,
    basePath: API,
    copy: dictionary,
    // No ar, o script para de rodar no site e a restauração o devolve como rascunho.
    needsConfirmation: (id) =>
      items.find((item) => item.id === id)?.status === "PUBLISHED",
  });

  /** Cria ou copia um script e abre o editor dele, sem recarregar a lista que ficou para trás. */
  const openNew = async (key: string, path: string, body?: object) => {
    if (!actions.beginMutation(key)) return;
    setError(null);
    try {
      const { snippet } = await requestJson<{ snippet: SnippetDto }>(path, {
        method: "POST",
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      router.push(`/admin/custom-code/${snippet.id}`);
    } catch (createError) {
      setError((createError as ApiError).message || dictionary.error);
    } finally {
      actions.finishMutation();
    }
  };

  /**
   * Põe o script no ar: publica o rascunho salvo e, só quando o servidor recusa por "sem alteração não
   * publicada", volta ao ar a versão publicada (`turnOn`). O servidor decide, então nunca vai ao ar
   * uma versão diferente do rascunho salvo.
   */
  const turnOnSnippet = (id: string) =>
    actions.run(
      `turn-on:${id}`,
      () =>
        turnOn({
          publish: () => callLifecycleAction(id, "publish"),
          activate: () => callLifecycleAction(id, "activate"),
        }),
      {
        notice: (result) =>
          result
            ? { message: dictionary.publishing[turnOnNoticeKey(result)] }
            : null,
      },
    );

  const rowSelection = (item: SnippetDto): RowSelection | undefined =>
    canBulk
      ? {
          checked: selection.selectedIds.includes(item.id),
          disabled:
            isBusy ||
            (selection.atLimit && !selection.selectedIds.includes(item.id)),
          label: `${bulkDictionary.selectItem}: ${item.name}`,
          name: "selected-scripts",
          onToggle: () => selection.toggle(item.id),
        }
      : undefined;

  /** Itens do `⋯`, na ordem da tela; a lixeira é sempre o último. */
  const rowMenuItems = (item: SnippetDto): RowMenuItem[] => [
    ...publishMenuItems({
      copy: dictionary.publishing,
      publishChangesLabel: listCopy.publishChanges,
      disabled: isBusy,
      live: item.status === "PUBLISHED",
      pending: Boolean(item.hasUnpublishedChanges),
      onTurnOn: () => void turnOnSnippet(item.id),
      onTurnOff: () => setUnpublishId(item.id),
    }),
    {
      key: "rename",
      label: listCopy.rename.titleName,
      icon: Pencil,
      disabled: isBusy,
      onSelect: () => setRenaming(item),
    },
    {
      key: "duplicate",
      label: dictionary.duplicate,
      icon: Copy,
      disabled: isBusy,
      onSelect: () =>
        void openNew(`duplicate:${item.id}`, `${API}/${item.id}/duplicate`),
    },
    {
      key: "trash",
      label: dictionary.moveToTrash,
      icon: Trash2,
      destructive: true,
      disabled: isBusy,
      onSelect: () => trash.requestTrash([item.id]),
    },
  ];

  const renderRow = (item: SnippetDto) => {
    if (trashMode) {
      return (
        <TrashRow
          deleted={{
            by: item.deletedBy?.name ?? "—",
            at: formatDate(item.deletedAt ?? ""),
          }}
          detail={rowWhere(item, dictionary)}
          key={item.id}
          remove={
            canBulk
              ? {
                  label: dictionary.permanentlyDelete,
                  disabled: isBusy,
                  onClick: () => trash.requestRemoval([item.id]),
                }
              : undefined
          }
          restore={{
            label: dictionary.restore,
            disabled: isBusy,
            onClick: () => trash.restore([item.id]),
          }}
          selection={rowSelection(item)}
          title={item.name}
        />
      );
    }
    const state = rowState(item);
    return (
      <ContentRow
        actions={
          <>
            {item.hasUnpublishedChanges ? (
              <PublishButton
                disabled={isBusy}
                label={
                  state.live
                    ? listCopy.publishChanges
                    : dictionary.publishing.switchTurnOn
                }
                name={item.name}
                onClick={() => void turnOnSnippet(item.id)}
              />
            ) : null}
            <Link
              aria-label={`${editorCopy.testOnPage}: ${item.name}`}
              className={buttonVariants({ size: "icon", variant: "ghost" })}
              data-tip={editorCopy.testOnPage}
              href={`/admin/custom-code/${item.id}?view=page`}
            >
              <Eye aria-hidden />
            </Link>
            <RowMenu items={rowMenuItems(item)} name={item.name} />
          </>
        }
        detail={rowWhere(item, dictionary)}
        key={item.id}
        media={<RowMedia icon={Code2} />}
        meta={
          <RowWhen
            change={item.lastChange}
            fallback={{ at: item.updatedAt ?? item.createdAt }}
            format={formatDate}
          />
        }
        selection={rowSelection(item)}
        state={
          <StatePill
            busyLabel={
              busyAction === `turn-on:${item.id}`
                ? dictionary.publishing.buttonPublishing
                : busyAction === `unpublish:${item.id}`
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
              href={`/admin/custom-code/${item.id}`}
            >
              {item.name}
            </Link>
            {state.agent ? <AgentMark /> : null}
          </>
        }
      />
    );
  };

  return (
    <section className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-4 py-4 md:gap-4 md:px-8 md:py-5 xl:px-10">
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
        <Button
          className="px-4"
          disabled={isBusy}
          type="button"
          variant="go"
          onClick={() =>
            void openNew("create", API, {
              name: dictionary.newSnippet,
              location: "HEADER",
              content: dictionary.newScriptTemplate,
              scopeType: "ALL_PAGES",
              pageIds: [],
            })
          }
        >
          <Plus aria-hidden className="size-4" />
          {dictionary.newSnippet}
        </Button>
      </ListBar>

      <ListErrorBanner
        error={error}
        retryLabel={dictionary.retry}
        onRetry={() => void load()}
      />
      {canBulk ? (
        <ListBulkBar
          bulkCopy={bulkDictionary}
          busy={isBusy}
          copy={dictionary}
          selection={selection}
          trash={trash}
          trashMode={trashMode}
          visibleIds={visibleIds}
        />
      ) : null}
      {loading ? (
        <div
          className="text-muted-foreground py-12 text-center text-sm"
          role="status"
        >
          {dictionary.loading}
        </div>
      ) : sortedItems.length === 0 ? (
        <ListEmptyState>
          {items.length ? listCopy.emptyFilter : dictionary.empty}
        </ListEmptyState>
      ) : (
        <ContentRows>{sortedItems.map(renderRow)}</ContentRows>
      )}

      {renaming ? (
        <RenameDialog
          copy={{
            cancel: dictionary.cancel,
            close: dictionary.close,
            save: dictionary.save,
            working: dictionary.working,
          }}
          errorFallback={dictionary.error}
          item={{ name: renaming.name }}
          key={renaming.id}
          onClose={() => setRenaming(null)}
          onSave={async ({ name }) => {
            await requestJson(`${API}/${renaming.id}`, {
              method: "PUT",
              body: JSON.stringify({ name }),
            });
            await load();
          }}
        />
      ) : null}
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
              () => callLifecycleAction(unpublishId, "unpublish"),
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
