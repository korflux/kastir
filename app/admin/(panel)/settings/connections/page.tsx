import { requirePanelAccess } from "@/lib/Modules/Panel/Authorization";
import { getPanelDictionary } from "@/lib/i18n/panel";
import { env } from "@/lib/env";
import { McpWorkspace } from "@/lib/Modules/Mcp/Components/McpWorkspace";
import { settingsService } from "@/lib/Modules/Settings/Service";
import { getMcpResourceUrl } from "@/lib/Modules/Mcp/Scopes";

/** Conexões MCP: item próprio do menu, aberto também ao Editor. */
export default async function SetupConnectionsPage() {
  await requirePanelAccess("/admin/settings/connections");

  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);
  const settings = await settingsService.getSettings();

  return (
    <McpWorkspace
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
