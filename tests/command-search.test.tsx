// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CommandSearch, searchText } from "@/components/Shared/CommandSearch";
import { visibleMenuItems } from "@/lib/Modules/Panel/Permissions";
import { getPanelDictionary } from "@/lib/i18n/panel";

const push = vi.hoisted(() => vi.fn());
const requestJson = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/requestJson", () => ({ requestJson }));

const dictionary = getPanelDictionary("pt-BR");
let root: Root;

const field = () =>
  document.querySelector<HTMLInputElement>('input[role="combobox"]');
const options = () => [
  ...document.querySelectorAll<HTMLElement>('[role="option"]'),
];

async function press(target: EventTarget, init: KeyboardEventInit) {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    );
  });
}

async function type(value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(field(), value);
    field()!.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  push.mockReset();
  requestJson.mockReset().mockResolvedValue({
    pages: [{ id: "p1", title: "Promoção de verão", slug: "verao" }],
  });
  const container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => {
    root.render(
      createElement(CommandSearch, {
        collapsed: false,
        dictionary,
        items: visibleMenuItems("EDITOR"),
      }),
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("busca do painel", () => {
  it("ignora acento e maiúsculas", () => {
    expect(searchText("Início")).toBe("inicio");
  });

  it("abre com Ctrl K, acha a página sem acento e vai a ela com Enter", async () => {
    expect(field()).toBeNull();
    await press(window, { key: "k", ctrlKey: true });
    await type("promocao");

    expect(options().map((option) => option.textContent)).toEqual([
      "Promoção de verão/verao",
    ]);
    await press(field()!, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/admin/pages/p1");
  });

  it("as setas percorrem as opções e dão a volta", async () => {
    await press(window, { key: "k", ctrlKey: true });
    const selected = () =>
      options().findIndex(
        (option) => option.getAttribute("aria-selected") === "true",
      );

    expect(selected()).toBe(0);
    await press(field()!, { key: "ArrowDown" });
    expect(selected()).toBe(1);
    await press(field()!, { key: "ArrowUp" });
    await press(field()!, { key: "ArrowUp" });
    expect(selected()).toBe(options().length - 1);
  });

  it("não oferece ao Editor telas que o papel não enxerga e segue útil sem as páginas", async () => {
    requestJson.mockRejectedValue(new Error("offline"));
    await press(window, { key: "k", ctrlKey: true });

    const labels = options().map((option) => option.textContent);
    expect(labels).toContain(dictionary.menu.media);
    expect(labels).not.toContain(dictionary.menu.users);
  });
});
