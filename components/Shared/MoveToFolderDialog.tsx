"use client";

import { useState } from "react";
import { Folder } from "lucide-react";

import type { EditableFolder } from "@/components/Shared/FolderEditorDialog";
import { folderAncestry, folderPath } from "@/components/Shared/folders";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { cn } from "@/lib/utils";

/**
 * Escolha da pasta de destino, para quem não arrasta (celular, teclado) e para vários itens de uma
 * vez. Mostra a árvore inteira, com as subpastas recuadas; a pasta atual não pode ser escolhida.
 */
export function MoveToFolderDialog({
  currentId,
  folders,
  labels,
  onClose,
  onMove,
}: {
  /** Pasta de onde o item sai; ausente quando os itens vêm de pastas diferentes. */
  currentId?: string;
  folders: readonly EditableFolder[];
  labels: PanelDictionary["folders"];
  onClose: () => void;
  onMove: (folderId: string) => void;
}) {
  const [target, setTarget] = useState<string | null>(null);
  const ordered = [...folders].sort((a, b) =>
    folderPath(a.id, folders).localeCompare(folderPath(b.id, folders)),
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md" closeLabel={labels.close}>
        <DialogHeader>
          <DialogTitle>{labels.moveTitle}</DialogTitle>
        </DialogHeader>
        <div
          aria-label={labels.moveTitle}
          className="-mx-1 max-h-[50svh] overflow-y-auto p-1"
          role="radiogroup"
        >
          {ordered.map((folder) => (
            <label
              className={cn(
                "has-focus-visible:ring-ring/50 flex min-h-9 items-center gap-2.5 rounded-lg px-2 has-focus-visible:ring-2",
                folder.id === currentId
                  ? "text-muted-foreground"
                  : "hover:bg-muted cursor-pointer",
                folder.id === target && "bg-muted font-medium",
              )}
              key={folder.id}
              style={{
                marginLeft: `${(folderAncestry(folder.id, folders).length - 1) * 1.25}rem`,
              }}
            >
              <input
                checked={folder.id === target}
                className="sr-only"
                disabled={folder.id === currentId}
                name="move-folder"
                type="radio"
                value={folder.id}
                onChange={() => setTarget(folder.id)}
              />
              <Folder
                aria-hidden
                className="size-4 shrink-0"
                style={{ color: folder.color ?? undefined }}
              />
              <span className="truncate">{folder.name}</span>
            </label>
          ))}
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            {labels.cancel}
          </DialogClose>
          <Button
            disabled={!target}
            type="button"
            onClick={() => {
              if (!target) return;
              onClose();
              onMove(target);
            }}
          >
            {labels.move}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
