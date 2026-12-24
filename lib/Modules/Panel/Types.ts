export type EffectiveRole = "MASTER" | "ADMIN" | "EDITOR";

// Home (site público) + 6 áreas de conteúdo e equipe.
export type PanelMenuKey =
  "home" | "panel" | "pages" | "media" | "scripts" | "splitTests" | "users";

/** Telas de `/admin/settings/*`: ficam no grupo Sistema do menu, fora de `MENU_ITEMS`. */
export type PanelSystemKey = "connections" | "logs" | "settings";

/** Qualquer linha de navegação do painel, de conteúdo ou de sistema. */
export type PanelNavItem = {
  key: PanelMenuKey | PanelSystemKey;
  href: string;
  labelKey: PanelMenuKey | PanelSystemKey;
  iconKey: string;
  roles: readonly EffectiveRole[];
};

export type PanelMenuItem = {
  key: PanelMenuKey;
  href: string;
  labelKey: PanelMenuKey;
  iconKey: string;
  roles: readonly EffectiveRole[];
};
