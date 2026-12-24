// @vitest-environment jsdom

import {
  createElement,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

// Habilita o flush determinístico dos efeitos React usados pela reprodução.
(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const requestJsonMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { children?: ReactNode }) =>
    createElement("a", props, children),
}));

vi.mock("@/lib/requestJson", () => ({ requestJson: requestJsonMock }));

vi.mock("@/components/Shared/ConfirmDialog", () => ({
  ConfirmDialog: ({
    onConfirm,
    open,
  }: {
    onConfirm: () => void;
    open: boolean;
  }) =>
    open
      ? createElement(
          "button",
          { "data-testid": "confirm-mutation", onClick: onConfirm },
          "Confirm",
        )
      : null,
}));

import { CustomCodeList } from "@/lib/Modules/CustomCode/Components/CustomCodeList";
import { SplitTestsList } from "@/lib/Modules/SplitTests/Components/SplitTestsList";
import { listCopyEn } from "@/lib/i18n/listCopy";
import { getPanelDictionary } from "@/lib/i18n/panel";

import {
  chooseRowAction,
  chooseTab,
  contentRows,
  openRowMenu,
  toggleSort,
} from "./fixtures/rowMenu";

const dictionary = getPanelDictionary("en");

const item = {
  id: "item-a",
  name: "Script A",
  location: "HEADER" as const,
  priority: 1,
  status: "DRAFT" as const,
  createdAt: "2026-08-10T00:00:00.000Z",
  deletedAt: null,
  deletedBy: null,
  scopeType: "ALL_PAGES" as const,
  scopedPages: [],
};

const replacementItem = { ...item, id: "item-b", name: "Script B" };

afterEach(() => {
  requestJsonMock.mockReset();
  document.body.innerHTML = "";
});

describe("seleção das listas após mutação individual", () => {
  it("remove o item da seleção quando a lixeira individual recarrega outro dataset", async () => {
    let listCalls = 0;
    requestJsonMock.mockImplementation((url: string, options?: RequestInit) => {
      if (options?.method === "DELETE") return Promise.resolve({});

      listCalls += 1;
      return Promise.resolve({
        items: [listCalls === 1 ? item : replacementItem],
      });
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        createElement(CustomCodeList, {
          bulkDictionary: dictionary.bulk,
          canBulk: true,
          dictionary: dictionary.customCode,
        }),
      );
    });
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    });

    const rowCheckbox = container.querySelector<HTMLInputElement>(
      'input[type="checkbox"]',
    );
    expect(rowCheckbox).not.toBeNull();

    await act(async () => {
      rowCheckbox!.click();
    });
    expect(
      container.querySelector('[data-testid="bulk-action-bar"]'),
    ).not.toBeNull();

    await chooseRowAction(
      contentRows(container)[0]!,
      dictionary.customCode.moveToTrash,
    );
    // Rascunho vai direto para a lixeira: não há confirmação, há "Desfazer".
    expect(
      container.querySelector('[data-testid="confirm-mutation"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-testid="notice"]')!.textContent,
    ).toContain(listCopyEn.undo);

    expect(
      container.querySelector('[data-testid="bulk-action-bar"]'),
    ).toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });
});

/**
 * Scripts e Split Tests usam as mesmas peças de lista de Pages: a lixeira é o último item do `⋯` e a
 * ordenação do menu de filtro diz a ordem que vai aplicar, na lista ativa e na lixeira.
 */
const campaign = {
  id: "campaign-a",
  name: "Campaign A",
  slug: "campaign-a",
  status: "ACTIVE" as const,
  author: null,
  activeDestinationCount: 2,
  destinationHits: [60, 20],
  totalHits: 80,
  deletedAt: null,
  deletedBy: null,
  createdAt: "2026-08-10T00:00:00.000Z",
  updatedAt: "2026-08-10T00:00:00.000Z",
};

describe.each([
  {
    name: "Scripts",
    render: () =>
      createElement(CustomCodeList, {
        bulkDictionary: dictionary.bulk,
        canBulk: true,
        dictionary: dictionary.customCode,
      }),
    items: [item],
    trashLabel: dictionary.customCode.moveToTrash,
  },
  {
    name: "Split Tests",
    render: () =>
      createElement(SplitTestsList, {
        bulkDictionary: dictionary.bulk,
        canBulk: true,
        dictionary: dictionary.splitTests,
        publicOrigin: "https://example.com",
      }),
    items: [campaign],
    trashLabel: dictionary.splitTests.moveToTrash,
  },
])("lista de $name", ({ render, items, trashLabel }) => {
  async function mountList() {
    requestJsonMock.mockImplementation(() => Promise.resolve({ items }));
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(render());
    });
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    });
    return { container, root };
  }

  it("a lixeira é o último item do ⋯, em vermelho, e só ela é destrutiva", async () => {
    const { container, root } = await mountList();
    const items = await openRowMenu(contentRows(container)[0]!);
    expect(items.at(-1)!.textContent).toBe(trashLabel);
    expect(
      items.filter((entry) => entry.dataset.variant === "destructive"),
    ).toEqual([items.at(-1)]);
    await act(async () => root.unmount());
  });

  it("a ordenação oferece sempre a ordem contrária e vale na lixeira", async () => {
    const { container, root } = await mountList();
    expect(await toggleSort(container)).toBe(listCopyEn.sortDesc);
    await chooseTab(container, "trash");
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    });
    expect(await toggleSort(container)).toBe(listCopyEn.sortAsc);
    await act(async () => root.unmount());
  });
});

describe("tráfego do Split test na lista", () => {
  it.each([
    [[60, 20], "80 visits across 2 pages"],
    [[0, 0], listCopyEn.noHits],
  ])("acessos %j viram %s", async (destinationHits, text) => {
    requestJsonMock.mockResolvedValue({
      items: [{ ...campaign, destinationHits }],
    });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(SplitTestsList, {
          bulkDictionary: dictionary.bulk,
          canBulk: true,
          dictionary: dictionary.splitTests,
          publicOrigin: "https://example.com",
        }),
      );
    });
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    });
    expect(contentRows(container)[0]!.textContent).toContain(text);
    await act(async () => root.unmount());
  });
});
