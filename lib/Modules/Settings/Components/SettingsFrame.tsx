"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import {
  settingsSectionHref,
  type SettingsArea,
  type SettingsAreaKey,
} from "@/lib/Modules/Settings/nav";
import {
  SETTINGS_SECTIONS,
  type SettingsSection,
} from "@/lib/Modules/Settings/sections";
import { cn } from "@/lib/utils";

/**
 * Moldura da área de Configurações: menu à esquerda, título da tela e a ação dela à direita.
 *
 * Site, Buscadores, Idioma e Publicação dividem um formulário e trocam sem recarregar (`onSelect`);
 * os demais itens são rotas. Com um item só (Editor) o menu não aparece. Sem `area` (testes de
 * componente isolado) sobra o título.
 */
export function SettingsFrame({
  action,
  active,
  area,
  children,
  onSelect,
  title,
}: {
  action?: ReactNode;
  active: SettingsAreaKey;
  area?: SettingsArea;
  children: ReactNode;
  onSelect?: (section: SettingsSection) => void;
  /** Nome da tela; por padrão, o rótulo do item ativo do menu. */
  title?: string;
}) {
  const items = area?.items ?? [];
  const showNav = items.length > 1;
  const heading = title ?? items.find((item) => item.key === active)?.label;
  const Heading = showNav ? "h2" : "h1";
  return (
    <div className="flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 md:px-8">
      {showNav ? (
        <h1 className="text-2xl font-semibold tracking-tight">{area?.title}</h1>
      ) : null}
      <div
        className={cn(
          "grid flex-1 content-start items-start gap-6",
          showNav && "md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10",
        )}
      >
        {showNav ? (
          <nav
            aria-label={area?.navLabel}
            className="-mx-1 flex gap-1 overflow-x-auto p-1 md:sticky md:top-6 md:flex-col"
            data-testid="settings-nav"
          >
            {items.map((item) => (
              <div className="contents" key={item.key}>
                {item.startsGroup ? (
                  <hr className="border-border mx-3 my-2 max-md:hidden" />
                ) : null}
                <Link
                  aria-current={item.key === active ? "page" : undefined}
                  className={cn(
                    "focus-visible:ring-ring/50 shrink-0 rounded-lg px-3 py-1.5 text-sm outline-none focus-visible:ring-2 max-md:py-2.5",
                    item.key === active
                      ? "bg-muted text-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  href={item.href}
                  onClick={(event) => {
                    const section = SETTINGS_SECTIONS.find(
                      (key) => key === item.key,
                    );
                    if (!onSelect || !section) return;
                    if (event.ctrlKey || event.metaKey || event.shiftKey)
                      return;
                    event.preventDefault();
                    window.history.replaceState(
                      null,
                      "",
                      settingsSectionHref(section),
                    );
                    onSelect(section);
                  }}
                >
                  {item.label}
                </Link>
              </div>
            ))}
          </nav>
        ) : null}
        <section className="grid min-w-0 gap-4">
          <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
            <Heading
              className={cn(
                "font-semibold",
                showNav ? "text-lg" : "text-2xl tracking-tight",
              )}
            >
              {heading}
            </Heading>
            {action ? (
              <div className="flex items-center gap-1">{action}</div>
            ) : null}
          </div>
          {children}
        </section>
      </div>
    </div>
  );
}
