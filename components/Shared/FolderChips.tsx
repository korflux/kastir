"use client";

import { useState, type DragEvent } from "react";
import {
  ChevronDown,
  Folder as FolderIcon,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { RowMenu } from "@/components/Shared/ContentList";
import {
  FolderEditorDialog,
  type EditableFolder,
} from "@/components/Shared/FolderEditorDialog";
import {
  collectFolderSubtreeIds,
  folderAncestry,
  folderPath,
} from "@/components/Shared/folders";
import { IconButton } from "@/components/Shared/IconButton";
import { SelectChevron } from "@/components/Shared/SelectChevron";
import { useFolderCrud } from "@/components/Shared/useFolderCrud";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { cn } from "@/lib/utils";

/** Pastas principais à vista; as demais ficam em "Mais". */
const MAX_VISIBLE = 6;

/** Tipo do arraste interno: não se confunde com arquivo vindo do computador. */
const DRAG_TYPE = "application/x-kastir-item";

/** Props de arraste de uma linha ou imagem que pode cair numa pasta da faixa. */
export const folderDragProps = (id: string) => ({
  draggable: true,
  onDragStart: (event: DragEvent) => {
    event.dataTransfer.setData(DRAG_TYPE, id);
    event.dataTransfer.effectAllowed = "move";
  },
});

/** Aparência da pasta na faixa; o seletor de imagem usa a mesma. */
export const chipClass = (selected: boolean, over: boolean) =>
  cn(
    "focus-visible:ring-ring/50 inline-flex h-8 max-w-56 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm outline-none focus-visible:ring-2",
    selected
      ? "bg-muted text-foreground ring-border font-medium ring-1"
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
    over && "ring-brand text-foreground ring-2",
  );

/**
 * Pastas das listagens (Páginas e Mídia) numa linha só. Tocar numa pasta filtra; a pasta aberta mostra
 * as subpastas ao lado e o menu dela. Soltar um item sobre uma pasta o move (`onDropItem`).
 *
 * É dona do CRUD de pastas e da confirmação de exclusão, que pede destino quando há conteúdo.
 * A Base só aparece quando tem algo: é o lugar de quem ainda não foi organizado, não uma escolha.
 */
export function FolderChips({
  basePath,
  beginMutation,
  busy,
  confirm,
  counts,
  errorFallback,
  finishMutation,
  folders,
  labels,
  onDropItem,
  onError,
  onRefresh,
  onSelect,
  selectedId,
}: {
  /** Rota do CRUD de pastas do módulo. */
  basePath: string;
  beginMutation: (action: string) => boolean;
  busy: boolean;
  confirm: { title: string; description: string; working: string };
  /** Itens diretos de cada pasta; o número da pasta soma os das subpastas. */
  counts: ReadonlyMap<string, number>;
  errorFallback: string;
  finishMutation: () => void;
  folders: readonly EditableFolder[];
  labels: PanelDictionary["folders"];
  onDropItem: (itemId: string, folderId: string) => void;
  onError: (message: string | null) => void;
  onRefresh: () => Promise<unknown>;
  onSelect: (folderId: string | null) => void;
  selectedId: string | null;
}) {
  const [editor, setEditor] = useState<{
    folder: EditableFolder | null;
    parentId: string | null;
  } | null>(null);
  const [removal, setRemoval] = useState<{
    id: string;
    target: string;
    hasContent: boolean;
  } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const { createFolder, updateFolder, moveFolder, deleteFolder } =
    useFolderCrud({
      basePath,
      beginMutation,
      finishMutation,
      onSuccess: onRefresh,
      setError: onError,
      errorFallback,
    });

  const total = (id: string) =>
    [...collectFolderSubtreeIds(id, folders)].reduce(
      (sum, folderId) => sum + (counts.get(folderId) ?? 0),
      0,
    );
  const children = (parentId: string | null) =>
    folders
      .filter((folder) => folder.parentId === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));
  const open = folderAncestry(selectedId, folders);
  const top = children(null).filter(
    (folder) => !folder.isBase || total(folder.id) || folder.id === selectedId,
  );
  // A pasta aberta nunca some dentro de "Mais": toma o último lugar visível.
  const visible = top.slice(0, MAX_VISIBLE);
  if (open[0] && !visible.includes(open[0]) && top.includes(open[0])) {
    visible[MAX_VISIBLE - 1] = open[0];
  }
  const rest = top.filter((folder) => !visible.includes(folder));

  const requestRemoval = (folder: EditableFolder) => {
    const inside = collectFolderSubtreeIds(folder.id, folders);
    const target =
      folders.find((item) => item.isBase) ??
      folders.find((item) => !inside.has(item.id));
    if (!target) return;
    setRemoval({
      id: folder.id,
      target: target.id,
      hasContent: total(folder.id) > 0,
    });
  };

  const renderChip = (folder: EditableFolder, sub = false) => (
    <span className="contents" key={folder.id}>
      {sub ? (
        <span aria-hidden className="text-muted-foreground">
          /
        </span>
      ) : null}
      <button
        aria-pressed={folder.id === selectedId}
        className={chipClass(folder.id === selectedId, over === folder.id)}
        data-folder={folder.id}
        disabled={busy}
        type="button"
        onClick={() => onSelect(folder.id)}
        onDragLeave={() => setOver(null)}
        onDragOver={(event) => {
          if (busy || !event.dataTransfer.types.includes(DRAG_TYPE)) return;
          event.preventDefault();
          setOver(folder.id);
        }}
        onDrop={(event) => {
          setOver(null);
          const itemId = event.dataTransfer.getData(DRAG_TYPE);
          if (!itemId || busy) return;
          event.preventDefault();
          onDropItem(itemId, folder.id);
        }}
      >
        <FolderIcon
          aria-hidden
          className="size-4 shrink-0"
          style={{ color: folder.color ?? undefined }}
        />
        <span className="truncate">{folder.name}</span>
        <span className="text-xs tabular-nums opacity-70">
          {total(folder.id)}
        </span>
      </button>
      {folder.id === selectedId && !folder.isBase ? (
        <RowMenu
          items={[
            {
              key: "edit",
              label: labels.rename,
              icon: Pencil,
              onSelect: () => setEditor({ folder, parentId: folder.parentId }),
            },
            {
              key: "sub",
              label: labels.createSub,
              icon: FolderPlus,
              onSelect: () => setEditor({ folder: null, parentId: folder.id }),
            },
            {
              key: "delete",
              label: labels.delete,
              icon: Trash2,
              destructive: true,
              onSelect: () => requestRemoval(folder),
            },
          ]}
          label={labels.options.replace("{name}", () => folder.name)}
          name={folder.name}
        />
      ) : null}
    </span>
  );

  return (
    <>
      <div
        aria-label={labels.title}
        className="-mx-1 flex shrink-0 items-center gap-1 overflow-x-auto p-1 md:flex-wrap"
        data-testid="folder-chips"
        role="group"
      >
        <button
          aria-pressed={!selectedId}
          className={chipClass(!selectedId, false)}
          disabled={busy}
          type="button"
          onClick={() => onSelect(null)}
        >
          {labels.all}
        </button>
        {visible.map((folder) => (
          <span className="contents" key={folder.id}>
            {renderChip(folder)}
            {open[0]?.id === folder.id
              ? open.map((level, depth) => (
                  // Só o caminho aberto e as filhas da pasta aberta: a linha não vira árvore.
                  <span className="contents" key={level.id}>
                    {depth > 0 ? renderChip(level, true) : null}
                    {level.id === selectedId
                      ? children(level.id).map((child) =>
                          renderChip(child, true),
                        )
                      : null}
                  </span>
                ))
              : null}
          </span>
        ))}
        {rest.length ? (
          <DropdownMenu>
            <DropdownMenuTrigger className={chipClass(false, false)}>
              {labels.more.replace("{count}", String(rest.length))}
              <ChevronDown aria-hidden className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-auto min-w-48">
              {rest.map((folder) => (
                <DropdownMenuItem
                  className="gap-2.5 py-1.5"
                  key={folder.id}
                  onClick={() => onSelect(folder.id)}
                >
                  <FolderIcon
                    aria-hidden
                    style={{ color: folder.color ?? undefined }}
                  />
                  <span className="flex-1">{folder.name}</span>
                  <span className="text-muted-foreground text-xs">
                    {total(folder.id)}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        <IconButton
          disabled={busy}
          icon={Plus}
          label={labels.create}
          onClick={() => setEditor({ folder: null, parentId: null })}
        />
      </div>

      {editor ? (
        <FolderEditorDialog
          busy={busy}
          folder={editor.folder}
          folders={folders}
          key={editor.folder?.id ?? `new:${editor.parentId}`}
          labels={labels}
          mode={editor.folder ? "edit" : "create"}
          open
          parentId={editor.parentId}
          onOpenChange={(next) => !next && setEditor(null)}
          onSubmit={async (value) => {
            const { folder } = editor;
            if (!folder) await createFolder(value);
            else {
              if (value.name !== folder.name || value.color !== folder.color) {
                await updateFolder(folder, value);
              }
              if ((value.parentId ?? null) !== folder.parentId) {
                await moveFolder(folder.id, value.parentId ?? null);
              }
            }
            setEditor(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        busy={busy}
        busyLabel={confirm.working}
        cancelLabel={labels.cancel}
        closeLabel={labels.close}
        confirmLabel={labels.delete}
        description={
          removal?.hasContent ? labels.reassignHint : confirm.description
        }
        destructive
        open={Boolean(removal)}
        title={confirm.title}
        onConfirm={async () => {
          if (!removal) return;
          try {
            await deleteFolder(removal.id, removal.target);
            onSelect(null);
          } catch {
            // `useFolderCrud` já pôs o erro na tela; a pasta continua aberta.
          } finally {
            setRemoval(null);
          }
        }}
        onOpenChange={(next) => {
          if (!next && !busy) setRemoval(null);
        }}
      >
        {removal?.hasContent ? (
          <label className="grid gap-1.5">
            {labels.reassignTo}
            <span className="relative">
              <select
                className="border-input bg-background h-9 w-full appearance-none rounded-lg border pr-8 pl-3"
                name="reassign-folder"
                value={removal.target}
                onChange={(event) =>
                  setRemoval({ ...removal, target: event.target.value })
                }
              >
                {folders
                  .filter(
                    (folder) =>
                      !collectFolderSubtreeIds(removal.id, folders).has(
                        folder.id,
                      ),
                  )
                  .map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folderPath(folder.id, folders)}
                    </option>
                  ))}
              </select>
              <SelectChevron />
            </span>
          </label>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
