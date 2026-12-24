"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  AccountMenu,
  type AccountMenuProps,
} from "@/components/Shared/AccountMenu";
import { BrandLogo } from "@/components/Shared/BrandLogo";
import { CommandSearch } from "@/components/Shared/CommandSearch";
import { PanelIcon } from "@/components/Shared/PanelIcons";
import { sideRowClass } from "@/components/Shared/sideRow";
import { useMenuVisibility } from "@/components/Shared/useMenuVisibility";
import {
  groupSideNav,
  isEditorPath,
  isSettingsAreaPath,
  settingsEntry,
  sideNavKeyForPath,
} from "@/lib/Modules/Panel/Permissions";
import type { PanelNavItem } from "@/lib/Modules/Panel/Types";
import { tourAnchorId } from "@/lib/Modules/Onboarding/tourAnchors";

/**
 * Menu lateral do painel, de `lg` (1024px) em diante; abaixo disso a `BottomNav` assume.
 *
 * Marca, conteúdo do site e, no rodapé, uma entrada só para Configurações (que abriga Equipe,
 * Agentes e Registro, ver `SettingsFrame`) e a conta. Nos editores de página e script o menu sai da
 * tela; a busca (Ctrl K) mora aqui e continua valendo.
 *
 * A preferência "Personalizar menu" só esconde o item daqui: a URL direta continua valendo e quem
 * autoriza é o servidor (`Panel/Policy.ts`).
 */
export function Sidebar(props: AccountMenuProps) {
  const { dictionary, role } = props;
  const pathname = usePathname();
  const { hiddenKeys } = useMenuVisibility();
  const { content, system } = groupSideNav(role, hiddenKeys);
  const search = (
    <CommandSearch dictionary={dictionary} items={[...content, ...system]} />
  );
  if (isEditorPath(pathname)) return search;

  const inSettings = isSettingsAreaPath(pathname);
  const activeKey = inSettings ? undefined : sideNavKeyForPath(pathname);
  const settings = settingsEntry(role);

  const renderItem = (item: PanelNavItem, active: boolean) => (
    <Link
      aria-current={active ? "page" : undefined}
      className={sideRowClass({ active })}
      data-tour-anchor={tourAnchorId(item.key)}
      data-tour-anchor-proxy={
        item === settings
          ? system.map(({ key }) => tourAnchorId(key)).join(" ")
          : undefined
      }
      href={item.href}
      key={item.key}
    >
      <PanelIcon className="size-4 shrink-0" iconKey={item.iconKey} />
      <span>{dictionary.menu[item.labelKey]}</span>
    </Link>
  );

  return (
    <aside
      className="bg-canvas border-border hidden h-svh w-[204px] shrink-0 flex-col gap-3 border-r p-2.5 lg:flex"
      data-testid="panel-sidebar"
    >
      {search}
      <Link
        aria-label={dictionary.shell.brand}
        className="flex h-11 shrink-0 items-center px-3"
        href="/admin"
      >
        <BrandLogo className="h-6 w-[89px]" kind="logo" priority />
      </Link>
      <nav
        aria-label={dictionary.shell.panel}
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto"
        data-testid="panel-side-nav"
      >
        {content.map((item) => renderItem(item, activeKey === item.key))}
        <span className="flex-1" />
        {settings ? renderItem(settings, inSettings) : null}
      </nav>
      <div className="border-border border-t pt-2">
        <AccountMenu {...props} />
      </div>
    </aside>
  );
}
