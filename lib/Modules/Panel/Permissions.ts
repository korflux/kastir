import type {
  EffectiveRole,
  PanelMenuItem,
  PanelNavItem,
} from "@/lib/Modules/Panel/Types";

export type { EffectiveRole, PanelMenuItem } from "@/lib/Modules/Panel/Types";

// Home (= site público /, "Ver site") + 6 áreas. As telas de sistema ficam em SYSTEM_ITEMS.
export const MENU_ITEMS = [
  {
    key: "home",
    href: "/",
    labelKey: "home",
    iconKey: "home",
    roles: ["MASTER", "ADMIN", "EDITOR"],
  },
  {
    key: "panel",
    href: "/admin",
    labelKey: "panel",
    iconKey: "layoutDashboard",
    roles: ["MASTER", "ADMIN", "EDITOR"],
  },
  {
    key: "pages",
    href: "/admin/pages",
    labelKey: "pages",
    iconKey: "fileText",
    roles: ["MASTER", "ADMIN", "EDITOR"],
  },
  {
    key: "media",
    href: "/admin/media",
    labelKey: "media",
    iconKey: "image",
    roles: ["MASTER", "ADMIN", "EDITOR"],
  },
  {
    // EDITOR grava JS publicado — ver threat model em CUSTOM-CODE.md.
    key: "scripts",
    href: "/admin/custom-code",
    labelKey: "scripts",
    iconKey: "code2",
    roles: ["MASTER", "ADMIN", "EDITOR"],
  },
  {
    key: "splitTests",
    href: "/admin/split-tests",
    labelKey: "splitTests",
    iconKey: "gitBranch",
    roles: ["MASTER", "ADMIN", "EDITOR"],
  },
  {
    key: "users",
    href: "/admin/users",
    labelKey: "users",
    iconKey: "users",
    roles: ["MASTER", "ADMIN"],
  },
] as const satisfies readonly PanelMenuItem[];

/**
 * Telas de `/admin/settings/*` do grupo Sistema. Lista separada porque `MENU_ITEMS` também decide
 * autorização por rota; aqui é só o que aparece no menu. Os papéis repetem `SETUP_PATH_ACCESS`
 * (`Policy.ts`), que é quem autoriza no servidor; `panel-permissions.test.ts` prova que os dois
 * concordam.
 */
export const SYSTEM_ITEMS: readonly PanelNavItem[] = [
  {
    key: "connections",
    href: "/admin/settings/connections",
    labelKey: "connections",
    iconKey: "plug",
    roles: ["MASTER", "ADMIN", "EDITOR"],
  },
  {
    key: "logs",
    href: "/admin/settings/logs",
    labelKey: "logs",
    iconKey: "scrollText",
    roles: ["MASTER", "ADMIN"],
  },
  {
    key: "settings",
    href: "/admin/settings",
    labelKey: "settings",
    iconKey: "settings",
    roles: ["MASTER", "ADMIN"],
  },
];

// Home (site público) fica no rodapé do menu e no "Mais": não tira lugar do painel na barra.
export const PRIMARY_BOTTOM_NAV_KEYS = [
  "panel",
  "pages",
  "media",
  "scripts",
] as const;

export function toEffectiveRole(user: {
  role: unknown;
  isMaster?: boolean | null;
}): EffectiveRole {
  if (user.isMaster === true) {
    return "MASTER";
  }

  if (user.role === "ADMIN" || user.role === "EDITOR") {
    return user.role;
  }

  throw new Error("Invalid panel role");
}

export function visibleMenuItems(
  role: EffectiveRole,
): readonly PanelMenuItem[] {
  return MENU_ITEMS.filter((item) =>
    item.roles.some((allowedRole) => allowedRole === role),
  );
}

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }

  return pathname;
}

export function findMenuItemForPath(
  pathname: string,
): PanelMenuItem | undefined {
  const normalizedPath = normalizePath(pathname);

  return [...MENU_ITEMS]
    .filter((item) => {
      const href = normalizePath(item.href);
      // Home aponta pro site público — match exato, nunca prefixa rotas /admin.
      if (href === "/" || !href.startsWith("/admin")) {
        return normalizedPath === href;
      }
      return (
        normalizedPath === href ||
        (href !== "/admin" && normalizedPath.startsWith(`${href}/`))
      );
    })
    .sort((left, right) => right.href.length - left.href.length)[0];
}

export function partitionBottomNav(items: readonly PanelMenuItem[]): {
  primary: PanelMenuItem[];
  overflow: PanelMenuItem[];
} {
  const primaryKeys = new Set<string>(PRIMARY_BOTTOM_NAV_KEYS);

  return items.reduce(
    (partition, item) => {
      // Home = link pro site; bottom nav do painel não inclui.
      if (item.key === "home") return partition;
      partition[primaryKeys.has(item.key) ? "primary" : "overflow"].push(item);
      return partition;
    },
    { primary: [], overflow: [] } as {
      primary: PanelMenuItem[];
      overflow: PanelMenuItem[];
    },
  );
}

/** Itens de sistema que o papel enxerga. */
export function visibleSystemItems(
  role: EffectiveRole,
): readonly PanelNavItem[] {
  return SYSTEM_ITEMS.filter((item) => item.roles.includes(role));
}

/**
 * Conteúdo do site e telas do sistema. O menu lateral mostra o primeiro grupo e resume o segundo em
 * `settingsEntry`; a busca (Ctrl K) leva a todos. Equipe é item de `MENU_ITEMS`, mas vive em
 * Configurações, e por isso não some com "Personalizar menu". Home sai daqui: é o "Ver site".
 */
export function groupSideNav(
  role: EffectiveRole,
  hiddenKeys: readonly string[] = [],
): { content: PanelNavItem[]; system: PanelNavItem[] } {
  const menu = visibleMenuItems(role).filter(
    (item) =>
      item.key !== "home" &&
      (item.key === "users" || !hiddenKeys.includes(item.key)),
  );
  const [connections, ...rest] = visibleSystemItems(role);
  return {
    content: menu.filter((item) => item.key !== "users"),
    system: [
      ...(connections ? [connections] : []),
      ...menu.filter((item) => item.key === "users"),
      ...rest,
    ],
  };
}

/** Item ativo do menu, incluindo as telas de sistema (prefixo mais longo vence). */
export function sideNavKeyForPath(
  pathname: string,
): PanelNavItem["key"] | undefined {
  const path = normalizePath(pathname);
  const system = [...SYSTEM_ITEMS]
    .filter((item) => path === item.href || path.startsWith(`${item.href}/`))
    .sort((left, right) => right.href.length - left.href.length)[0];
  return system?.key ?? findMenuItemForPath(path)?.key;
}

/**
 * Entrada única das telas do sistema no menu: Configurações para quem a acessa; para o Editor, a
 * própria tela de Agentes, a única que ele tem.
 */
export function settingsEntry(role: EffectiveRole): PanelNavItem | undefined {
  const system = visibleSystemItems(role);
  return system.find((item) => item.key === "settings") ?? system[0];
}

/** Telas que dividem o menu interno de Configurações: Equipe e tudo em `/admin/settings`. */
export function isSettingsAreaPath(pathname: string): boolean {
  return /^\/admin\/(users|settings)(\/|$)/.test(pathname);
}

/** Editor de página ou script: a navegação do painel sai da tela para dar lugar ao conteúdo. */
export function isEditorPath(pathname: string): boolean {
  return /^\/admin\/(pages|custom-code)\/[^/]+/.test(pathname);
}
