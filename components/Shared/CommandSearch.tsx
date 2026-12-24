"use client";

/**
 * Busca do painel (Ctrl K ou o item "Buscar" do menu): vai a uma tela, a uma página ou cria uma.
 * As telas são as que o papel já enxerga no menu; as páginas vêm da listagem do painel, pedida a
 * cada abertura. O campo é um `combobox` com a lista ao lado: setas escolhem, Enter abre.
 */

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { FileText, Plus, Search } from "lucide-react";

import { PanelIcon } from "@/components/Shared/PanelIcons";
import { sideRowClass } from "@/components/Shared/sideRow";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { PanelNavItem } from "@/lib/Modules/Panel/Types";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { requestJson } from "@/lib/requestJson";
import { cn } from "@/lib/utils";

const MAX_PAGES = 8;

type PageHit = { id: string; title: string; slug: string };

/** Compara sem acento nem maiúsculas: "inicio" encontra "Início". */
export function searchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function CommandSearch({
  collapsed,
  dictionary,
  items,
}: {
  collapsed: boolean;
  dictionary: PanelDictionary;
  items: readonly PanelNavItem[];
}) {
  const router = useRouter();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [pages, setPages] = useState<PageHit[]>([]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.key.toLowerCase() !== "k") return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey)
        return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    let current = true;
    // Sem as páginas a busca ainda leva às telas, então a falha não vira aviso.
    requestJson<{ pages: PageHit[] }>("/api/admin/pages")
      .then((result) => {
        if (current) setPages(result.pages);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [open]);

  const needle = searchText(query.trim());
  const matches = (text: string) => searchText(text).includes(needle);
  const options = [
    ...items
      .map((item) => ({
        key: item.key,
        href: item.href,
        label: dictionary.menu[item.labelKey],
        detail: "",
        icon: <PanelIcon className="size-4 shrink-0" iconKey={item.iconKey} />,
      }))
      .filter((option) => matches(option.label)),
    ...[
      {
        key: "new-page",
        href: "/admin/pages/new",
        label: dictionary.pages.newPage,
        detail: "",
        icon: <Plus aria-hidden className="size-4 shrink-0" />,
      },
    ].filter((option) => matches(option.label)),
    ...pages
      .filter((page) => matches(`${page.title} /${page.slug}`))
      .slice(0, MAX_PAGES)
      .map((page) => ({
        key: page.id,
        href: `/admin/pages/${page.id}`,
        label: page.title,
        detail: `/${page.slug}`,
        icon: <FileText aria-hidden className="size-4 shrink-0" />,
      })),
  ];
  const active = Math.min(activeIndex, options.length - 1);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    setQuery("");
    setActiveIndex(0);
  }

  function choose(href: string) {
    handleOpenChange(false);
    router.push(href);
  }

  function onInputKeyDown(event: React.KeyboardEvent) {
    if (!options.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((active + step + options.length) % options.length);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      choose(options[active].href);
    }
  }

  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label={dictionary.shell.search}
        className={cn(
          sideRowClass({ collapsed }),
          !collapsed && "border-border border",
        )}
        title={collapsed ? `${dictionary.shell.search} (Ctrl K)` : undefined}
        type="button"
        onClick={() => setOpen(true)}
      >
        <Search aria-hidden className="size-4 shrink-0" />
        {collapsed ? null : (
          <>
            <span className="flex-1 text-left">{dictionary.shell.search}</span>
            <kbd className="font-mono text-[11px] opacity-70">Ctrl K</kbd>
          </>
        )}
      </button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className="top-[12vh] translate-y-0 gap-2 p-2 sm:max-w-lg"
          showCloseButton={false}
        >
          <DialogTitle className="sr-only">
            {dictionary.shell.search}
          </DialogTitle>
          <input
            aria-activedescendant={
              options.length ? `${listId}-${active}` : undefined
            }
            aria-controls={listId}
            aria-expanded
            aria-label={dictionary.shell.searchPlaceholder}
            autoComplete="off"
            autoFocus
            className="placeholder:text-muted-foreground h-10 w-full bg-transparent px-3 text-base outline-none"
            name="panel-search"
            placeholder={dictionary.shell.searchPlaceholder}
            role="combobox"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={onInputKeyDown}
          />
          <ul
            aria-label={dictionary.shell.search}
            className="border-border max-h-[50vh] overflow-y-auto border-t pt-2"
            id={listId}
            role="listbox"
          >
            {options.map((option, index) => (
              <li
                aria-selected={index === active}
                className={cn(
                  "text-muted-foreground flex h-9 cursor-pointer items-center gap-3 rounded-lg px-3",
                  index === active && "bg-muted text-foreground",
                )}
                id={`${listId}-${index}`}
                key={option.key}
                ref={(element) => {
                  if (index === active)
                    element?.scrollIntoView?.({ block: "nearest" });
                }}
                role="option"
                onClick={() => choose(option.href)}
                onMouseMove={() => setActiveIndex(index)}
              >
                {option.icon}
                <span className="truncate">{option.label}</span>
                <span className="ml-auto truncate font-mono text-xs opacity-70">
                  {option.detail}
                </span>
              </li>
            ))}
          </ul>
          {options.length ? null : (
            <p
              className="text-muted-foreground px-3 pb-3 text-center"
              role="status"
            >
              {dictionary.shell.searchEmpty}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
