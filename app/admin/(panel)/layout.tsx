import type { Metadata } from "next";
import type { ReactNode } from "react";

import { BottomNav } from "@/components/Shared/BottomNav";
import { HoverLabel } from "@/components/Shared/HoverLabel";
import { ForbiddenView } from "@/components/Shared/PanelStub";
import { PanelCommonCopyProvider } from "@/components/Shared/PanelCommonCopy";
import { Sidebar } from "@/components/Shared/Sidebar";
import { GuidedTour } from "@/lib/Modules/Onboarding/Components/GuidedTour";
import { notificationsService } from "@/lib/Modules/Notifications/Service";
import { requirePanelSession } from "@/lib/Modules/Panel/Authorization";
import { toEffectiveRole } from "@/lib/Modules/Panel/Permissions";
import { getPanelDictionary } from "@/lib/i18n/panel";
import { env } from "@/lib/env";
import { settingsService } from "@/lib/Modules/Settings/Service";
import { formatSiteTitle } from "@/lib/Modules/Settings/title";

export async function generateMetadata(): Promise<Metadata> {
  try {
    const settings = await settingsService.getSettings();
    return { title: formatSiteTitle(settings.siteTitle, settings.tagline) };
  } catch {
    return { title: "Kastir" };
  }
}

/**
 * Casca de todas as telas de `/admin/(panel)`: Sidebar + conteúdo + BottomNav.
 *
 * A troca de navegação tem um só breakpoint, `lg` (1024px): dali em diante o menu lateral; abaixo,
 * a BottomNav, cujo "Mais" traz Configurações e conta. Seguem `lg` também o `pb-16` do `main`
 * (altura da BottomNav) e o cartão do GuidedTour. Os editores (`data-editor-screen`) não têm
 * navegação e dispensam essa reserva.
 */
export default async function PanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requirePanelSession();
  const dictionary = getPanelDictionary(env.PANEL_LANGUAGE);

  let role;
  try {
    role = toEffectiveRole(session.user);
  } catch {
    return (
      <div className="bg-canvas text-ink flex min-h-svh w-full flex-col">
        <ForbiddenView dictionary={dictionary} />
      </div>
    );
  }

  let initialUnreadCount = 0;
  let formatSettings;
  try {
    initialUnreadCount = await notificationsService.unreadCount(
      session.user.id,
    );
  } catch {
    // The panel shell remains usable if the optional notification read model is unavailable.
  }
  try {
    formatSettings = await settingsService.getSettings();
  } catch {
    formatSettings = undefined;
  }

  const account = {
    dictionary,
    initialUnreadCount,
    locale: env.PANEL_LANGUAGE,
    role,
    formatSettings: formatSettings
      ? {
          timezone: formatSettings.timezone,
          dateFormat: formatSettings.dateFormat,
          timeFormat: formatSettings.timeFormat,
          weekStartsOn: formatSettings.weekStartsOn,
        }
      : undefined,
    user: { name: session.user.name },
  };

  return (
    // h-svh + overflow-hidden: colunas do painel cabem na 1ª dobra (não crescem com o conteúdo).
    <div className="bg-canvas text-ink flex h-svh w-full overflow-hidden">
      <Sidebar {...account} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto pb-16 has-[[data-editor-screen]]:pb-0 lg:pb-0">
          <PanelCommonCopyProvider copy={dictionary.common}>
            {children}
          </PanelCommonCopyProvider>
        </main>
        <BottomNav account={account} dictionary={dictionary} role={role} />
        {role === "MASTER" ? <GuidedTour copy={dictionary.tour} /> : null}
      </div>
      <HoverLabel />
    </div>
  );
}
