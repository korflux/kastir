import { requirePanelAccess } from "@/lib/Modules/Panel/Authorization";
import { getPanelDictionary } from "@/lib/i18n/panel";
import { env } from "@/lib/env";
import { McpWorkspace } from "@/lib/Modules/Mcp/Components/McpWorkspace";
import { getSettingsArea } from "@/lib/Modules/Settings/nav";
import { settingsService } from "@/lib/Modules/Settings/Service";
import { getMcpResourceUrl } from "@/lib/Modules/Mcp/Scopes";

/** Agentes (conexões MCP), aberto também ao Editor. */
export default async function SetupConnectionsPage() {
  const { role } = await requirePanelAccess("/admin/settings/connections");

  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);
  const settings = await settingsService.getSettings();

  return (
    <McpWorkspace
      area={getSettingsArea(role, dictionary)}
      dictionary={dictionary.mcpConnections}
      endpoint={getMcpResourceUrl(env.BETTER_AUTH_URL)}
      formatSettings={{
        timezone: settings.timezone,
        dateFormat: settings.dateFormat,
        timeFormat: settings.timeFormat,
      }}
      locale={env.PANEL_LANGUAGE}
      scopeLabels={dictionary.mcpConsent.scopes}
    />
  );
}
