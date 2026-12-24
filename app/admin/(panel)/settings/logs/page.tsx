import { LogsWorkspace } from "@/lib/Modules/Logs/Components/LogsWorkspace";
import { requirePanelAccess } from "@/lib/Modules/Panel/Authorization";
import { env } from "@/lib/env";
import { getPanelDictionary } from "@/lib/i18n/panel";
import { logsService } from "@/lib/Modules/Logs/Service";
import { getSettingsArea } from "@/lib/Modules/Settings/nav";
import { LOG_SOURCES } from "@/lib/Modules/Logs/Types";
import { settingsService } from "@/lib/Modules/Settings/Service";

/** Registro, dentro de Configurações, só para administradores. */
export default async function SetupLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string; user?: string }>;
}) {
  const { session, role } = await requirePanelAccess("/admin/settings/logs");
  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);
  // "Ver no Registro", na lista de agentes, chega com a origem e a pessoa no endereço.
  const { source, user } = await searchParams;
  const initialFilters = {
    source: LOG_SOURCES.find((value) => value === source),
    userId:
      typeof user === "string" && user.length > 0 && user.length <= 191
        ? user
        : undefined,
  };
  const [initialData, settings] = await Promise.all([
    logsService.listLogs(session.user.id, {
      page: 1,
      pageSize: 50,
      ...initialFilters,
    }),
    settingsService.getSettings(),
  ]);

  return (
    <div data-tour-anchor="tour-logs" className="min-h-0 flex-1">
      <LogsWorkspace
        area={getSettingsArea(role, dictionary)}
        copy={dictionary.logs}
        formatSettings={{
          timezone: settings.timezone,
          dateFormat: settings.dateFormat,
          timeFormat: settings.timeFormat,
          weekStartsOn: settings.weekStartsOn,
        }}
        initialData={initialData}
        initialFilters={initialFilters}
        locale={env.PANEL_LANGUAGE}
      />
    </div>
  );
}
