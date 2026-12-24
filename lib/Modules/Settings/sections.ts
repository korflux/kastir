/** Seções do formulário de Configurações, na ordem do menu. Backup fica fora: é outra rota. */
export const SETTINGS_SECTIONS = [
  "site",
  "search",
  "language",
  "publishing",
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** Seção pedida em `?section=`; valor ausente ou desconhecido abre a primeira. */
export function parseSettingsSection(value: unknown): SettingsSection {
  return SETTINGS_SECTIONS.find((section) => section === value) ?? "site";
}
