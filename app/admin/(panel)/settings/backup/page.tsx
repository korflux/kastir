import { requirePanelAccess } from "@/lib/Modules/Panel/Authorization";
import { env } from "@/lib/env";
import { getPanelDictionary } from "@/lib/i18n/panel";
import { BackupWorkspace } from "@/lib/Modules/Backup/Components/BackupWorkspace";
import { backupService } from "@/lib/Modules/Backup/Service";
import { getSettingsArea } from "@/lib/Modules/Settings/nav";
import { settingsService } from "@/lib/Modules/Settings/Service";

/** Backup: última seção de Configurações, em rota própria. */
export default async function SetupBackupPage() {
  const { role } = await requirePanelAccess("/admin/settings/backup");
  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);
  const [snapshots, schedule, settings] = await Promise.all([
    backupService.listSnapshots(),
    backupService.getAutoSchedule(),
    settingsService.getSettings(),
  ]);

  return (
    <BackupWorkspace
      area={getSettingsArea(role, dictionary)}
      copy={dictionary.backup}
      formatSettings={{
        timezone: settings.timezone,
        dateFormat: settings.dateFormat,
        timeFormat: settings.timeFormat,
      }}
      initialSchedule={schedule}
      initialSnapshots={snapshots}
      locale={env.PANEL_LANGUAGE}
    />
  );
}
