"use client";

import { useState, type FormEvent } from "react";

import {
  ColorPicker,
  DEFAULT_FOLDER_COLOR,
} from "@/components/Shared/ColorPicker";
import {
  collectFolderSubtreeIds,
  folderPath,
} from "@/components/Shared/folders";
import { SelectChevron } from "@/components/Shared/SelectChevron";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { PanelDictionary } from "@/lib/i18n/panel";

export type FolderEditorValue = {
  name: string;
  color: string;
  parentId?: string | null;
};

export type EditableFolder = {
  id: string;
  name: string;
  color: string | null;
  parentId: string | null;
  isBase: boolean;
};

/**
 * Criar ou editar pasta: nome, cor e, na edição, dentro de qual pasta ela fica (`null` a traz para a
 * linha principal). Uma pasta não pode ir para dentro dela mesma, e a Base não recebe subpastas pelo
 * painel. Excluir fica no menu da pasta, não aqui.
 */
export function FolderEditorDialog({
  open,
  mode,
  folder,
  folders = [],
  parentId = null,
  labels,
  busy = false,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  mode: "create" | "edit";
  folder?: EditableFolder | null;
  /** Pastas do módulo; sem elas o campo "Dentro de" não aparece. */
  folders?: readonly EditableFolder[];
  parentId?: string | null;
  labels: PanelDictionary["folders"];
  busy?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (value: FolderEditorValue) => Promise<void>;
}) {
  const [name, setName] = useState(folder?.name ?? "");
  const [color, setColor] = useState(folder?.color ?? DEFAULT_FOLDER_COLOR);
  const [parent, setParent] = useState(parentId);
  const [error, setError] = useState<string | null>(null);
  const inside = folder
    ? collectFolderSubtreeIds(folder.id, folders)
    : new Set<string>();
  const parents = folders.filter(
    (item) => !item.isBase && !inside.has(item.id),
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setError(null);
    // Falha mantém o diálogo aberto com o que foi digitado.
    onSubmit({ name: name.trim(), color, parentId: parent }).catch(
      (submitError: Error) => setError(submitError.message),
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={labels.close}>
        <DialogHeader>
          <DialogTitle>
            {mode === "edit"
              ? labels.rename
              : parentId
                ? labels.createSub
                : labels.create}
          </DialogTitle>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <label className="grid gap-1.5">
            {labels.name}
            <Input
              autoFocus
              maxLength={200}
              name="folder-name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <ColorPicker labels={labels} value={color} onChange={setColor} />
          {mode === "edit" && parents.length ? (
            <label className="grid gap-1.5">
              {labels.inside}
              <span className="relative">
                <select
                  className="border-input bg-background h-9 w-full appearance-none rounded-lg border pr-8 pl-3"
                  name="folder-parent"
                  value={parent ?? ""}
                  onChange={(event) => setParent(event.target.value || null)}
                >
                  <option value="">{labels.noParent}</option>
                  {parents.map((item) => (
                    <option key={item.id} value={item.id}>
                      {folderPath(item.id, folders)}
                    </option>
                  ))}
                </select>
                <SelectChevron />
              </span>
            </label>
          ) : null}
          {error ? (
            <p className="text-destructive text-xs" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              {labels.cancel}
            </DialogClose>
            <Button disabled={!name.trim() || busy} type="submit">
              {labels.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
