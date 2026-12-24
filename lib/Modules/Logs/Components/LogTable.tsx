"use client";

import Link from "next/link";
import { Bot } from "lucide-react";

import { useListCopy } from "@/components/Shared/ContentList";
import type { PanelDictionary } from "@/lib/i18n/panel";
import type { LogListItem } from "@/lib/Modules/Logs/Types";
import {
  formatPanelDate,
  formatPanelTime,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import { cn } from "@/lib/utils";

type LogsCopy = PanelDictionary["logs"];

export type LogListItemDto = Omit<LogListItem, "createdAt"> & {
  createdAt: string | Date;
};

const EDITOR_PATHS: Partial<Record<LogListItem["objectType"], string>> = {
  PAGE: "/admin/pages",
  SCRIPT: "/admin/custom-code",
};

/**
 * Editor do item, quando ele ainda pode existir.
 * ponytail: um registro antigo de item excluído depois abre "não encontrado"; conferir a existência
 * no serviço se isso incomodar.
 */
function editorHref(item: LogListItemDto): string | null {
  const base = EDITOR_PATHS[item.objectType];
  if (!base || !item.objectId || item.action.endsWith("DELETED")) return null;
  return `${base}/${item.objectId}`;
}

/**
 * Linhas do Registro agrupadas por dia, no fuso do painel. Violeta e "via MCP" marcam o que um
 * agente fez em nome da pessoa.
 */
export function LogTable({
  copy,
  rows,
  formatSettings,
  locale = "en",
}: {
  copy: LogsCopy;
  rows: LogListItemDto[];
  formatSettings?: PanelFormatSettings;
  locale?: string;
}) {
  const { viaAgent } = useListCopy();
  if (rows.length === 0) {
    return (
      <div
        className="border-border bg-card rounded-2xl border px-4 py-12 text-center text-sm"
        role="status"
      >
        {copy.empty}
      </div>
    );
  }

  const dayOf = (value: string | Date) =>
    formatPanelDate(value, formatSettings, locale);
  const now = new Date();
  const today = dayOf(now);
  const yesterday = dayOf(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const days: Array<{ day: string; items: LogListItemDto[] }> = [];
  for (const item of rows) {
    const day = dayOf(item.createdAt);
    const last = days.at(-1);
    if (last?.day === day) last.items.push(item);
    else days.push({ day, items: [item] });
  }

  return (
    <div className="grid gap-5">
      {days.map(({ day, items }) => (
        <section className="grid gap-2" key={day}>
          <h2 className="text-muted-foreground text-sm font-medium">
            {day === today
              ? copy.today
              : day === yesterday
                ? copy.yesterday
                : day}
          </h2>
          <ul className="divide-border border-border bg-card divide-y overflow-hidden rounded-2xl border">
            {items.map((item) => {
              const agent = item.source === "MCP";
              const name = item.actor.name ?? copy.removedUser;
              const href = editorHref(item);
              const date = new Date(item.createdAt);
              return (
                <li
                  className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 px-4 py-3 text-sm md:grid-cols-[4.5rem_minmax(0,14rem)_minmax(0,1fr)]"
                  data-source={item.source}
                  data-testid="log-row"
                  key={item.id}
                >
                  <time
                    className="text-muted-foreground tabular-nums"
                    dateTime={
                      Number.isNaN(date.getTime())
                        ? undefined
                        : date.toISOString()
                    }
                  >
                    {formatPanelTime(item.createdAt, formatSettings, locale)}
                  </time>
                  <span
                    className={cn(
                      "flex min-w-0 items-center gap-1.5",
                      agent && "text-agent",
                    )}
                    title={
                      item.actor.role
                        ? (copy.roles[item.actor.role] ?? item.actor.role)
                        : undefined
                    }
                  >
                    {agent ? (
                      <Bot aria-hidden className="size-4 shrink-0" />
                    ) : null}
                    <span className="truncate">
                      {agent ? viaAgent.replace("{name}", () => name) : name}
                    </span>
                  </span>
                  <span className="col-start-2 min-w-0 break-words md:col-auto">
                    {copy.actionLabels[item.action] ?? item.action}{" "}
                    {/* O alvo de Configurações é sempre o mesmo e já está no nome da ação. */}
                    {item.objectType === "SETTINGS" ? null : href ? (
                      <Link
                        className="font-medium underline-offset-4 hover:underline"
                        href={href}
                      >
                        {item.objectLabel}
                      </Link>
                    ) : (
                      <span className="font-medium">{item.objectLabel}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
