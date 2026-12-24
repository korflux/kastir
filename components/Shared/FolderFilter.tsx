"use client";

import { useRef, useState, type ComponentProps } from "react";
import { Folder as FolderIcon, Plus } from "lucide-react";

import {
  FolderTree,
  type FolderTreeHandle,
} from "@/components/Shared/FolderTree";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * Filtro de pasta das listagens (Páginas e Mídia): botão com a pasta atual que abre a árvore, onde
 * também se cria, edita, move e exclui pasta. Escolher fecha o popover.
 *
 * A confirmação de exclusão é de quem usa e fica fora daqui: o popover desmonta ao fechar.
 */
export function FolderFilter({
  allLabel,
  busy,
  currentPath,
  onSelect,
  title,
  ...tree
}: Omit<
  ComponentProps<typeof FolderTree>,
  "busy" | "hideChrome" | "onSelect" | "ref"
> & {
  /** Opção sem filtro ("Todas as pastas"). */
  allLabel: string;
  busy: boolean;
  currentPath: string;
  onSelect: (id: string | null) => void;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const treeRef = useRef<FolderTreeHandle>(null);
  const select = (id: string | null) => {
    setOpen(false);
    onSelect(id);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        data-testid="folder-filter"
        render={<Button variant="outline" />}
      >
        <FolderIcon aria-hidden className="size-4" />
        <span className="max-w-40 truncate">
          {tree.selectedFolderId ? currentPath : allLabel}
        </span>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[min(26rem,70svh)] flex-col p-3"
      >
        <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
          <span className="text-sm font-medium">{title}</span>
          <Button
            aria-label={tree.labels.create}
            disabled={busy}
            size="icon"
            type="button"
            variant="ghost"
            onClick={() => treeRef.current?.openCreate()}
          >
            <Plus aria-hidden className="size-4" />
          </Button>
        </div>
        <button
          aria-pressed={!tree.selectedFolderId}
          className={cn(
            "mb-1 w-full rounded-lg px-2 py-1.5 text-left text-sm",
            tree.selectedFolderId
              ? "text-muted-foreground hover:bg-muted hover:text-foreground"
              : "bg-muted text-foreground font-medium",
          )}
          disabled={busy}
          type="button"
          onClick={() => select(null)}
        >
          {allLabel}
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <FolderTree
            {...tree}
            busy={busy}
            hideChrome
            ref={treeRef}
            onSelect={select}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
