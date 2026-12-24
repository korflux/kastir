"use client";

import { CustomCodeEditor } from "@/lib/Modules/CustomCode/Components/CustomCodeEditor";
import { CustomCodeList } from "@/lib/Modules/CustomCode/Components/CustomCodeList";
import type { CustomCodeCopy } from "@/lib/Modules/CustomCode/Components/CustomCodeTypes";
import type { PanelFormatSettings } from "@/lib/Modules/Settings/format";
import type { PanelDictionary } from "@/lib/i18n/panel";

/**
 * Compõe a tela de Código customizado sem misturar a listagem com o fluxo de edição.
 * `revisionRetentionLimit`, `formatSettings` e `locale` só servem ao editor (contador do
 * histórico de versões e formato de data e hora); a listagem ignora.
 */
export function CustomCodeWorkspace({
  canBulk,
  bulkDictionary,
  dictionary,
  revisions,
  snippetId,
  revisionRetentionLimit,
  formatSettings,
  initialMode,
  locale,
  viewer,
}: {
  canBulk: boolean;
  bulkDictionary: PanelDictionary["bulk"];
  dictionary: CustomCodeCopy;
  revisions: PanelDictionary["revisions"];
  snippetId?: string;
  revisionRetentionLimit?: number;
  formatSettings?: PanelFormatSettings;
  /** Abre o editor já no teste numa página. */
  initialMode?: "code" | "page";
  locale?: string;
  /** Textos da prévia; obrigatórios com `snippetId`. */
  viewer?: PanelDictionary["pages"]["viewer"];
}) {
  return snippetId && viewer ? (
    <CustomCodeEditor
      dictionary={dictionary}
      formatSettings={formatSettings}
      initialMode={initialMode}
      locale={locale}
      revisionRetentionLimit={revisionRetentionLimit}
      revisions={revisions}
      snippetId={snippetId}
      viewer={viewer}
    />
  ) : (
    <CustomCodeList
      bulkDictionary={bulkDictionary}
      canBulk={canBulk}
      dictionary={dictionary}
    />
  );
}
