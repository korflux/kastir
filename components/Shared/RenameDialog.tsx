"use client";

import { useState, type FormEvent } from "react";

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
import { useListCopy } from "@/components/Shared/ContentList";
import { normalizeSlug } from "@/lib/Modules/Pages/slug";
import type { ApiError } from "@/lib/requestJson";

export type RenameValue = { name: string; slug: string };

/** Nome sempre; endereço só quando o item tem um. Evita um envio que o servidor recusaria. */
export function canSubmitRename(value: RenameValue, hasSlug: boolean): boolean {
  return Boolean(value.name.trim() && (!hasSlug || normalizeSlug(value.slug)));
}

/**
 * "Mudar nome e endereço" das listagens, sem abrir o editor. Páginas e Split tests têm endereço;
 * Scripts só nome. Fecha apenas quando o servidor aceita, e não fecha com o envio em curso.
 *
 * Quem usa monta com `key` do item: o formulário nasce com os valores dele.
 */
export function RenameDialog({
  item,
  copy,
  prefix,
  errorFallback,
  whenLive,
  onClose,
  onSave,
}: {
  item: { name: string; slug?: string };
  copy: { cancel: string; close: string; save: string; working: string };
  /** Começo fixo do endereço, como "site.com/". */
  prefix?: string;
  errorFallback: string;
  /** Item no ar: quando o link atual para de funcionar. Páginas mudam ao publicar; testes, na hora. */
  whenLive?: "now" | "onPublish";
  onClose: () => void;
  onSave: (value: RenameValue) => Promise<void>;
}) {
  const labels = useListCopy().rename;
  const hasSlug = item.slug !== undefined;
  const [name, setName] = useState(item.name);
  const [slug, setSlug] = useState(item.slug ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !canSubmitRename({ name, slug }, hasSlug)) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ name: name.trim(), slug: normalizeSlug(slug) });
      onClose();
    } catch (saveError) {
      setError((saveError as ApiError).message || errorFallback);
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md" closeLabel={copy.close}>
        <DialogHeader>
          <DialogTitle>{hasSlug ? labels.title : labels.titleName}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
          <label className="grid gap-1.5">
            {labels.name}
            <Input
              autoComplete="off"
              disabled={saving}
              maxLength={200}
              name="rename-name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {hasSlug ? (
            <label className="grid gap-1.5">
              {labels.address}
              <span className="flex min-w-0 items-center gap-1.5">
                {prefix ? (
                  <span className="text-muted-foreground max-w-[50%] truncate font-mono text-xs">
                    {prefix}
                  </span>
                ) : null}
                <Input
                  autoComplete="off"
                  className="font-mono"
                  disabled={saving}
                  name="rename-slug"
                  required
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                />
              </span>
              {whenLive && slug !== item.slug ? (
                <span className="text-muted-foreground text-xs" role="status">
                  {whenLive === "now"
                    ? labels.liveWarning
                    : labels.publishWarning}
                </span>
              ) : null}
            </label>
          ) : null}
          {error ? (
            <p className="text-destructive text-xs" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose
              render={<Button disabled={saving} variant="outline" />}
            >
              {copy.cancel}
            </DialogClose>
            <Button
              disabled={saving || !canSubmitRename({ name, slug }, hasSlug)}
              type="submit"
            >
              {saving ? copy.working : copy.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
