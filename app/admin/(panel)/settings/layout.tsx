import type { ReactNode } from "react";

import { requirePanelSession } from "@/lib/Modules/Panel/Authorization";

/**
 * Rolagem comum das telas do grupo Sistema sob `/admin/settings`. Conexões MCP e Registro são itens
 * do menu lateral; o menu de seções de Configurações vem de `SettingsFrame`. O papel é conferido em
 * cada página.
 */
export default async function SetupLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requirePanelSession();

  return (
    // `relative` prende aqui os textos `sr-only` dos campos; sem ele, criam uma segunda rolagem na página.
    <div
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto"
      data-testid="setup-shell"
    >
      {children}
    </div>
  );
}
