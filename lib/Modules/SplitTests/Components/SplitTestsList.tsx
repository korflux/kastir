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
} from "lucide-react";

import {
  ContentRow,
  ContentRows,
  ListBar,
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
  type ListTab,
} from "@/components/Shared/listTabs";
import { NoticeToast } from "@/components/Shared/NoticeToast";
import { RenameDialog } from "@/components/Shared/RenameDialog";
import { ListEmptyState } from "@/components/Shared/ResponsiveList";
import { useDismissibleNotice } from "@/components/Shared/useDismissibleNotice";
import { useListActions } from "@/components/Shared/useListActions";
import { ListBulkBar, useListTrash } from "@/components/Shared/useListTrash";
import { useRowSelection } from "@/components/Shared/useRowSelection";
import { Button } from "@/components/ui/button";
import { campaignPublicPath } from "@/lib/Modules/SplitTests/constants";
import type {
  CampaignDetail,
  CampaignListItem,
  SplitTestsCopy,
} from "@/lib/Modules/SplitTests/Components/SplitTestsTypes";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { requestJson, type ApiError } from "@/lib/requestJson";
import { compareByName, type NameSortDir } from "@/lib/utils/nameSort";

/** Formata datas vindas da API e evita exibir uma data inválida na listagem. */
function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

const API = "/api/admin/split-tests";

/** Filtros da lista, na ordem do menu. */
const TABS = ["all", "active", "paused", "trash"] as const;

const rowState = (item: CampaignListItem) => ({
  live: item.status === "ACTIVE",
});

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
  const [renaming, setRenaming] = useState<CampaignListItem | null>(null);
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

  /** Recarrega campanhas ou lixeira com a busca atual. */
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // ponytail: uma página de 100 (teto da API); paginar quando um site passar de 100 testes.
      const params = new URLSearchParams({ pageSize: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (trashMode) params.set("trash", "1");
      const result = await requestJson<{ items: CampaignListItem[] }>(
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
    // Ativo, o link do teste para de funcionar e a restauração o devolve pausado.
    needsConfirmation: (id) =>
      items.find((item) => item.id === id)?.status === "ACTIVE",
  });

  /** Cria uma campanha pausada com destino inicial e abre o editor. */
  const createCampaign = async () => {
    if (!actions.beginMutation("create")) return;
    setError(null);
    try {
      const result = await requestJson<{ campaign: CampaignDetail }>(API, {
        method: "POST",
        body: JSON.stringify({
          name: `${dictionary.newCampaign} ${Date.now()}`,
          // Draft (PAUSED): /s/slug fica 404 até publicar. Destino seed com name+url.
          destinations: [
            {
              url: "https://example.com",
              label: dictionary.defaultDestinationName,
            },
          ],
        }),
      });
      router.push(`/admin/split-tests/${result.campaign.id}?created=1`);
    } catch (createError) {
      setError((createError as ApiError).message || dictionary.error);
    } finally {
      actions.finishMutation();
    }
  };

  const updateCampaign = (
    id: string,
    input: { name?: string; slug?: string; status?: "ACTIVE" | "PAUSED" },
  ) =>
    requestJson(`${API}/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });

  /** Copia a URL pública canônica construída com a origem fornecida pela página. */
  const copyPublicUrl = async (slug: string) => {
    await navigator.clipboard.writeText(
      `${publicOrigin.replace(/\/$/, "")}${campaignPublicPath(slug)}`,
    );
    toast.show(listCopy.linkCopied);
  };

  const rowSelection = (item: CampaignListItem): RowSelection | undefined =>
    canBulk
      ? {
          checked: selection.selectedIds.includes(item.id),
          disabled:
            isBusy ||
            (selection.atLimit && !selection.selectedIds.includes(item.id)),
          label: `${bulkDictionary.selectItem}: ${item.name}`,
          name: "selected-split-tests",
          onToggle: () => selection.toggle(item.id),
        }
      : undefined;

  /** Itens do `⋯`, na ordem da tela; a lixeira é sempre o último. */
  const rowMenuItems = (item: CampaignListItem): RowMenuItem[] => {
    const active = item.status === "ACTIVE";
    return [
      {
        key: "rename",
        label: listCopy.rename.title,
        icon: Pencil,
        disabled: isBusy,
        onSelect: () => setRenaming(item),
      },
      {
        key: "status",
        label: active ? dictionary.unpublish : dictionary.publish,
        icon: active ? Pause : Play,
        disabled: isBusy,
        onSelect: () =>
          void actions.run(`status:${item.id}`, () =>
            updateCampaign(item.id, { status: active ? "PAUSED" : "ACTIVE" }),
          ),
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
  };

  /** Quanto o teste já recebeu. A divisão entre as páginas fica na tela do teste. */
  const traffic = (item: CampaignListItem) => {
    const hits = item.destinationHits ?? [];
    const total = hits.reduce((sum, count) => sum + count, 0);
    return total === 0
      ? listCopy.noHits
      : listCopy.traffic
          .replace("{count}", total.toLocaleString())
          .replace("{pages}", String(hits.length));
  };

  const renderRow = (item: CampaignListItem) => {
    if (trashMode) {
      return (
        <TrashRow
          deleted={{
            by: item.deletedBy?.name ?? "—",
            at: formatDate(item.deletedAt ?? ""),
          }}
          detail={campaignPublicPath(item.slug)}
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
    return (
      <ContentRow
        actions={
          <>
            <Button
              aria-label={`${dictionary.copyUrl}: ${item.name}`}
              data-tip={dictionary.copyUrl}
              size="icon"
              type="button"
              variant="ghost"
              onClick={() => void copyPublicUrl(item.slug)}
            >
              <LinkIcon aria-hidden className="size-4" />
            </Button>
            <RowMenu items={rowMenuItems(item)} name={item.name} />
          </>
        }
        detail={traffic(item)}
        key={item.id}
        media={<RowMedia icon={GitBranch} />}
        meta={
          <RowWhen
            fallback={{ by: item.author?.name, at: item.updatedAt }}
            format={formatDate}
          />
        }
        selection={rowSelection(item)}
        state={
          <StatePill
            busyLabel={
              busyAction === `status:${item.id}`
                ? dictionary.working
                : undefined
            }
            kind="split"
            row={rowState(item)}
          />
        }
        title={
          <Link
            className="truncate hover:underline"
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
          onClick={() => void createCampaign()}
        >
          <Plus aria-hidden className="size-4" />
          {busyAction === "create"
            ? dictionary.working
            : dictionary.newCampaign}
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
          item={{ name: renaming.name, slug: renaming.slug }}
          key={renaming.id}
          prefix={campaignPublicPath("")}
          whenLive={renaming.status === "ACTIVE" ? "now" : undefined}
          onClose={() => setRenaming(null)}
          onSave={async (value) => {
            await updateCampaign(renaming.id, value);
            await load();
          }}
        />
      ) : null}
      {trash.dialog}
      <NoticeToast
        action={toast.action}
        closeLabel={dictionary.close}
        notice={toast.notice}
        onClose={toast.clear}
      />
    </section>
  );
}
