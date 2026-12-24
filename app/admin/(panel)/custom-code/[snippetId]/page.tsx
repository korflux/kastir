import { CustomCodeWorkspace } from "@/lib/Modules/CustomCode/Components/CustomCodeWorkspace";
import {
  canBulkMutate,
  requirePanelAccess,
} from "@/lib/Modules/Panel/Authorization";
import { settingsService } from "@/lib/Modules/Settings/Service";
import { env } from "@/lib/env";
import { getPanelDictionary } from "@/lib/i18n/panel";

export default async function CustomCodeEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ snippetId: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const { role } = await requirePanelAccess("/admin/custom-code");
  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);
  const [{ snippetId }, { view }] = await Promise.all([params, searchParams]);
  // Retenção e formatos de data do site: o bloco Versões mostra "X de <limite>" e datas no
  // fuso e formato configurados, como as listagens. Só esses campos seguem ao cliente.
  const settings = await settingsService.getSettings();
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <CustomCodeWorkspace
        bulkDictionary={dictionary.bulk}
        canBulk={canBulkMutate(role)}
        dictionary={dictionary.customCode}
        formatSettings={{
          timezone: settings.timezone,
          dateFormat: settings.dateFormat,
          timeFormat: settings.timeFormat,
          weekStartsOn: settings.weekStartsOn,
        }}
        initialMode={view === "page" ? "page" : "code"}
        locale={env.PANEL_LANGUAGE}
        revisionRetentionLimit={settings.revisionRetentionLimit}
        revisions={dictionary.revisions}
        snippetId={snippetId}
        viewer={dictionary.pages.viewer}
      />
    </div>
  );
}
