"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Code2, Copy, Pencil, Plus, Trash2, Zap } from "lucide-react";

import { BulkActionBar } from "@/components/Shared/BulkActionBar";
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
import {
  countTabs,
  matchesTab,
  publishableRowState,
  type ListTab,
} from "@/components/Shared/listTabs";
import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { ListHeader } from "@/components/Shared/ListHeader";
import { ListEmptyState } from "@/components/Shared/ResponsiveList";
import { useMutationLock } from "@/components/Shared/mutationLock";
import { useRowSelection } from "@/components/Shared/useRowSelection";
import { Button } from "@/components/ui/button";
import {
  CustomCodeQuickEditPopover,
  type CustomCodeQuickEditInput,
} from "@/lib/Modules/CustomCode/Components/CustomCodeQuickEditPopover";
import type {
  CustomCodeCopy,
  SnippetDto,
} from "@/lib/Modules/CustomCode/Components/CustomCodeTypes";
import type { BulkResult } from "@/lib/Modules/Shared/Bulk";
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

/** Traduz o ponto de injeção usando a copy já fornecida pelo workspace. */
function locationLabel(
  location: SnippetDto["location"],
  copy: CustomCodeCopy,
): string {
  return location === "HEADER"
    ? copy.header
    : location === "BODY_START"
      ? copy.bodyStart
      : copy.bodyEnd;
}

