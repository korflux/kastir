import { requirePanelAccess } from "@/lib/Modules/Panel/Authorization";
import { env } from "@/lib/env";
import { getPanelDictionary } from "@/lib/i18n/panel";
import { BackupWorkspace } from "@/lib/Modules/Backup/Components/BackupWorkspace";
import { backupService } from "@/lib/Modules/Backup/Service";
import { SettingsFrame } from "@/lib/Modules/Settings/Components/SettingsFrame";
import { settingsService } from "@/lib/Modules/Settings/Service";

/** Backup: última seção de Configurações, em rota própria. */
export default async function SetupBackupPage() {
  await requirePanelAccess("/admin/settings/backup");
  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);
  const [snapshots, schedule, settings] = await Promise.all([
    backupService.listSnapshots(),
    backupService.getAutoSchedule(),
    settingsService.getSettings(),
  ]);

  return (
    <SettingsFrame active="backup" copy={dictionary.settings}>
      <BackupWorkspace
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
    </SettingsFrame>
  );
}
