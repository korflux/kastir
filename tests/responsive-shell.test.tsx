import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import PanelLayout from "@/app/admin/(panel)/layout";
import { PagesWorkspace } from "@/lib/Modules/Pages/Components/PagesWorkspace";
import { getPanelDictionary } from "@/lib/i18n/panel";

// Bordas do servidor e do cliente que o layout do painel puxa (sessão, env, banco, auth, rota).
// O que se prova aqui é a classe responsiva da casca real, não esses serviços.
vi.mock("server-only", () => ({}));
const route = vi.hoisted(() => ({ pathname: "/admin/pages" }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: vi.fn() } }));
vi.mock("@/lib/env", () => ({ env: { PANEL_LANGUAGE: "en" } }));
vi.mock("@/lib/Modules/Panel/Authorization", () => ({
  requirePanelSession: async () => ({
    user: {
      email: "master@example.com",
      id: "user-1",
      isMaster: true,
      name: "Master",
      role: "ADMIN",
    },
  }),
}));
vi.mock("@/lib/Modules/Notifications/Service", () => ({
  notificationsService: { unreadCount: async () => 0 },
}));
vi.mock("@/lib/Modules/Settings/Service", () => ({
  settingsService: {
    getSettings: async () => ({
      dateFormat: "YYYY-MM-DD",
      siteTitle: "Kastir",
      timeFormat: "24h",
      timezone: "UTC",
      weekStartsOn: 1,
    }),
  },
}));

/** Tokens de `class` do primeiro elemento cujo HTML casa com `opening` (grupo 1 = o class). */
function classTokens(html: string, opening: RegExp): string[] {
  const match = opening.exec(html);
  if (!match) throw new Error(`Elemento não renderizado: ${opening}`);
  return (match[1] ?? "").split(/\s+/);
}

describe("shell responsivo do painel", () => {
  it("Pages: só a seção rola, em todas as larguras, sem altura travada na lista", () => {
    const dictionary = getPanelDictionary("en");
    const html = renderToStaticMarkup(
      createElement(PagesWorkspace, {
        bulkDictionary: dictionary.bulk,
        canBulk: false,
        dictionary: dictionary.pages,
        folderDictionary: dictionary.folders,
        publicOrigin: "https://example.com",
      }),
    );
    const section = classTokens(
      html,
      /<section class="([^"]*)" data-testid="pages-workspace"/,
    );

    // O wrapper da rota é `overflow-hidden`: a seção precisa ter altura própria e rolar.
    for (const token of [
      "flex-1",
      "min-h-0",
      "overflow-y-auto",
      "overflow-x-hidden",
    ]) {
      expect(section).toContain(token);
    }
  });
});

/**
 * A casca tem um só breakpoint de navegação, `lg`: menu lateral dali em diante, BottomNav abaixo.
 * Renderiza a casca real (`PanelLayout`) e confere cada consumidor. O cartão do GuidedTour só
 * renderiza no cliente: seu breakpoint é provado em `guided-tour-state.test.ts`.
 */
describe("casca do painel: troca de navegação em lg", () => {
  async function renderShell(pathname = "/admin/pages") {
    route.pathname = pathname;
    try {
      return renderToStaticMarkup(
        await PanelLayout({ children: createElement("p", null, "Conteúdo") }),
      );
    } finally {
      route.pathname = "/admin/pages";
    }
  }

  const sidebarClass = /<aside class="([^"]*)" data-testid="panel-sidebar"/;

  it("o menu lateral só aparece de lg em diante e traz conteúdo, uma entrada de Configurações e conta", async () => {
    const html = await renderShell();
    const sidebar = classTokens(html, sidebarClass);

    expect(sidebar).toContain("hidden");
    expect(sidebar).toContain("lg:flex");
    expect(sidebar).toContain("w-[204px]");
    const nav = html.slice(
      html.indexOf('data-testid="panel-side-nav"'),
      html.indexOf("</nav>"),
    );
    expect([...nav.matchAll(/href="([^"]*)"/g)].map((m) => m[1])).toEqual([
      "/admin",
      "/admin/pages",
      "/admin/media",
      "/admin/custom-code",
      "/admin/split-tests",
      "/admin/settings",
    ]);
    expect(nav.match(/aria-current="page"/g)).toHaveLength(1);
    // Notificações e perfil continuam na casca.
    expect(html).toContain('aria-label="Open notifications"');
    expect(html).toContain('aria-label="Profile: Master"');
  });

  it.each([
    "/admin/users",
    "/admin/settings/connections",
    "/admin/settings/logs",
    "/admin/settings/backup",
  ])("Configurações fica ativa em %s", async (path) => {
    const html = await renderShell(path);
    expect(html).toMatch(/<a aria-current="page"[^>]*href="\/admin\/settings"/);
  });

  it.each(["/admin/pages/abc", "/admin/pages/new", "/admin/custom-code/abc"])(
    "o editor %s ocupa a tela, sem navegação do painel",
    async (path) => {
      const html = await renderShell(path);
      expect(html).not.toContain('data-testid="panel-sidebar"');
      expect(html).not.toContain('data-testid="panel-bottom-nav"');
      expect(html).toContain("Conteúdo");
    },
  );

  it("a BottomNav assume abaixo de lg e some de lg em diante", async () => {
    const html = await renderShell();
    const nav = classTokens(
      html,
      /<nav aria-label="[^"]*" class="([^"]*)" data-testid="panel-bottom-nav"/,
    );

    expect(nav).toContain("fixed");
    expect(nav).toContain("h-16");
    expect(nav).toContain("lg:hidden");
    expect(nav).not.toContain("md:hidden");
  });

  it("o main reserva a altura da BottomNav (pb-16) até lg", async () => {
    const html = await renderShell();
    const main = classTokens(html, /<main class="([^"]*)"/);

    expect(main).toContain("pb-16");
    expect(main).toContain("lg:pb-0");
    expect(main).not.toContain("md:pb-0");
  });
});
