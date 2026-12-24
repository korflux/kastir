// @vitest-environment jsdom

/**
 * Faixa de pastas (`FolderChips`) com os diálogos reais e o servidor mockado: filtrar, criar, editar,
 * mover para dentro de outra pasta e soltar um item. A Base é protegida e não tem menu.
 */

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const requestJsonMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/requestJson", () => ({ requestJson: requestJsonMock }));

import { FolderChips } from "@/components/Shared/FolderChips";
import type { EditableFolder } from "@/components/Shared/FolderEditorDialog";
import { getPanelDictionary } from "@/lib/i18n/panel";

import { chooseRowAction, fill, openRowMenu } from "./fixtures/rowMenu";

const labels = getPanelDictionary("en").folders;
const folder = (
  id: string,
  name: string,
  parentId: string | null = null,
): EditableFolder => ({ id, name, color: null, parentId, isBase: false });
const FOLDERS: EditableFolder[] = [
  { ...folder("base", "Base"), isBase: true },
  folder("shop", "Shop"),
  folder("promo", "Promo", "shop"),
  folder("blog", "Blog"),
];

let root: Root | undefined;

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  requestJsonMock.mockReset();
  document.body.replaceChildren();
});

async function mountChips(
  options: { selectedId?: string; busy?: boolean; base?: number } = {},
) {
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const onSelect = vi.fn();
  const onDropItem = vi.fn();
  const onError = vi.fn();
  await act(async () =>
    root!.render(
      createElement(FolderChips, {
        basePath: "/folders",
        beginMutation: () => true,
        busy: options.busy ?? false,
        confirm: { title: "T", description: "D", working: "W" },
        counts: new Map([
          ["base", options.base ?? 1],
          ["shop", 2],
          ["promo", 3],
        ]),
        errorFallback: "Error",
        finishMutation: () => undefined,
        folders: FOLDERS,
        labels,
        selectedId: options.selectedId ?? null,
        onDropItem,
        onError,
        onRefresh: async () => undefined,
        onSelect,
      }),
    ),
  );
  return { container, onSelect, onDropItem, onError };
}

const chip = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLButtonElement>(`[data-folder="${id}"]`);
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
/** O menu da pasta aberta é o único `⋯` da faixa. */
const chipsOf = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-testid="folder-chips"]')!;
const submitDialog = () =>
  act(async () => {
    dialog()!
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => window.setTimeout(resolve, 40));
  });

describe("faixa de pastas", () => {
  it("mostra só as principais, com o total das subpastas, e filtra ao tocar", async () => {
    const { container, onSelect } = await mountChips();
    expect(chip(container, "shop")!.textContent).toBe("Shop5");
    expect(chip(container, "promo")).toBeNull();
    await act(async () => chip(container, "shop")!.click());
    expect(onSelect).toHaveBeenCalledWith("shop");
  });

  it("a pasta aberta mostra as subpastas e o menu dela, com excluir por último", async () => {
    const { container } = await mountChips({ selectedId: "shop" });
    expect(chip(container, "promo")).not.toBeNull();
    const items = await openRowMenu(chipsOf(container));
    expect(items.map((item) => item.textContent)).toEqual([
      labels.rename,
      labels.createSub,
      labels.delete,
    ]);
    expect(items.at(-1)!.dataset.variant).toBe("destructive");
  });

  it("a Base não tem menu e some quando está vazia", async () => {
    const { container } = await mountChips({ selectedId: "base" });
    expect(container.querySelector('[aria-haspopup="menu"]')).toBeNull();
    await act(async () => root!.unmount());
    const empty = await mountChips({ base: 0 });
    expect(chip(empty.container, "base")).toBeNull();
  });

  it("soltar um item do painel numa pasta o move; arquivo do computador é ignorado", async () => {
    const { container, onDropItem } = await mountChips();
    const drop = (types: string[], id: string) => {
      const event = new Event("drop", { bubbles: true, cancelable: true });
      Object.assign(event, { dataTransfer: { types, getData: () => id } });
      return act(async () => {
        chip(container, "shop")!.dispatchEvent(event);
      });
    };
    await drop(["Files"], "");
    expect(onDropItem).not.toHaveBeenCalled();
    await drop(["application/x-kastir-item"], "page-1");
    expect(onDropItem).toHaveBeenCalledWith("page-1", "shop");
  });

  it("criar envia nome e pasta-mãe; a falha mantém o diálogo com o que foi digitado", async () => {
    requestJsonMock.mockRejectedValueOnce(new Error("Folder name in use"));
    const { container, onError } = await mountChips();
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(`[aria-label="${labels.create}"]`)!
        .click(),
    );
    const name = dialog()!.querySelector<HTMLInputElement>(
      '[name="folder-name"]',
    )!;
    await fill(name, "News");
    await submitDialog();
    expect(onError).toHaveBeenLastCalledWith("Folder name in use");
    expect(dialog()!.textContent).toContain("Folder name in use");
    expect(name.value).toBe("News");

    requestJsonMock.mockResolvedValue({});
    await submitDialog();
    expect(
      JSON.parse(requestJsonMock.mock.lastCall![1].body as string),
    ).toMatchObject({ name: "News", parentId: null });
    expect(dialog()).toBeNull();
  });

  it("tirar uma subpasta de dentro da outra envia null uma vez e não oferece ela mesma", async () => {
    requestJsonMock.mockResolvedValue({});
    const { container } = await mountChips({ selectedId: "promo" });
    await chooseRowAction(chipsOf(container), labels.rename);
    const parent = dialog()!.querySelector<HTMLSelectElement>(
      '[name="folder-parent"]',
    )!;
    expect([...parent.options].map((option) => option.value)).toEqual([
      "",
      "shop",
      "blog",
    ]);
    await fill(parent, "");
    await submitDialog();
    const moves = requestJsonMock.mock.calls.filter(([, init]) =>
      String(init.body).includes("newParentId"),
    );
    expect(moves).toEqual([
      [
        "/folders/promo",
        { method: "PUT", body: JSON.stringify({ newParentId: null }) },
      ],
    ]);
    expect(dialog()).toBeNull();
  });
});
