"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  GitBranch,
  Link as LinkIcon,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";

import { BulkActionBar } from "@/components/Shared/BulkActionBar";
import {
  ContentRow,
  ContentRows,
  ListToolbar,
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
  type ListTab,
} from "@/components/Shared/listTabs";
import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { ListHeader } from "@/components/Shared/ListHeader";
import { ListEmptyState } from "@/components/Shared/ResponsiveList";
import { useMutationLock } from "@/components/Shared/mutationLock";
import { useRowSelection } from "@/components/Shared/useRowSelection";
import { Button } from "@/components/ui/button";
import { campaignPublicPath } from "@/lib/Modules/SplitTests/constants";
import {
  SplitTestQuickEditPopover,
  type SplitTestQuickEditInput,
} from "@/lib/Modules/SplitTests/Components/SplitTestQuickEditPopover";
import type {
  CampaignDetail,
  CampaignListItem,
  SplitTestsCopy,
} from "@/lib/Modules/SplitTests/Components/SplitTestsTypes";
import type { BulkResult } from "@/lib/Modules/Shared/Bulk";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { requestJson, type ApiError } from "@/lib/requestJson";
import { compareByName, type NameSortDir } from "@/lib/utils/nameSort";

/** Formata datas vindas da API e evita exibir uma data inválida na listagem. */
function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

/** Substitui contagens nas mensagens comuns sem expor detalhes do backend. */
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
const TABS = ["all", "active", "paused", "trash"] as const;

const rowState = (item: CampaignListItem) => ({
  live: item.status === "ACTIVE",
});

/** Divisão de tráfego medida: barra e texto. O teste mede acessos, não conversões. */
function TrafficSplit({ hits }: { hits: readonly number[] }) {
  const copy = useListCopy();
  const total = hits.reduce((sum, count) => sum + count, 0);
  if (total === 0) return <span>{copy.noHits}</span>;
  const shares = hits.map((count) => Math.round((count / total) * 100));
  return (
    <span className="grid min-w-0 gap-1.5">
      <span
        aria-hidden
        className="bg-muted flex h-1.5 w-full max-w-40 gap-0.5 overflow-hidden rounded-full"
      >
        {hits.map((count, index) => (
          <span
            className="bg-brand"
            key={index}
            style={{ flexGrow: count, opacity: Math.max(0.3, 1 - index * 0.3) }}
          />
        ))}
      </span>
      <span className="text-xs">
        {copy.traffic
          .replace("{shares}", shares.map((share) => `${share}%`).join(" / "))
          .replace("{count}", total.toLocaleString())}
      </span>
    </span>
  );
}

