import { HomeView } from "@/lib/Modules/Home/Components/HomeView";
import { getHomeFeed, getPanelOverview } from "@/lib/Modules/Home/Service";
import { requirePanelSession } from "@/lib/Modules/Panel/Authorization";
import { toEffectiveRole } from "@/lib/Modules/Panel/Permissions";
import { settingsService } from "@/lib/Modules/Settings/Service";
import { env } from "@/lib/env";
import { getPanelDictionary } from "@/lib/i18n/panel";

/** Início do painel; o papel da sessão decide no servidor o que é lido e mostrado. */
export default async function AdminPage() {
  const session = await requirePanelSession();
  const role = toEffectiveRole(session.user);
  const [overview, feed, settings] = await Promise.all([
    getPanelOverview(role),
    getHomeFeed(session.user.id, role),
    settingsService.getSettings(),
  ]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <HomeView
        dictionary={getPanelDictionary(env.PANEL_LANGUAGE)}
        feed={feed}
        formatSettings={{
          timezone: settings.timezone,
          dateFormat: settings.dateFormat,
          timeFormat: settings.timeFormat,
        }}
        locale={env.PANEL_LANGUAGE}
        name={session.user.name}
        overview={overview}
        role={role}
      />
    </div>
  );
}
