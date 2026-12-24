"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { ListHeader } from "@/components/Shared/ListHeader";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  SETTINGS_SECTIONS,
  type SettingsSection,
} from "@/lib/Modules/Settings/sections";
import { cn } from "@/lib/utils";

const sectionHref = (section: SettingsSection | "backup") =>
  section === "backup"
    ? "/admin/settings/backup"
    : `/admin/settings/general?section=${section}`;

/**
 * Moldura de Configurações: título, menu de seções e a seção aberta. As quatro primeiras dividem um
 * formulário e trocam sem recarregar (`onSelect`); Backup é outra rota e age na hora, fora dele.
 */
export function SettingsFrame({
  active,
  children,
  copy,
  onSelect,
}: {
  active: SettingsSection | "backup";
  children: ReactNode;
  copy: PanelDictionary["settings"];
  onSelect?: (section: SettingsSection) => void;
}) {
  return (
    <div className="flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 md:px-8">
      <ListHeader title={copy.title} />
      <div className="grid flex-1 content-start items-start gap-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-10">
        <nav
          aria-label={copy.sectionsLabel}
          className="-mx-1 flex flex-wrap gap-1 p-1 md:sticky md:top-6 md:flex-col"
          data-testid="settings-nav"
        >
          {([...SETTINGS_SECTIONS, "backup"] as const).map((section) => (
            <Link
              aria-current={section === active ? "page" : undefined}
              className={cn(
                "focus-visible:ring-ring/50 shrink-0 rounded-lg px-3 py-1.5 text-sm outline-none focus-visible:ring-2",
                section === active
                  ? "bg-muted text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground",
              )}
              href={sectionHref(section)}
              key={section}
              onClick={(event) => {
                if (!onSelect || section === "backup") return;
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                window.history.replaceState(null, "", sectionHref(section));
                onSelect(section);
              }}
            >
              {copy.sections[section]}
            </Link>
          ))}
        </nav>
        <section className="grid min-w-0 gap-5">
          <h2 className="text-lg font-semibold">{copy.sections[active]}</h2>
          {children}
        </section>
      </div>
    </div>
  );
}
