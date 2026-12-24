import type { ReactNode } from "react";

import { requirePanelSession } from "@/lib/Modules/Panel/Authorization";

/**
 * Rolagem comum das telas sob `/admin/settings`. O menu interno vem de `SettingsFrame`, que Equipe
 * (`/admin/users`) também usa. O papel é conferido em cada página.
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
