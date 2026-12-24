/**
 * Início do painel: o que falta publicar e o que mudou por último.
 *
 * Só leitura e links: publicar continua no editor, para que ninguém ponha algo no ar sem ver. As
 * mudanças vêm do registro, que o Editor não vê (`recent` chega `undefined`).
 */
import Link from "next/link";
import { CircleCheck, Code2, FileText, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { CommandSearchButton } from "@/components/Shared/CommandSearch";
import { StatePill } from "@/components/Shared/ContentList";
import { buttonVariants } from "@/components/ui/button";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  fillTemplate,
  formatGreeting,
  timeOfDayKey,
} from "@/lib/Modules/Home/format";
import type { HomeFeed, PendingItem } from "@/lib/Modules/Home/Types";
import { LogTable } from "@/lib/Modules/Logs/Components/LogTable";
import {
  formatPanelDateTime,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import { cn } from "@/lib/utils";

/** Pendências sempre à vista; o resto abre em "Ver mais". */
const PENDING_LIMIT = 4;

const editorPath = (item: PendingItem) =>
  item.kind === "page"
    ? `/admin/pages/${item.id}`
    : `/admin/custom-code/${item.id}`;

const listClass =
  "divide-border border-border bg-card divide-y overflow-hidden rounded-2xl border";

/** Aviso de bloco vazio ou que não pôde ser lido. */
function Note({ children }: { children: ReactNode }) {
  return (
    <p className="border-border bg-card flex items-center gap-2 rounded-2xl border px-4 py-6 text-sm">
      {children}
    </p>
  );
}

export function HomeView({
  dictionary,
  feed,
  formatSettings,
  locale,
  name,
}: {
  dictionary: PanelDictionary;
  feed: HomeFeed;
  formatSettings: PanelFormatSettings;
  locale: string;
  name: string;
}) {
  const copy = dictionary.home;
  const greeting = {
    morning: copy.greetingMorning,
    afternoon: copy.greetingAfternoon,
    evening: copy.greetingEvening,
  }[timeOfDayKey()];
  const rest = feed.pending?.slice(PENDING_LIMIT) ?? [];

  const renderPending = (item: PendingItem) => {
    const Icon = item.kind === "page" ? FileText : Code2;
    return (
      <li
        className="flex items-center gap-3 px-4 py-2.5"
        key={`${item.kind}:${item.id}`}
      >
        <Icon
          aria-label={item.kind === "page" ? copy.kindPage : copy.kindScript}
          className="text-muted-foreground size-4 shrink-0"
          role="img"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{item.title}</div>
          {item.lastChange ? (
            <div className="text-muted-foreground truncate text-xs">
              {formatPanelDateTime(item.lastChange.at, formatSettings, locale)}
            </div>
          ) : null}
        </div>
        <StatePill row={{ live: item.live }} />
        <Link
          aria-label={`${copy.review}: ${item.title}`}
          className={buttonVariants({ variant: "outline" })}
          href={editorPath(item)}
        >
          {copy.review}
        </Link>
      </li>
    );
  };

  return (
    <div
      className="flex w-full max-w-5xl flex-col gap-8 px-4 py-6 md:px-8 xl:px-10"
      data-testid="panel-home"
    >
      <header className="flex flex-wrap items-center gap-2">
        <h1
          className="min-w-0 flex-1 text-2xl font-semibold tracking-tight"
          data-testid="panel-greeting"
        >
          {formatGreeting(greeting, name)}
        </h1>
        <CommandSearchButton label={dictionary.shell.search} />
        <Link
          className={cn(buttonVariants({ variant: "go" }), "shrink-0")}
          href="/admin/pages/new"
        >
          <Plus aria-hidden className="size-4" />
          {copy.newPage}
        </Link>
      </header>

      <section className="grid min-w-0 gap-3" data-testid="home-pending">
        <h2 className="font-semibold">{copy.pendingTitle}</h2>
        {feed.pending === null ? (
          <Note>{copy.unavailable}</Note>
        ) : feed.pending.length === 0 ? (
          <Note>
            <CircleCheck aria-hidden className="text-brand size-5 shrink-0" />
            {copy.pendingEmpty}
          </Note>
        ) : (
          <>
            <ul className={listClass}>
              {feed.pending.slice(0, PENDING_LIMIT).map(renderPending)}
            </ul>
            {rest.length ? (
              <details className="group grid gap-3">
                <summary
                  className={cn(
                    buttonVariants({ variant: "ghost" }),
                    "w-fit cursor-pointer list-none group-open:hidden",
                  )}
                >
                  {fillTemplate(copy.pendingMore, { count: rest.length })}
                </summary>
                <ul className={listClass}>{rest.map(renderPending)}</ul>
              </details>
            ) : null}
          </>
        )}
      </section>

      {feed.recent === undefined ? null : (
        <section className="grid min-w-0 gap-3" data-testid="home-recent">
          <h2 className="font-semibold">{copy.recentTitle}</h2>
          {feed.recent === null ? (
            <Note>{copy.unavailable}</Note>
          ) : (
            <LogTable
              copy={dictionary.logs}
              formatSettings={formatSettings}
              locale={locale}
              rows={feed.recent}
            />
          )}
        </section>
      )}
    </div>
  );
}
