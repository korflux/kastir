/**
 * Início do painel: o que espera publicação, as últimas mudanças e a situação do site.
 *
 * Só leitura e links: publicar continua no editor, para que ninguém ponha algo no ar sem ver. Blocos
 * de administrador (`recent`, backup) chegam `undefined` para o Editor e não são desenhados.
 */
import Link from "next/link";
import { CircleCheck, Code2, FileText, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { StatePill } from "@/components/Shared/ContentList";
import { buttonVariants } from "@/components/ui/button";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  fillTemplate,
  formatGreeting,
  formatSizeMb,
  timeOfDayKey,
} from "@/lib/Modules/Home/format";
import type {
  HomeFeed,
  PanelOverview,
  PendingItem,
} from "@/lib/Modules/Home/Types";
import { visibleMenuItems } from "@/lib/Modules/Panel/Permissions";
import type { EffectiveRole } from "@/lib/Modules/Panel/Types";
import {
  formatPanelDateTime,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import { cn } from "@/lib/utils";

/** Pendências mostradas; o resto vira uma linha com a contagem. */
const PENDING_LIMIT = 6;

const editorPath = (item: PendingItem) =>
  item.kind === "page"
    ? `/admin/pages/${item.id}`
    : `/admin/custom-code/${item.id}`;

function Block({
  action,
  children,
  testId,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  testId: string;
  title: string;
}) {
  return (
    <section
      className="bg-card border-border min-w-0 rounded-2xl border p-5"
      data-testid={testId}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function HomeView({
  dictionary,
  feed,
  formatSettings,
  locale,
  name,
  overview,
  role,
}: {
  dictionary: PanelDictionary;
  feed: HomeFeed;
  formatSettings: Partial<PanelFormatSettings>;
  locale: string;
  name: string;
  overview: PanelOverview;
  role: EffectiveRole;
}) {
  const copy = dictionary.home;
  const greeting = {
    morning: copy.greetingMorning,
    afternoon: copy.greetingAfternoon,
    evening: copy.greetingEvening,
  }[timeOfDayKey()];
  const dateTime = (value: string | Date) =>
    formatPanelDateTime(value, formatSettings, locale);
  const pending = feed.pending ?? [];
  const canSeeUsers = visibleMenuItems(role).some(
    (item) => item.key === "users",
  );

  const facts: Array<[label: string, value: ReactNode, href?: string]> = [
    [copy.livePages, feed.livePages ?? copy.unavailable, "/admin/pages"],
    [
      copy.activeScripts,
      overview.scripts.total - overview.scripts.draftCount,
      "/admin/custom-code",
    ],
    [
      copy.activeTests,
      overview.splitTests.total - overview.splitTests.inactiveCount,
      "/admin/split-tests",
    ],
    [
      copy.mediaFiles,
      fillTemplate(copy.mediaDetail, {
        count: overview.media.total,
        size: formatSizeMb(overview.media.totalSizeBytes),
      }),
      "/admin/media",
    ],
  ];
  if (canSeeUsers) {
    facts.push([copy.people, overview.users.total, "/admin/users"]);
  }
  if (feed.lastBackupAt !== undefined) {
    facts.push([
      copy.lastBackup,
      feed.lastBackupAt
        ? dateTime(feed.lastBackupAt)
        : feed.backupKnown
          ? copy.noBackup
          : copy.unavailable,
    ]);
  }
  facts.push([copy.agents, feed.activeAgents ?? copy.unavailable]);

  return (
    <div
      className="flex w-full flex-col gap-6 px-4 py-6 md:px-8 xl:px-10"
      data-testid="panel-home"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1
          className="min-w-0 text-2xl font-semibold tracking-tight"
          data-testid="panel-greeting"
        >
          {formatGreeting(greeting, name)}
        </h1>
        <Link
          className={cn(buttonVariants({ variant: "go" }), "shrink-0")}
          href="/admin/pages/new"
        >
          <Plus aria-hidden className="size-4" />
          {copy.newPage}
        </Link>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-6">
          <Block testId="home-pending" title={copy.pendingTitle}>
            {feed.pending === null ? (
              <p className="text-muted-foreground text-sm">
                {copy.unavailable}
              </p>
            ) : pending.length === 0 ? (
              <div className="flex items-start gap-3">
                <CircleCheck
                  aria-hidden
                  className="text-brand mt-0.5 size-5 shrink-0"
                />
                <div>
                  <p className="font-medium">{copy.pendingEmpty}</p>
                  <p className="text-muted-foreground text-sm">
                    {copy.pendingEmptyDetail}
                  </p>
                </div>
              </div>
            ) : (
              <ul className="divide-border divide-y">
                {pending.slice(0, PENDING_LIMIT).map((item) => {
                  const Icon = item.kind === "page" ? FileText : Code2;
                  return (
                    <li
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]"
                      key={`${item.kind}:${item.id}`}
                    >
                      <Icon
                        aria-hidden
                        className="text-muted-foreground size-4"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.title}</div>
                        <div className="text-muted-foreground truncate text-xs">
                          {item.kind === "page"
                            ? copy.kindPage
                            : copy.kindScript}
                          {item.lastChange
                            ? `, ${dateTime(item.lastChange.at)}`
                            : null}
                        </div>
                      </div>
                      <div className="col-start-2 row-start-2 min-w-0 sm:col-auto sm:row-auto">
                        <StatePill
                          row={{
                            live: item.live,
                            pending: true,
                            agent: item.lastChange?.source === "MCP",
                          }}
                        />
                      </div>
                      <Link
                        aria-label={`${copy.review}: ${item.title}`}
                        className={cn(
                          buttonVariants({ variant: "outline" }),
                          "col-start-3 row-start-1 sm:col-auto sm:row-auto",
                        )}
                        href={editorPath(item)}
                      >
                        {copy.review}
                      </Link>
                    </li>
                  );
                })}
                {pending.length > PENDING_LIMIT ? (
                  <li className="text-muted-foreground pt-3 text-sm">
                    {fillTemplate(copy.pendingMore, {
                      count: pending.length - PENDING_LIMIT,
                    })}
                  </li>
                ) : null}
              </ul>
            )}
          </Block>

          {feed.recent === undefined ? null : (
            <Block
              action={
                <Link
                  className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
                  href="/admin/settings/logs"
                >
                  {copy.viewAll}
                </Link>
              }
              testId="home-recent"
              title={copy.recentTitle}
            >
              {feed.recent?.length ? (
                <ul className="grid gap-3">
                  {feed.recent.map((entry) => (
                    <li
                      className="flex min-w-0 items-baseline gap-3 text-sm"
                      key={entry.id}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "size-1.5 shrink-0 self-center rounded-full",
                          entry.source === "MCP"
                            ? "bg-agent"
                            : "bg-muted-foreground",
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">
                          {dictionary.logs.actionLabels[entry.action] ??
                            entry.action}
                        </span>{" "}
                        <span className="break-words">{entry.objectLabel}</span>
                        <span className="text-muted-foreground block text-xs">
                          {entry.actor.name === null
                            ? null
                            : `${
                                entry.source === "MCP"
                                  ? dictionary.common.list.viaAgent.replace(
                                      "{name}",
                                      () => entry.actor.name ?? "",
                                    )
                                  : entry.actor.name
                              }, `}
                          {dateTime(entry.createdAt)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-sm">
                  {feed.recent ? copy.recentEmpty : copy.unavailable}
                </p>
              )}
            </Block>
          )}
        </div>

        <Block testId="home-site" title={copy.siteTitle}>
          <dl className="divide-border divide-y text-sm">
            {facts.map(([label, value, href]) => (
              <div
                className="flex items-baseline justify-between gap-4 py-2.5"
                key={label}
              >
                <dt className="text-muted-foreground">
                  {href ? (
                    <Link
                      className="hover:text-foreground underline-offset-4 hover:underline"
                      href={href}
                    >
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                </dt>
                <dd className="text-right font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </Block>
      </div>
    </div>
  );
}
