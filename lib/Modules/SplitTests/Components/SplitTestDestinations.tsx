"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { RowMenu, type RowMenuItem } from "@/components/Shared/ContentList";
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
import type {
  CampaignDetail,
  DestinationDto,
  SplitTestsCopy,
} from "@/lib/Modules/SplitTests/Components/SplitTestsTypes";
import { requestJson, type ApiError } from "@/lib/requestJson";
import { cn } from "@/lib/utils";

type DestinationValue = { label: string; url: string };

/** Nome e endereço de uma página do teste. Só fecha quando o servidor aceita. */
function DestinationDialog({
  destination,
  dictionary,
  onClose,
  onSave,
}: {
  /** `null` ao adicionar. */
  destination: DestinationDto | null;
  dictionary: SplitTestsCopy;
  onClose: () => void;
  onSave: (value: DestinationValue) => Promise<void>;
}) {
  const [label, setLabel] = useState(destination?.label ?? "");
  const [url, setUrl] = useState(destination?.url ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value = { label: label.trim(), url: url.trim() };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!value.label || !value.url) {
      setError(dictionary.destinationRequired);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(value);
      onClose();
    } catch (saveError) {
      setError((saveError as ApiError).message || dictionary.error);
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
      <DialogContent className="sm:max-w-md" closeLabel={dictionary.close}>
        <DialogHeader>
          <DialogTitle>
            {destination
              ? dictionary.editDestination
              : dictionary.addDestination}
          </DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          noValidate
          onSubmit={(event) => void submit(event)}
        >
          <label className="grid gap-1.5">
            {dictionary.destinationLabel}
            <Input
              autoComplete="off"
              disabled={saving}
              name="destination-label"
              required
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          <label className="grid gap-1.5">
            {dictionary.destinationUrl}
            <Input
              autoComplete="off"
              className="font-mono"
              disabled={saving}
              inputMode="url"
              name="destination-url"
              placeholder="https://"
              required
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </label>
          {error ? (
            <p className="text-destructive text-xs" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose
              render={<Button disabled={saving} variant="outline" />}
            >
              {dictionary.cancel}
            </DialogClose>
            <Button disabled={saving} type="submit">
              {saving ? dictionary.working : dictionary.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Páginas que recebem os acessos do teste, com quanto cada uma já recebeu. Editar e adicionar abrem um
 * diálogo; pausar, reordenar e remover ficam no `⋯`.
 *
 * A campanha devolvida pela API é a fonte de verdade depois de cada mudança. O teste nunca fica sem
 * página ativa nem sem nenhuma página: a ação correspondente fica desabilitada.
 */
export function SplitTestDestinations({
  campaign,
  campaignId,
  dictionary,
  busy,
  onBusyChange,
  onCampaignChange,
  onError,
  onSaved,
}: {
  campaign: CampaignDetail;
  campaignId: string;
  dictionary: SplitTestsCopy;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onCampaignChange: (campaign: CampaignDetail) => void;
  onError: (message: string | null) => void;
  onSaved: () => void;
}) {
  const [removing, setRemoving] = useState<string | null>(null);
  const [editing, setEditing] = useState<DestinationDto | "new" | null>(null);
  const base = `/api/admin/split-tests/${campaignId}/destinations`;
  const ordered = [...campaign.destinations].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );
  const activeCount = ordered.filter((d) => d.status === "ACTIVE").length;

  /** Envia a mudança e adota a campanha da resposta; o erro sobe para quem chamou. */
  const send = async (path: string, method: string, body?: unknown) => {
    onBusyChange(true);
    onError(null);
    try {
      const result = await requestJson<{ campaign: CampaignDetail }>(path, {
        method,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      onCampaignChange(result.campaign);
    } finally {
      onBusyChange(false);
    }
  };

  /** Ações do `⋯`, sem diálogo próprio: o erro aparece no alto da tela. */
  const run = async (path: string, method: string, body?: unknown) => {
    try {
      await send(path, method, body);
    } catch (error) {
      onError((error as ApiError).message || dictionary.error);
    }
  };

  /** A nova ordem vai inteira, com os ids atuais: o servidor recusa se a lista já mudou. */
  const move = (index: number, direction: -1 | 1) => {
    const orderedIds = ordered.map((d) => d.id);
    const target = index + direction;
    [orderedIds[index], orderedIds[target]] = [
      orderedIds[target],
      orderedIds[index],
    ];
    void run(base, "POST", { orderedIds });
  };

  const menuItems = (
    destination: DestinationDto,
    index: number,
  ): RowMenuItem[] => {
    const active = destination.status === "ACTIVE";
    const lastActive = active && activeCount <= 1;
    return [
      {
        key: "edit",
        label: dictionary.editDestination,
        icon: Pencil,
        disabled: busy,
        onSelect: () => setEditing(destination),
      },
      {
        key: "status",
        label: lastActive
          ? dictionary.cannotPauseLastActive
          : active
            ? dictionary.pauseDestination
            : dictionary.activateDestination,
        icon: active ? Pause : Play,
        disabled: busy || lastActive,
        onSelect: () =>
          void run(`${base}/${destination.id}`, "PATCH", {
            status: active ? "PAUSED" : "ACTIVE",
          }),
      },
      ...(index > 0
        ? [
            {
              key: "up",
              label: dictionary.moveUp,
              icon: ArrowUp,
              disabled: busy,
              onSelect: () => move(index, -1),
            },
          ]
        : []),
      ...(index < ordered.length - 1
        ? [
            {
              key: "down",
              label: dictionary.moveDown,
              icon: ArrowDown,
              disabled: busy,
              onSelect: () => move(index, 1),
            },
          ]
        : []),
      ...(ordered.length > 1
        ? [
            {
              key: "remove",
              label: dictionary.removeDestination,
              icon: Trash2,
              destructive: true,
              disabled: busy,
              onSelect: () => setRemoving(destination.id),
            },
          ]
        : []),
    ];
  };

  return (
    <>
      <ul className="divide-border border-border bg-card divide-y rounded-2xl border">
        {ordered.map((destination, index) => {
          const active = destination.status === "ACTIVE";
          const percent = Math.round(destination.realPercent ?? 0);
          return (
            <li
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_7rem_auto]"
              data-testid="destination-row"
              key={destination.id}
            >
              <div className={cn("min-w-0", !active && "opacity-60")}>
                <span className="block truncate font-medium">
                  {destination.label || destination.url}
                  {active ? null : (
                    <span className="text-muted-foreground font-normal">
                      {`, ${dictionary.pausedDestination}`}
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground block truncate font-mono text-xs">
                  {destination.url}
                </span>
              </div>
              {/* No celular a barra ocupa a linha de baixo, ao lado dos números. */}
              <div
                aria-hidden
                className="bg-muted order-3 h-2 overflow-hidden rounded-full sm:order-none"
              >
                <div
                  className={cn(
                    "h-full rounded-full",
                    active ? "bg-brand" : "bg-muted-foreground",
                  )}
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="order-4 text-right text-sm tabular-nums sm:order-none">
                <span className="font-medium">
                  {destination.hitCount.toLocaleString()}
                </span>{" "}
                <span className="text-muted-foreground">{percent}%</span>
              </span>
              <RowMenu
                items={menuItems(destination, index)}
                name={destination.label || destination.url}
              />
            </li>
          );
        })}
      </ul>
      <Button
        className="self-start"
        disabled={busy}
        type="button"
        variant="ghost"
        onClick={() => setEditing("new")}
      >
        <Plus aria-hidden className="size-4" />
        {dictionary.addDestination}
      </Button>

      {editing ? (
        <DestinationDialog
          destination={editing === "new" ? null : editing}
          dictionary={dictionary}
          onClose={() => setEditing(null)}
          onSave={async (value) => {
            if (editing === "new") await send(base, "POST", value);
            else await send(`${base}/${editing.id}`, "PATCH", value);
            onSaved();
          }}
        />
      ) : null}
      <ConfirmDialog
        busy={busy}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.removeDestination}
        description={dictionary.confirmDeleteDestinationDescription}
        destructive
        open={removing !== null}
        title={dictionary.confirmDeleteDestinationTitle}
        onConfirm={async () => {
          await run(`${base}/${removing}`, "DELETE");
          setRemoving(null);
        }}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
      />
    </>
  );
}
