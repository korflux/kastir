"use client";

import { useState, type ReactNode } from "react";

import { BulkActionBar } from "@/components/Shared/BulkActionBar";
import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { useListCopy } from "@/components/Shared/ContentList";
import {
  formatBulkCopy,
  type useListActions,
} from "@/components/Shared/useListActions";
import type { useRowSelection } from "@/components/Shared/useRowSelection";
import { Button } from "@/components/ui/button";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { requestJson } from "@/lib/requestJson";

/** Textos que os três módulos têm com o mesmo nome no dicionário. */
type TrashCopy = Pick<
  PanelDictionary["pages"],
  | "cancel"
  | "close"
  | "confirmBulkPermanentDescription"
  | "confirmBulkPermanentTitle"
  | "confirmBulkTrashDescription"
  | "confirmBulkTrashTitle"
  | "confirmPermanentDescription"
  | "confirmPermanentTitle"
  | "confirmTrashDescription"
  | "confirmTrashTitle"
  | "moveToTrash"
  | "permanentlyDelete"
  | "working"
>;

type Pending = { kind: "trash" | "permanent"; ids: string[]; bulk: boolean };

/**
 * Lixeira das listagens (Páginas, Scripts e Split tests): mover, restaurar e excluir, um item ou
 * vários, sobre as rotas que os três módulos têm iguais.
 *
 * Mover para a lixeira não pergunta nada e oferece "Desfazer". A exceção é `needsConfirmation`: o que
 * a restauração não devolve por inteiro (item no ar, que voltaria como rascunho) é confirmado antes.
 * Excluir de vez sempre confirma.
 */
export function useListTrash({
  actions,
  basePath,
  copy,
  needsConfirmation,
}: {
  actions: ReturnType<typeof useListActions>;
  basePath: string;
  copy: TrashCopy;
  needsConfirmation: (id: string) => boolean;
}) {
  const listCopy = useListCopy();
  const [pending, setPending] = useState<Pending | null>(null);
  const { isBusy, run, runBulk } = actions;

  /** `bulk` escolhe a rota: a de lote é só para Master e Admin; a individual serve a todos. */
  const restore = (ids: string[], bulk: boolean) =>
    bulk
      ? runBulk({ action: "restore", ids })
      : run(
          `restore:${ids[0]}`,
          () =>
            requestJson(`${basePath}/${ids[0]}/restore`, { method: "POST" }),
          { deselect: ids },
        );

  const trash = (ids: string[], bulk: boolean) => {
    const notice = (moved: string[]) => ({
      message: listCopy.trashed,
      options: {
        action: {
          label: listCopy.undo,
          onAction: () => void restore(moved, bulk),
        },
      },
    });
    return bulk
      ? runBulk({ action: "trash", ids }, notice)
      : run(
          `trash:${ids[0]}`,
          () => requestJson(`${basePath}/${ids[0]}`, { method: "DELETE" }),
          { deselect: ids, notice: () => notice(ids) },
        );
  };

  const remove = (ids: string[], bulk: boolean) =>
    bulk
      ? runBulk({ action: "permanently-delete", ids, confirmed: true })
      : run(
          `permanently-delete:${ids[0]}`,
          () =>
            requestJson(`${basePath}/${ids[0]}/permanently-delete`, {
              method: "POST",
              body: JSON.stringify({ confirmed: true }),
            }),
          { deselect: ids },
        );

  const texts =
    pending?.kind === "permanent"
      ? pending.bulk
        ? {
            title: copy.confirmBulkPermanentTitle,
            description: copy.confirmBulkPermanentDescription,
          }
        : {
            title: copy.confirmPermanentTitle,
            description: copy.confirmPermanentDescription,
          }
      : pending?.bulk
        ? {
            title: copy.confirmBulkTrashTitle,
            description: copy.confirmBulkTrashDescription,
          }
        : {
            title: copy.confirmTrashTitle,
            description: copy.confirmTrashDescription,
          };

  return {
    restore: (ids: string[], bulk = false) => void restore(ids, bulk),
    requestTrash: (ids: string[], bulk = false) => {
      if (ids.some(needsConfirmation)) setPending({ kind: "trash", ids, bulk });
      else void trash(ids, bulk);
    },
    requestRemoval: (ids: string[], bulk = false) =>
      setPending({ kind: "permanent", ids, bulk }),
    dialog: (
      <ConfirmDialog
        busy={isBusy}
        busyLabel={copy.working}
        cancelLabel={copy.cancel}
        closeLabel={copy.close}
        confirmLabel={
          pending?.kind === "permanent"
            ? copy.permanentlyDelete
            : copy.moveToTrash
        }
        description={formatBulkCopy(texts.description, {
          count: pending?.ids.length ?? 0,
        })}
        destructive
        open={Boolean(pending)}
        title={texts.title}
        onConfirm={() => {
          if (!pending) return;
          const act = pending.kind === "permanent" ? remove : trash;
          void act(pending.ids, pending.bulk).finally(() => setPending(null));
        }}
        onOpenChange={(open) => {
          if (!open && !isBusy) setPending(null);
        }}
      />
    ),
  };
}

/** Barra de seleção das listagens; `children` são as ações próprias do módulo, como mover de pasta. */
export function ListBulkBar({
  bulkCopy,
  busy,
  children,
  copy,
  selection,
  trash,
  trashMode,
  visibleIds,
}: {
  bulkCopy: PanelDictionary["bulk"];
  busy: boolean;
  children?: ReactNode;
  copy: { permanentlyDelete: string; restore: string };
  selection: ReturnType<typeof useRowSelection>;
  trash: ReturnType<typeof useListTrash>;
  trashMode: boolean;
  visibleIds: string[];
}) {
  const ids = selection.selectedIds;
  return (
    <BulkActionBar
      actions={
        trashMode ? (
          <Button
            disabled={busy}
            size="sm"
            type="button"
            variant="outline"
            onClick={() => trash.restore([...ids], true)}
          >
            {copy.restore}
          </Button>
        ) : (
          children
        )
      }
      allSelected={selection.allSelected}
      busy={busy}
      clearLabel={bulkCopy.clear}
      destructiveActions={
        <Button
          disabled={busy}
          size="sm"
          type="button"
          variant="destructive"
          onClick={() =>
            trashMode
              ? trash.requestRemoval([...ids], true)
              : trash.requestTrash([...ids], true)
          }
        >
          {trashMode ? copy.permanentlyDelete : bulkCopy.moveToTrash}
        </Button>
      }
      selectAllLabel={bulkCopy.selectAll}
      selectedCount={ids.length}
      selectedLabel={bulkCopy.selected}
      selectionLimitLabel={bulkCopy.selectionLimit}
      someSelected={selection.someSelected}
      visibleCount={visibleIds.length}
      onClear={selection.clear}
      onToggleAll={() => selection.toggleAll(visibleIds)}
    />
  );
}
