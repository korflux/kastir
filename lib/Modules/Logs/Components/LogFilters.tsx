"use client";

import * as React from "react";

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
import { cn } from "@/lib/utils";
import {
  LOG_OBJECT_TYPES,
  type LogObjectTypeValue,
  type LogSourceValue,
} from "@/lib/Modules/Logs/Types";

type LogsCopy = PanelDictionary["logs"];

export type LogUserOption = {
  id: string;
  name: string;
  role: "MASTER" | "ADMIN" | "EDITOR";
};

export type LogFilterValues = {
  userId?: string;
  from?: string;
  to?: string;
  objectType?: LogObjectTypeValue;
  source?: LogSourceValue;
};

const PERIOD_DAYS = { day: 1, week: 7, month: 30 } as const;
type Period = "all" | keyof typeof PERIOD_DAYS | "custom";

const DAY_MS = 24 * 60 * 60 * 1000;
const selectClass =
  "border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full min-w-0 rounded-lg border px-2 text-sm outline-none focus-visible:ring-3";

function localDateTimeToUtc(
  value: string,
  endOfSecond = false,
): string | undefined {
  if (!value) return undefined;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  if (endOfSecond) date.setMilliseconds(999);
  return date.toISOString();
}

/** Escolhas do diálogo; `period` guarda o período pronto, que vira `from` na hora da busca. */
export type LogFilterState = LogFilterValues & { period?: Period };

/** Nome curto de cada filtro ativo, para o aviso ao lado do título. */
export function describeLogFilters(
  state: LogFilterState,
  copy: LogsCopy,
  users: LogUserOption[],
): string {
  return [
    state.source &&
      (state.source === "MCP" ? copy.sources.mcp : copy.sources.panel),
    state.userId &&
      (users.find((user) => user.id === state.userId)?.name ?? copy.user),
    state.objectType &&
      (copy.objectLabels[state.objectType] ?? state.objectType),
    state.period && state.period !== "all" && copy.periods[state.period],
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * Filtro do Registro, em diálogo: quem, o quê e quando. Cada mudança vale na hora, atrás do diálogo.
 * Os períodos prontos contam para trás a partir de agora; "Escolher datas" abre os dois campos, que
 * seguem o relógio do navegador.
 */
export function LogFilterDialog({
  copy,
  onChange,
  onOpenChange,
  open,
  state,
  users,
}: {
  copy: LogsCopy;
  onChange: (state: LogFilterState) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  state: LogFilterState;
  users: LogUserOption[];
}) {
  const period = state.period ?? "all";
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const changePeriod = (next: Period) => {
    setFrom("");
    setTo("");
    const days = next === "all" || next === "custom" ? null : PERIOD_DAYS[next];
    onChange({
      ...state,
      period: next === "all" ? undefined : next,
      from: days
        ? new Date(Date.now() - days * DAY_MS).toISOString()
        : undefined,
      to: undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" closeLabel={copy.close}>
        <DialogHeader>
          <DialogTitle>{copy.filterTitle}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4" data-testid="log-filters">
          <div
            aria-label={copy.source}
            className="bg-muted flex rounded-lg p-0.5"
            role="group"
          >
            {(
              [
                [undefined, copy.sources.all],
                ["PANEL", copy.sources.panel],
                ["MCP", copy.sources.mcp],
              ] as const
            ).map(([source, label]) => (
              <button
                aria-pressed={state.source === source}
                className={cn(
                  "focus-visible:ring-ring/50 h-8 flex-1 rounded-md px-2.5 text-sm outline-none focus-visible:ring-2",
                  state.source === source
                    ? "bg-card text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={label}
                type="button"
                onClick={() => onChange({ ...state, source })}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            aria-label={copy.user}
            className={selectClass}
            id="logs-user-filter"
            value={state.userId ?? ""}
            onChange={(event) =>
              onChange({ ...state, userId: event.target.value || undefined })
            }
          >
            <option value="">{copy.allUsers}</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({copy.roles[user.role] ?? user.role})
              </option>
            ))}
          </select>
          <select
            aria-label={copy.object}
            className={selectClass}
            id="logs-object-filter"
            value={state.objectType ?? ""}
            onChange={(event) =>
              onChange({
                ...state,
                objectType:
                  (event.target.value as LogObjectTypeValue | "") || undefined,
              })
            }
          >
            <option value="">{copy.allObjects}</option>
            {LOG_OBJECT_TYPES.map((type) => (
              <option key={type} value={type}>
                {copy.objectLabels[type] ?? type}
              </option>
            ))}
          </select>
          <select
            aria-label={copy.period}
            className={selectClass}
            id="logs-period-filter"
            value={period}
            onChange={(event) => changePeriod(event.target.value as Period)}
          >
            {(["all", "day", "week", "month", "custom"] as const).map((key) => (
              <option key={key} value={key}>
                {copy.periods[key]}
              </option>
            ))}
          </select>
          {period === "custom" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label
                className="grid gap-1.5 text-sm"
                htmlFor="logs-from-filter"
              >
                {copy.from}
                <Input
                  id="logs-from-filter"
                  max={to || undefined}
                  type="datetime-local"
                  value={from}
                  onChange={(event) => {
                    setFrom(event.target.value);
                    onChange({
                      ...state,
                      from: localDateTimeToUtc(event.target.value),
                    });
                  }}
                />
              </label>
              <label className="grid gap-1.5 text-sm" htmlFor="logs-to-filter">
                {copy.to}
                <Input
                  id="logs-to-filter"
                  min={from || undefined}
                  type="datetime-local"
                  value={to}
                  onChange={(event) => {
                    setTo(event.target.value);
                    onChange({
                      ...state,
                      to: localDateTimeToUtc(event.target.value, true),
                    });
                  }}
                />
              </label>
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFrom("");
              setTo("");
              onChange({});
            }}
          >
            {copy.clear}
          </Button>
          <DialogClose render={<Button />}>{copy.done}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