/** Mantém busca, ordenação e lixeira da listagem de Split Tests no mesmo fluxo. */
export function SplitTestsList({
  bulkDictionary,
  canBulk,
  dictionary,
  publicOrigin,
}: {
  bulkDictionary: PanelDictionary["bulk"];
  canBulk: boolean;
  dictionary: SplitTestsCopy;
  publicOrigin: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<CampaignListItem[]>([]);
  const [search, setSearch] = useState("");
  // Sort de apresentação só na UI — destinos do editor não usam isso.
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
  const [trashId, setTrashId] = useState<string | null>(null);
  const [bulkTrashIds, setBulkTrashIds] = useState<string[] | null>(null);
  const [permanentId, setPermanentId] = useState<string | null>(null);
  const [bulkPermanentIds, setBulkPermanentIds] = useState<string[] | null>(
    null,
  );
  const {
    busyAction: busyId,
    finish: finishMutation,
    isBusy: mutationBusy,
    start: beginMutation,
  } = useMutationLock();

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

  /** Recarrega campanhas ou lixeira com a busca atual. */
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      // ponytail: uma página de 100 (teto da API); paginar quando um site passar de 100 testes.
      const params = new URLSearchParams({ pageSize: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (trashMode) params.set("trash", "1");
      const result = await requestJson<{ items: CampaignListItem[] }>(
        `/api/admin/split-tests?${params.toString()}`,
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

  /** Cria uma campanha pausada com destino inicial e abre o editor. */
  const createCampaign = async () => {
    if (!beginMutation("create")) return;
    setError(null);
    try {
      const stamp = Date.now();
      const result = await requestJson<{ campaign: CampaignDetail }>(
        "/api/admin/split-tests",
        {
          method: "POST",
          body: JSON.stringify({
            name: `${dictionary.newCampaign} ${stamp}`,
            // Draft (PAUSED): /s/slug fica 404 até publicar. Destino seed com name+url.
            destinations: [
              {
                url: "https://example.com",
                label: dictionary.defaultDestinationName,
              },
            ],
          }),
        },
      );
      router.push(`/admin/split-tests/${result.campaign.id}?created=1`);
    } catch (createError) {
      setError((createError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  /** Alterna ACTIVE/PAUSED e atualiza a linha com o estado persistido. */
  const toggleStatus = async (item: CampaignListItem) => {
    if (!beginMutation(item.id)) return;
    setError(null);
    try {
      await requestJson(`/api/admin/split-tests/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: item.status === "ACTIVE" ? "PAUSED" : "ACTIVE",
        }),
      });
      await load();
    } catch (toggleError) {
      setError((toggleError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  /** Envia campanhas em ordem ao endpoint canônico e mantém falhas selecionadas. */
  const trashCampaignsBulk = async (ids: string[]) => {
    if (!beginMutation("bulk:trash")) return;
    setError(null);
    try {
      const result = await requestJson<BulkResult>(
        "/api/admin/split-tests/bulk",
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
      setBulkTrashIds(null);
    }
  };

  /** Restaura a seleção da lixeira pelo endpoint bulk canônico. */
  const restoreCampaignsBulk = async (ids: string[]) => {
    if (!beginMutation("bulk:restore")) return;
    setError(null);
    try {
      const result = await requestJson<BulkResult>(
        "/api/admin/split-tests/bulk",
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

  /** Exclui definitivamente uma seleção já confirmada na lixeira. */
  const permanentlyDeleteCampaignsBulk = async (ids: string[]) => {
    if (!beginMutation("bulk:permanently-delete")) return;
    setError(null);
    try {
      const result = await requestJson<BulkResult>(
        "/api/admin/split-tests/bulk",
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
      setBulkPermanentIds(null);
    }
  };

  /** Reusa o PATCH de campanha para a edição rápida sem aceitar status/destinos. */
  const saveQuickEdit = async (
    id: string,
    input: SplitTestQuickEditInput,
  ): Promise<void> => {
    if (!beginMutation(`quick-edit:${id}`)) {
      throw new Error(dictionary.working);
    }
    try {
      await requestJson(`/api/admin/split-tests/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      });
      await load();
    } finally {
      finishMutation();
    }
  };

  /** Copia a URL pública canônica construída com a origem fornecida pela página. */
  const copyPublicUrl = async (slug: string) => {
    const url = `${publicOrigin.replace(/\/$/, "")}${campaignPublicPath(slug)}`;
    await navigator.clipboard.writeText(url);
  };

  /** Restaura uma campanha da lixeira. */
  const restoreCampaign = async (id: string) => {
    if (!beginMutation(id)) return;
    try {
      await requestJson(`/api/admin/split-tests/${id}/restore`, {
        method: "POST",
      });
      // A ação individual muda o dataset atual; não deixe o ID órfão na barra.
      selection.remove([id]);
      await load();
    } catch (restoreError) {
      setError((restoreError as ApiError).message || dictionary.error);
    } finally {
      finishMutation();
    }
  };

  const rowSelection = (item: CampaignListItem): RowSelection | undefined =>
    canBulk
      ? {
          checked: selection.selectedIds.includes(item.id),
          disabled:
            mutationBusy ||
            (selection.atLimit && !selection.selectedIds.includes(item.id)),
          label: `${bulkDictionary.selectItem}: ${item.name}`,
          name: "selected-split-tests",
          onToggle: () => selection.toggle(item.id),
        }
      : undefined;

  /** Itens do `⋯`, na ordem da tela; a lixeira é sempre o último. */
  const rowMenuItems = (item: CampaignListItem): RowMenuItem[] => [
    {
      key: "edit",
      label: dictionary.edit,
      icon: Pencil,
      onSelect: () => router.push(`/admin/split-tests/${item.id}`),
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
      key: "copy-url",
      label: dictionary.copyUrl,
      icon: LinkIcon,
      onSelect: () => void copyPublicUrl(item.slug),
    },
    {
      key: "status",
      label:
        item.status === "ACTIVE" ? dictionary.unpublish : dictionary.publish,
      icon: item.status === "ACTIVE" ? Pause : Play,
      disabled: mutationBusy,
      onSelect: () => void toggleStatus(item),
    },
    {
      key: "trash",
      label: dictionary.moveToTrash,
      icon: Trash2,
      destructive: true,
      disabled: mutationBusy,
      onSelect: () => setTrashId(item.id),
    },
  ];

  const renderRow = (item: CampaignListItem) => {
    const publicPath = campaignPublicPath(item.slug);
    if (trashMode) {
      return (
        <TrashRow
          deleted={{
            by: item.deletedBy?.name ?? "—",
            at: formatDate(item.deletedAt ?? ""),
          }}
          detail={publicPath}
          key={item.id}
          remove={
            canBulk
              ? {
                  label: dictionary.permanentlyDelete,
                  disabled: mutationBusy,
                  onClick: () => setPermanentId(item.id),
                }
              : undefined
          }
          restore={{
            label: dictionary.restore,
            disabled: mutationBusy,
            onClick: () => void restoreCampaign(item.id),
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
            <Button
              aria-label={`${dictionary.copyUrl}: ${item.name}`}
              size="icon"
              title={dictionary.copyUrl}
              type="button"
              variant="ghost"
              onClick={() => void copyPublicUrl(item.slug)}
            >
              <LinkIcon aria-hidden className="size-4" />
            </Button>
            <RowMenu items={rowMenuItems(item)} name={item.name} />
            {quickEdit?.id === item.id ? (
              <SplitTestQuickEditPopover
                anchor={quickEdit.anchor}
                campaign={item}
                dictionary={dictionary}
                onClose={() => setQuickEdit(null)}
                onSave={(input) => saveQuickEdit(item.id, input)}
              />
            ) : null}
          </>
        }
        detail={publicPath}
        key={item.id}
        media={<RowMedia icon={GitBranch} />}
        meta={
          <RowAuthor
            fallback={{ by: item.author?.name, at: item.updatedAt }}
            format={formatDate}
          />
        }
        middle={<TrafficSplit hits={item.destinationHits ?? []} />}
        selection={rowSelection(item)}
        state={
          <StatePill
            busyLabel={busyId === item.id ? dictionary.working : undefined}
            kind="split"
            row={rowState(item)}
          />
        }
        title={
          <Link
            className="hover:underline"
            href={`/admin/split-tests/${item.id}`}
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
        searchAriaLabel={dictionary.search}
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
          onClick={() => void createCampaign()}
        >
          <Plus className="size-4" />
          {busyId === "create" ? dictionary.working : dictionary.newCampaign}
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
                  void restoreCampaignsBulk([...selection.selectedIds])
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
                onClick={() => setBulkPermanentIds([...selection.selectedIds])}
                size="sm"
                type="button"
                variant="destructive"
              >
                {dictionary.permanentlyDelete}
              </Button>
            ) : (
              <Button
                disabled={mutationBusy}
                onClick={() => setBulkTrashIds([...selection.selectedIds])}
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
        open={trashId !== null}
        title={dictionary.confirmTrashTitle}
        description={dictionary.confirmTrashDescription}
        confirmLabel={dictionary.moveToTrash}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        destructive
        busy={mutationBusy}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setTrashId(null);
        }}
        onConfirm={async () => {
          if (!trashId) return;
          if (!beginMutation(trashId)) return;
          try {
            await requestJson(`/api/admin/split-tests/${trashId}`, {
              method: "DELETE",
            });
            setTrashId(null);
            // A ação individual muda o dataset atual; não deixe o ID órfão na barra.
            selection.remove([trashId]);
            await load();
          } catch (deleteError) {
            setError((deleteError as ApiError).message || dictionary.error);
          } finally {
            finishMutation();
          }
        }}
      />
      <ConfirmDialog
        open={bulkTrashIds !== null}
        title={dictionary.confirmBulkTrashTitle}
        description={
          bulkTrashIds
            ? formatBulkCopy(dictionary.confirmBulkTrashDescription, {
                count: bulkTrashIds.length,
              })
            : dictionary.confirmBulkTrashDescription
        }
        confirmLabel={bulkDictionary.moveToTrash}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        destructive
        busy={mutationBusy}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setBulkTrashIds(null);
        }}
        onConfirm={() => {
          if (bulkTrashIds) void trashCampaignsBulk(bulkTrashIds);
        }}
      />
      <ConfirmDialog
        open={permanentId !== null}
        title={dictionary.confirmPermanentTitle}
        description={dictionary.confirmPermanentDescription}
        confirmLabel={dictionary.permanentlyDelete}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        destructive
        busy={mutationBusy}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setPermanentId(null);
        }}
        onConfirm={async () => {
          if (!permanentId) return;
          if (!beginMutation(permanentId)) return;
          try {
            await requestJson(
              `/api/admin/split-tests/${permanentId}/permanently-delete`,
              {
                method: "POST",
                body: JSON.stringify({ confirmed: true }),
              },
            );
            setPermanentId(null);
            // A ação individual muda o dataset atual; não deixe o ID órfão na barra.
            selection.remove([permanentId]);
            await load();
          } catch (deleteError) {
            setError((deleteError as ApiError).message || dictionary.error);
          } finally {
            finishMutation();
          }
        }}
      />
      <ConfirmDialog
        open={bulkPermanentIds !== null}
        title={dictionary.confirmBulkPermanentTitle}
        description={dictionary.confirmBulkPermanentDescription}
        confirmLabel={dictionary.permanentlyDelete}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        destructive
        busy={mutationBusy}
        onOpenChange={(open) => {
          if (!open && !mutationBusy) setBulkPermanentIds(null);
        }}
        onConfirm={() => {
          if (bulkPermanentIds)
            void permanentlyDeleteCampaignsBulk(bulkPermanentIds);
        }}
      />
    </section>
  );
}
