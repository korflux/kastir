// @vitest-environment jsdom

/** Conta no rodapé do menu: a versão instalada e o link das versões ficam dentro do menu dela. */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import {
  AccountMenu,
  PANEL_RELEASES_URL,
} from "@/components/Shared/AccountMenu";
import { getPanelDictionary } from "@/lib/i18n/panel";
import packageJson from "@/package.json";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

it("mostra a versão instalada uma vez, com o link seguro das versões", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  await act(async () =>
    root.render(
      createElement(AccountMenu, {
        dictionary: getPanelDictionary("en"),
        initialUnreadCount: 0,
        locale: "en",
        user: { name: "Marco", email: "marco@example.test" },
        role: "MASTER",
      } as never),
    ),
  );
  await act(async () =>
    container.querySelector<HTMLElement>('[aria-label^="Profile"]')!.click(),
  );
  const versions = document.querySelectorAll('[data-testid="panel-version"]');
  expect(versions).toHaveLength(1);
  expect(versions[0]!.textContent).toBe(packageJson.version);
  const link = versions[0]!.closest("a")!;
  expect(link.getAttribute("href")).toBe(PANEL_RELEASES_URL);
  expect(link.getAttribute("rel")).toBe("noreferrer");
  expect(link.getAttribute("target")).toBe("_blank");
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
