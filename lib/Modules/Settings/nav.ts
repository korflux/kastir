/**
 * Navegação da área de Configurações: as seções do site e, depois de um divisor, Equipe, Agentes e
 * Registro. Uma entrada só no menu lateral leva a todas elas.
 */
import {
  visibleMenuItems,
  visibleSystemItems,
} from "@/lib/Modules/Panel/Permissions";
import type { EffectiveRole } from "@/lib/Modules/Panel/Types";
import {
  SETTINGS_SECTIONS,
  type SettingsSection,
} from "@/lib/Modules/Settings/sections";
import type { PanelDictionary } from "@/lib/i18n/panel";

export type SettingsAreaKey =
  SettingsSection | "backup" | "users" | "connections" | "logs";

export type SettingsNavItem = {
  key: SettingsAreaKey;
  href: string;
  label: string;
  /** Abre o segundo grupo: linha divisória antes do item. */
  startsGroup?: boolean;
};

/** O que `SettingsFrame` precisa para desenhar a área; montado no servidor, em cada página. */
export type SettingsArea = {
  title: string;
  navLabel: string;
  items: SettingsNavItem[];
};

export const settingsSectionHref = (section: SettingsSection) =>
  `/admin/settings/general?section=${section}`;

/** Itens que o papel enxerga; o Editor só tem Agentes. */
export function getSettingsArea(
  role: EffectiveRole,
  dictionary: PanelDictionary,
): SettingsArea {
  const { menu, settings } = dictionary;
  const system = visibleSystemItems(role);
  const has = (key: string) => system.some((item) => item.key === key);
  const site: SettingsNavItem[] = has("settings")
    ? [
        ...SETTINGS_SECTIONS.map((key) => ({
          key,
          href: settingsSectionHref(key),
          label: settings.sections[key],
        })),
        {
          key: "backup" as const,
          href: "/admin/settings/backup",
          label: settings.sections.backup,
        },
      ]
    : [];
  const access: SettingsNavItem[] = [
    ...(visibleMenuItems(role).some((item) => item.key === "users")
      ? [{ key: "users" as const, href: "/admin/users", label: menu.users }]
      : []),
    ...(["connections", "logs"] as const).filter(has).map((key) => ({
      key,
      href: `/admin/settings/${key}`,
      label: menu[key],
    })),
  ];
  return {
    title: settings.title,
    navLabel: settings.sectionsLabel,
    items: [
      ...site,
      ...access.map((item, index) => ({
        ...item,
        startsGroup: index === 0 && site.length > 0,
      })),
    ],
  };
}
