"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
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
  "border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 h-8 min-w-0 rounded-lg border px-2 text-sm outline-none focus-visible:ring-3";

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

/**
 * Filtros do Registro; cada mudança vale na hora. Os períodos prontos contam para trás a partir de
 * agora; "Escolher datas" abre os dois campos, que seguem o relógio do navegador.
 */
export function LogFilters({
  copy,
  users,
  onApply,
}: {
  copy: LogsCopy;
  users: LogUserOption[];
  onApply: (values: LogFilterValues) => void;
}) {
  const [values, setValues] = React.useState<LogFilterValues>({});
  const [period, setPeriod] = React.useState<Period>("all");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const apply = (next: LogFilterValues) => {
    setValues(next);
    onApply(next);
  };
  const changePeriod = (next: Period) => {
    setPeriod(next);
    setFrom("");
    setTo("");
    const days = next === "all" || next === "custom" ? null : PERIOD_DAYS[next];
    apply({
      ...values,
      from: days
        ? new Date(Date.now() - days * DAY_MS).toISOString()
        : undefined,
      to: undefined,
    });
  };
  const filtered = period !== "all" || Object.values(values).some(Boolean);

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      data-testid="log-filters"
    >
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
            aria-pressed={values.source === source}
            className={cn(
              "focus-visible:ring-ring/50 h-7 rounded-md px-2.5 text-sm outline-none focus-visible:ring-2",
              values.source === source
                ? "bg-card text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground",
            )}
            key={label}
            type="button"
            onClick={() => apply({ ...values, source })}
          >
            {label}
          </button>
        ))}
      </div>
      <select
        aria-label={copy.user}
        className={cn(selectClass, "max-w-56")}
        id="logs-user-filter"
        value={values.userId ?? ""}
        onChange={(event) =>
          apply({ ...values, userId: event.target.value || undefined })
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
        value={values.objectType ?? ""}
        onChange={(event) =>
          apply({
            ...values,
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
        <>
          <label
            className="flex items-center gap-2 text-sm"
            htmlFor="logs-from-filter"
          >
            {copy.from}
            <Input
              className="w-auto"
              id="logs-from-filter"
              max={to || undefined}
              type="datetime-local"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                apply({
                  ...values,
                  from: localDateTimeToUtc(event.target.value),
                });
              }}
            />
          </label>
          <label
            className="flex items-center gap-2 text-sm"
            htmlFor="logs-to-filter"
          >
            {copy.to}
            <Input
              className="w-auto"
              id="logs-to-filter"
              min={from || undefined}
              type="datetime-local"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                apply({
                  ...values,
                  to: localDateTimeToUtc(event.target.value, true),
                });
              }}
            />
          </label>
        </>
      ) : null}
      {filtered ? (
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setPeriod("all");
            setFrom("");
            setTo("");
            apply({});
          }}
        >
          {copy.clear}
        </Button>
      ) : null}
    </div>
  );
}
