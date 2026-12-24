import { UsersWorkspace } from "@/lib/Modules/Users/Components/UsersWorkspace";
import { requirePanelAccess } from "@/lib/Modules/Panel/Authorization";
import { env } from "@/lib/env";
import { getPanelDictionary } from "@/lib/i18n/panel";
import { getSettingsArea } from "@/lib/Modules/Settings/nav";
import { settingsService } from "@/lib/Modules/Settings/Service";

/** Equipe (`/admin/users`), dentro de Configurações e restrita a administradores. */
export default async function UsersPage() {
  const { session, role } = await requirePanelAccess("/admin/users");
  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);
  const settings = await settingsService.getSettings();

  return (
    <div
      data-tour-anchor="tour-users"
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto"
    >
      <UsersWorkspace
        actorId={session.user.id}
        actorRole={role}
        area={getSettingsArea(role, dictionary)}
        dictionary={dictionary.users}
        formatSettings={{
          timezone: settings.timezone,
          dateFormat: settings.dateFormat,
          timeFormat: settings.timeFormat,
        }}
        locale={env.PANEL_LANGUAGE}
      />
    </div>
  );
}