/** Substitui contagens nas mensagens comuns sem misturar i18n com o chrome. */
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
  /** Edição rápida aberta pelo menu da linha, presa ao botão `⋯` que a abriu. */
  const [quickEdit, setQuickEdit] = useState<{
    id: string;
    anchor: HTMLElement | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const {
    busyAction: busyId,
    finish: finishMutation,
    isBusy: mutationBusy,
    start: beginMutation,
  } = useMutationLock();
  const [confirmTrashId, setConfirmTrashId] = useState<string | null>(null);
  // Tirar do ar pede confirmação (F4): o script deixa de ser injetado no site.
  const [confirmUnpublishId, setConfirmUnpublishId] = useState<string | null>(
    null,
  );
  const [confirmTrashIds, setConfirmTrashIds] = useState<string[] | null>(null);
  const [confirmPermanentId, setConfirmPermanentId] = useState<string | null>(
    null,
  );
  const [confirmPermanentIds, setConfirmPermanentIds] = useState<
    string[] | null
  >(null);

  const sortedItems = useMemo(
    () =>
      items
        .filter((item) => matchesTab(publishableRowState(item), tab))
        .sort((a, b) => compareByName(a.name, b.name, sortDir)),
    [items, sortDir, tab],
  );
  const counts = countTabs(items.map(publishableRowState), TABS, tab);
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
    setNotice(null);
    try {
      // ponytail: uma página de 100 (teto da API); paginar quando um site passar de 100 scripts.
      const params = new URLSearchParams({ pageSize: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (trashMode) params.set("trash", "1");
      const result = await requestJson<{ items: SnippetDto[] }>(
        `/api/admin/custom-code?${params.toString()}`,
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

  /** Cria o rascunho mínimo e encaminha imediatamente para o editor. */
  const createSnippet = async () => {
    if (!beginMutation("create")) return;
    setError(null);
    try {
      const result = await requestJson<{ snippet: SnippetDto }>(
        "/api/admin/custom-code",
        {
          method: "POST",
          body: JSON.stringify({
            name: dictionary.newSnippet,
            location: "HEADER",
            content: dictionary.newScriptTemplate,
            scopeType: "ALL_PAGES",
            pageIds: [],
          }),
        },
      );
      router.push(`/admin/custom-code/${result.snippet.id}`);
    } catch (createError) {
      setError((createError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  /** Chamada crua à ação de ciclo de vida do script; lança o `ApiError` do servidor. */
  const callLifecycleAction = (
    id: string,
    action: "publish" | "activate" | "unpublish",
  ) =>
    requestJson(`/api/admin/custom-code/${id}/${action}`, {
      method: "POST",
    });

  /**
   * Põe o script no ar pelo menu ou pelo botão da linha: publica o rascunho salvo e, só quando o servidor
   * recusa por "sem alteração não publicada", volta ao ar a versão publicada (`turnOn`,
   * T1). A listagem não salva nem compara conteúdo: o servidor decide, então nunca vai ao
   * ar uma versão diferente do rascunho salvo. Falha mostra a mensagem do servidor na faixa
   * de erro e o estado continua como estava.
   */
  const turnOnSnippet = async (id: string) => {
    if (!beginMutation(`turn-on:${id}`)) return;
    setError(null);
    try {
      const result = await turnOn({
        publish: () => callLifecycleAction(id, "publish"),
        activate: () => callLifecycleAction(id, "activate"),
      });
      await load();
      // `load` limpa o aviso ao começar; o resultado entra depois do recarregamento.
      if (result) setNotice(dictionary.publishing[turnOnNoticeKey(result)]);
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  /** Tira o script confirmado do ar; rascunho e versões ficam. */
  const unpublishSnippet = async (id: string) => {
    if (!beginMutation(`unpublish:${id}`)) return;
    setError(null);
    try {
      await callLifecycleAction(id, "unpublish");
      await load();
      setNotice(dictionary.publishing.noticeTakenOffline);
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
      setConfirmUnpublishId(null);
    }
  };

  /** Duplica um script como rascunho e abre a nova cópia. */
  const duplicateSnippet = async (id: string) => {
    if (!beginMutation(id)) return;
    setError(null);
    try {
      const result = await requestJson<{ snippet: SnippetDto }>(
        `/api/admin/custom-code/${id}/duplicate`,
        { method: "POST" },
      );
      router.push(`/admin/custom-code/${result.snippet.id}`);
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  /** Move o script confirmado para a lixeira reversível. */
  const trashSnippet = async (id: string) => {
    if (!beginMutation(id)) return;
    setError(null);
    try {
      await requestJson(`/api/admin/custom-code/${id}`, { method: "DELETE" });
      setConfirmTrashId(null);
      // A ação individual muda o dataset atual; não deixe o ID órfão na barra.
      selection.remove([id]);
      await load();
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  /** Envia a lixeira em lote pelo endpoint canônico e preserva falhas para retry. */
  const trashSnippetsBulk = async (ids: string[]) => {
    if (!beginMutation("bulk:trash")) return;
    setError(null);
    try {
      const result = await requestJson<BulkResult>(
        "/api/admin/custom-code/bulk",
        {
          method: "POST",
          body: JSON.stringify({ action: "trash", ids }),
        },
      );
      selection.remove(result.ok);
      await load();
      if (result.failed.length) {
        setError(
          result.ok.length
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
      setConfirmTrashIds(null);
    }
  };

  /** Reusa o PUT de Script e recarrega o DTO normalizado pelo domínio. */
  const saveQuickEdit = async (
    id: string,
    input: CustomCodeQuickEditInput,
  ): Promise<void> => {
    if (!beginMutation(`quick-edit:${id}`)) {
      throw new Error(dictionary.working);
    }
    try {
      await requestJson<{ snippet: SnippetDto }>(
        `/api/admin/custom-code/${id}`,
        {
          method: "PUT",
          body: JSON.stringify(input),
        },
      );
      await load();
    } finally {
      finishMutation();
    }
  };

  /** Restaura um script da lixeira e mantém o usuário na listagem atual. */
  const restoreSnippet = async (id: string) => {
    if (!beginMutation(id)) return;
    setError(null);
    try {
      await requestJson(`/api/admin/custom-code/${id}/restore`, {
        method: "POST",
      });
      // A ação individual muda o dataset atual; não deixe o ID órfão na barra.
      selection.remove([id]);
      await load();
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  /** Exclui definitivamente apenas o script já confirmado na lixeira. */
  const permanentlyDeleteSnippet = async (id: string) => {
    if (!beginMutation(id)) return;
    setError(null);
    try {
      await requestJson(`/api/admin/custom-code/${id}/permanently-delete`, {
        method: "POST",
        body: JSON.stringify({ confirmed: true }),
      });
      setConfirmPermanentId(null);
      // A ação individual muda o dataset atual; não deixe o ID órfão na barra.
      selection.remove([id]);
      await load();
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  /** Exclui a seleção da lixeira pelo mesmo contrato da exclusão individual. */
  const permanentlyDeleteSnippetsBulk = async (ids: string[]) => {
    if (!beginMutation("bulk:permanently-delete")) return;
    setError(null);
    try {
      const result = await requestJson<BulkResult>(
        "/api/admin/custom-code/bulk",
        {
          method: "POST",
          body: JSON.stringify({
            action: "permanently-delete",
            ids,
            confirmed: true,
          }),
        },
      );
      selection.remove(result.ok);
      await load();
      if (result.failed.length) {
        setError(
          result.ok.length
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
      setConfirmPermanentIds(null);
    }
  };

  /** Restaura a seleção da lixeira em lote e mantém falhas disponíveis para retry. */
  const restoreSnippetsBulk = async (ids: string[]) => {
    if (!beginMutation("bulk:restore")) return;
    setError(null);
    try {
      const result = await requestJson<BulkResult>(
        "/api/admin/custom-code/bulk",
        {
          method: "POST",
          body: JSON.stringify({ action: "restore", ids }),
        },
      );
      selection.remove(result.ok);
      await load();
      if (result.failed.length) {
        setError(
          result.ok.length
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
    }
  };

  const rowSelection = (item: SnippetDto): RowSelection | undefined =>
    canBulk
      ? {
          checked: selection.selectedIds.includes(item.id),
          disabled:
            mutationBusy ||
            (selection.atLimit && !selection.selectedIds.includes(item.id)),
          label: `${bulkDictionary.selectItem}: ${item.name}`,
          name: "selected-scripts",
          onToggle: () => selection.toggle(item.id),
        }
      : undefined;

  /** Itens do `⋯`, na ordem da tela; a lixeira é sempre o último. */
  const rowMenuItems = (item: SnippetDto): RowMenuItem[] => [
    {
      key: "edit",
      label: dictionary.edit,
      icon: Pencil,
      onSelect: () => router.push(`/admin/custom-code/${item.id}`),
    },
    {
      key: "quick-edit",
      label: dictionary.quickEdit,
      icon: Zap,
      disabled: mutationBusy,
      opensPopover: true,
      onSelect: (anchor) => setQuickEdit({ id: item.id, anchor }),
    },
    {
      key: "duplicate",
      label: dictionary.duplicate,
      icon: Copy,
      disabled: mutationBusy,
      onSelect: () => void duplicateSnippet(item.id),
    },
    ...publishMenuItems({
      copy: dictionary.publishing,
      publishChangesLabel: listCopy.publishChanges,
      disabled: mutationBusy,
      live: item.status === "PUBLISHED",
      pending: Boolean(item.hasUnpublishedChanges),
      onTurnOn: () => void turnOnSnippet(item.id),
      onTurnOff: () => setConfirmUnpublishId(item.id),
    }),
    {
      key: "trash",
      label: dictionary.moveToTrash,
      icon: Trash2,
      destructive: true,
      disabled: mutationBusy,
      onSelect: () => setConfirmTrashId(item.id),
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
          detail={locationLabel(item.location, dictionary)}
          key={item.id}
          remove={
            canBulk
              ? {
                  label: dictionary.permanentlyDelete,
                  disabled: mutationBusy,
                  onClick: () => setConfirmPermanentId(item.id),
                }
              : undefined
          }
          restore={{
            label: dictionary.restore,
            disabled: mutationBusy,
            onClick: () => void restoreSnippet(item.id),
          }}
          selection={rowSelection(item)}
          title={item.name}
        />
      );
    }
    return (
      <ContentRow
        actions={
          <>
            {item.hasUnpublishedChanges ? (
              <PublishButton
                disabled={mutationBusy}
                label={
                  item.status === "PUBLISHED"
                    ? listCopy.publishChanges
                    : dictionary.publishing.switchTurnOn
                }
                name={item.name}
                onClick={() => void turnOnSnippet(item.id)}
              />
            ) : null}
            <RowMenu items={rowMenuItems(item)} name={item.name} />
            {quickEdit?.id === item.id ? (
              <CustomCodeQuickEditPopover
                anchor={quickEdit.anchor}
                disabled={mutationBusy && busyId !== `quick-edit:${item.id}`}
                dictionary={dictionary}
                page={item}
                onClose={() => setQuickEdit(null)}
                onSave={(input) => saveQuickEdit(item.id, input)}
              />
            ) : null}
          </>
        }
        detail={
          <>
            {locationLabel(item.location, dictionary)}
            {item.priority === null
              ? null
              : `, ${dictionary.priority.toLowerCase()} ${item.priority}`}
          </>
        }
        key={item.id}
        media={<RowMedia icon={Code2} />}
        meta={
          <RowAuthor
            change={item.lastChange}
            fallback={{ at: item.updatedAt ?? item.createdAt }}
            format={formatDate}
          />
        }
        middle={
          <span className="line-clamp-2">
            {item.scopeType === "ALL_PAGES"
              ? dictionary.allPages
              : dictionary.specificPages}
          </span>
        }
        selection={rowSelection(item)}
        state={
          <StatePill
            busyLabel={
              busyId === `turn-on:${item.id}`
                ? dictionary.publishing.buttonPublishing
                : busyId === `unpublish:${item.id}`
                  ? dictionary.working
                  : undefined
            }
            row={publishableRowState(item)}
          />
        }
        title={
          <Link
            className="hover:underline"
            href={`/admin/custom-code/${item.id}`}
          >
            {item.name}
          </Link>
        }
      />
    );
  };

  return (
    <section className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-4 py-4 md:gap-4 md:px-8 md:py-5 xl:px-10">
      <ListHeader
        className="border-border shrink-0 border-b pb-3"
        disabled={mutationBusy}
        searchAriaLabel={dictionary.searchSnippets}
        searchPlaceholder={dictionary.searchBy}
        searchValue={search}
        subtitle={dictionary.description}
        title={dictionary.title}
        onSearchChange={setSearch}
      >
        <Button
          className="px-4"
          disabled={mutationBusy}
          type="button"
          variant="go"
          onClick={() => void createSnippet()}
        >
          <Plus className="size-4" />
          {dictionary.newSnippet}
        </Button>
      </ListHeader>

      {error ? (
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive flex shrink-0 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
          role="alert"
        >
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            {dictionary.retry}
          </Button>
        </div>
      ) : null}
      {notice ? (
        <div
          className="border-border bg-primary/10 text-foreground shrink-0 rounded-lg border px-3 py-2 text-sm"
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
        onChange={setTab}
        onToggleSort={() =>
          setSortDir((dir) => (dir === "asc" ? "desc" : "asc"))
        }
      />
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
          onToggleAll={() => selection.toggleAll(visibleIds)}
          selectedCount={selection.selectedIds.length}
          selectedLabel={bulkDictionary.selected}
          selectAllLabel={bulkDictionary.selectAll}
          selectionLimitLabel={bulkDictionary.selectionLimit}
          someSelected={selection.someSelected}
          visibleCount={visibleIds.length}
          actions={
            trashMode ? (
              <Button
                disabled={mutationBusy}
                onClick={() =>
                  void restoreSnippetsBulk([...selection.selectedIds])
                }
                size="sm"
                type="button"
                variant="outline"
              >
                {dictionary.restore}
              </Button>
            ) : undefined
          }
          destructiveActions={
            trashMode ? (
              <Button
                disabled={mutationBusy}
                onClick={() =>
                  setConfirmPermanentIds([...selection.selectedIds])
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
                onClick={() => setConfirmTrashIds([...selection.selectedIds])}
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
      ) : sortedItems.length === 0 ? (
        <ListEmptyState>
          {items.length ? listCopy.emptyFilter : dictionary.empty}
        </ListEmptyState>
      ) : (
        <ContentRows>{sortedItems.map(renderRow)}</ContentRows>
      )}

      <ConfirmDialog
        busy={mutationBusy}
        busyLabel={dictionary.working}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.publishing.unpublishConfirm}
        destructive
        description={dictionary.publishing.unpublishDescription}
        open={confirmUnpublishId != null}
        title={dictionary.publishing.unpublishTitle}
        onConfirm={() => {
          if (confirmUnpublishId) void unpublishSnippet(confirmUnpublishId);
        }}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setConfirmUnpublishId(null);
        }}
      />
      <ConfirmDialog
        busy={mutationBusy}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.moveToTrash}
        destructive
        description={dictionary.confirmTrashDescription}
        open={confirmTrashId != null}
        title={dictionary.confirmTrashTitle}
        onConfirm={() => {
          if (confirmTrashId) void trashSnippet(confirmTrashId);
        }}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setConfirmTrashId(null);
        }}
      />
      <ConfirmDialog
        busy={mutationBusy}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={bulkDictionary.moveToTrash}
        destructive
        description={
          confirmTrashIds
            ? formatBulkCopy(dictionary.confirmBulkTrashDescription, {
                count: confirmTrashIds.length,
              })
            : dictionary.confirmBulkTrashDescription
        }
        open={confirmTrashIds != null}
        title={dictionary.confirmBulkTrashTitle}
        onConfirm={() => {
          if (confirmTrashIds) void trashSnippetsBulk(confirmTrashIds);
        }}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setConfirmTrashIds(null);
        }}
      />
      <ConfirmDialog
        busy={mutationBusy}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.permanentlyDelete}
        destructive
        description={dictionary.confirmPermanentDescription}
        open={confirmPermanentId != null}
        title={dictionary.confirmPermanentTitle}
        onConfirm={() => {
          if (confirmPermanentId)
            void permanentlyDeleteSnippet(confirmPermanentId);
        }}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setConfirmPermanentId(null);
        }}
      />
      <ConfirmDialog
        busy={mutationBusy}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.permanentlyDelete}
        destructive
        description={dictionary.confirmBulkPermanentDescription}
        open={confirmPermanentIds != null}
        title={dictionary.confirmBulkPermanentTitle}
        onConfirm={() => {
          if (confirmPermanentIds)
            void permanentlyDeleteSnippetsBulk(confirmPermanentIds);
        }}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setConfirmPermanentIds(null);
        }}
      />
    </section>
  );
}
