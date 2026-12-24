"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  AccountMenu,
  type AccountMenuProps,
} from "@/components/Shared/AccountMenu";
import { BrandLogo } from "@/components/Shared/BrandLogo";
import { CommandSearch } from "@/components/Shared/CommandSearch";
import { PanelFooter } from "@/components/Shared/PanelFooter";
import { PanelIcon } from "@/components/Shared/PanelIcons";
import { sideRowClass } from "@/components/Shared/sideRow";
import { useMenuVisibility } from "@/components/Shared/useMenuVisibility";
import {
  groupSideNav,
  isEditorPath,
  sideNavKeyForPath,
} from "@/lib/Modules/Panel/Permissions";
import type { PanelNavItem } from "@/lib/Modules/Panel/Types";
import { tourAnchorId } from "@/lib/Modules/Onboarding/tourAnchors";
import { cn } from "@/lib/utils";

/**
 * Menu lateral do painel, de `lg` (1024px) em diante; abaixo disso a `BottomNav` assume.
 *
 * De cima para baixo: marca, busca (Ctrl K), conteúdo do site, grupo Sistema e o rodapé da conta
 * (`AccountMenu`) com a versão instalada. Nos editores ele recolhe para uma coluna de ícones, com o
 * nome em `title`/`aria-label`, para o código e a página ficarem com a largura.
 *
 * A preferência "Personalizar menu" só esconde o item daqui: a URL direta continua valendo e quem
 * autoriza é o servidor (`Panel/Policy.ts`).
 */
export function Sidebar(props: AccountMenuProps) {
  const { dictionary, role } = props;
  const pathname = usePathname();
  const { hiddenKeys } = useMenuVisibility();
  const collapsed = isEditorPath(pathname);
  const activeKey = sideNavKeyForPath(pathname);
  const { content, system } = groupSideNav(role, hiddenKeys);

  const renderItem = (item: PanelNavItem) => {
    const active = activeKey === item.key;
    const label = dictionary.menu[item.labelKey];
    return (
      <Link
        aria-current={active ? "page" : undefined}
        aria-label={label}
        className={sideRowClass({ active, collapsed })}
        data-tour-anchor={tourAnchorId(item.key)}
        href={item.href}
        key={item.key}
        title={collapsed ? label : undefined}
      >
        <PanelIcon className="size-4 shrink-0" iconKey={item.iconKey} />
        {collapsed ? null : <span>{label}</span>}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        "bg-canvas border-border hidden h-svh shrink-0 flex-col gap-3 border-r p-2.5 lg:flex",
        collapsed ? "w-[62px]" : "w-[216px]",
      )}
      data-testid="panel-sidebar"
    >
      <Link
        aria-label={dictionary.shell.brand}
        className={cn(
          "flex h-11 shrink-0 items-center",
          collapsed ? "justify-center" : "px-3",
        )}
        href="/admin"
      >
        <BrandLogo
          className={collapsed ? "h-6 w-5" : "h-6 w-[89px]"}
          kind={collapsed ? "symbol" : "logo"}
          priority
        />
      </Link>
      <CommandSearch
        collapsed={collapsed}
        dictionary={dictionary}
        items={[...content, ...system]}
      />
      <nav
        aria-label={dictionary.shell.panel}
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto"
        data-testid="panel-side-nav"
      >
        {content.map(renderItem)}
        {collapsed ? (
          <hr className="border-border my-2" />
        ) : (
          <p className="text-muted-foreground px-3 pt-4 pb-1 text-xs">
            {dictionary.shell.system}
          </p>
        )}
        {system.map(renderItem)}
      </nav>
      <AccountMenu {...props} collapsed={collapsed} />
      {collapsed ? null : <PanelFooter dictionary={dictionary} />}
    </aside>
  );
}
