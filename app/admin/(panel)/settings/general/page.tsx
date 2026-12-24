import { requirePanelAccess } from "@/lib/Modules/Panel/Authorization";
import { env } from "@/lib/env";
import { getPanelDictionary } from "@/lib/i18n/panel";
import { parseSettingsSection } from "@/lib/Modules/Settings/sections";
import { getSettingsArea } from "@/lib/Modules/Settings/nav";
import { settingsService } from "@/lib/Modules/Settings/Service";
import { SettingsWorkspace } from "@/lib/Modules/Settings/Components/SettingsWorkspace";

/** Configurações do site; `?section=` escolhe a seção aberta. */
export default async function SetupGeneralPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string | string[] }>;
}) {
  const { role } = await requirePanelAccess("/admin/settings/general");
  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);
  const { section } = await searchParams;
  const [settings, options] = await Promise.all([
    settingsService.getSettings(),
    settingsService.listOptions(),
  ]);

  return (
    <SettingsWorkspace
      area={getSettingsArea(role, dictionary)}
      copy={dictionary.settings}
      initialSection={parseSettingsSection(section)}
      initialSettings={settings}
      options={options}
    />
  );
}
