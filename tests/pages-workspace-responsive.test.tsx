// @vitest-environment jsdom

/**
 * A listagem de Pages: ordem de leitura, menu `⋯`, abas, filtro de pasta, lixeira e larguras.
 *
 * O jsdom não calcula layout; o que se prova é o comportamento do componente real (`PagesWorkspace`,
 * com `requestJson` mockado) e o contrato declarado nas classes. A medição na tela é da prova visual.
 *
 * - ordem do DOM = ordem de leitura e de foco: checkbox → título → Ver → publicar (se pendente) → `⋯`;
 * - a lixeira é o último item do `⋯`, separada e em vermelho; nada destrutivo fica solto na linha;
 * - na lixeira, Restaurar vem antes e Excluir permanentemente fica sozinho à direita.
 */

import {
  act,
  createElement,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const requestJsonMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { children?: ReactNode }) =>
    createElement("a", props, children),
}));

vi.mock("@/lib/requestJson", () => ({ requestJson: requestJsonMock }));

// Diálogo e popover de edição rápida ficam fora da prova (Radix/portal): o popover vira só o botão
// gatilho, com o mesmo nome acessível do real, para o cluster manter os cinco controles.
vi.mock("@/components/Shared/ConfirmDialog", () => ({
  ConfirmDialog: () => null,
}));
vi.mock("@/lib/Modules/Pages/Components/PageQuickEditPopover", () => ({
  PageQuickEditPopover: ({
    dictionary,
    page,
  }: {
    dictionary: { quickEdit: string };
    page: { title: string };
  }) =>
    createElement("button", {
      "aria-label": `${dictionary.quickEdit}: ${page.title}`,
      type: "button",
    }),
}));

import { PagesWorkspace } from "@/lib/Modules/Pages/Components/PagesWorkspace";
import { listCopyEn } from "@/lib/i18n/listCopy";
import { getPanelDictionary } from "@/lib/i18n/panel";

import { chooseRowAction, contentRows, openRowMenu } from "./fixtures/rowMenu";

const dictionary = getPanelDictionary("en");
const pagesCopy = dictionary.pages;
const bulkCopy = dictionary.bulk;

/** Duas páginas: a ordem alfabética (Alpha, Beta) define a ordem das linhas. */
const PAGES = [
  { id: "p-alpha", title: "Alpha", status: "DRAFT" },
  { id: "p-beta", title: "Beta", status: "PUBLISHED" },
].map((page) => ({
  ...page,
  slug: page.id,
  folderId: "base",
  authorId: "u1",
  author: { id: "u1", name: "Ana" },
  publishedRevisionId: page.status === "PUBLISHED" ? "rev-1" : null,
  publishedAt: null,
  deletedAt: null,
  createdAt: "2026-08-10T00:00:00.000Z",
  // Alpha: criada por um agente e nunca publicada. Beta: no ar, igual ao publicado.
  hasUnpublishedChanges: page.status === "DRAFT",
  lastChange: {
    source: page.status === "DRAFT" ? "MCP" : "PANEL",
    at: "2026-08-11T00:00:00.000Z",
    by: "Ana",
  },
}));

/** Duas páginas na lixeira: a ordem alfabética (Delta, Gamma) define a ordem das linhas. */
const TRASHED = [
  { id: "t-delta", title: "Delta" },
  { id: "t-gamma", title: "Gamma" },
].map((page) => ({
  ...page,
  slug: page.id,
  status: "DRAFT",
  folderId: "base",
  authorId: "u1",
  author: { id: "u1", name: "Ana" },
  deletedBy: { id: "u2", name: "Bia" },
  publishedRevisionId: null,
  publishedAt: null,
  deletedAt: "2026-08-12T00:00:00.000Z",
  createdAt: "2026-08-10T00:00:00.000Z",
}));

const FOLDERS = [
  { id: "base", name: "Base", color: null, parentId: null, isBase: true },
  { id: "f-loja", name: "Loja", color: null, parentId: null, isBase: false },
];

let mounted: { root: Root; container: HTMLElement } | null = null;

/**
 * Monta o workspace real com o servidor falso e espera a lista carregar. O servidor falso devolve
 * as páginas ativas e, no pedido da lixeira (`?trash=1`), as da lixeira; `pages: []` simula a
 * listagem vazia.
 */
async function mountWorkspace(
  options: { pages?: typeof PAGES; canBulk?: boolean } = {},
): Promise<HTMLElement> {
  requestJsonMock.mockImplementation(async (url: string) => ({
    pages: url.includes("trash=1") ? TRASHED : (options.pages ?? PAGES),
    folders: FOLDERS,
  }));
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(
      createElement(PagesWorkspace, {
        bulkDictionary: bulkCopy,
        canBulk: options.canBulk ?? true,
        dictionary: pagesCopy,
        folderDictionary: dictionary.folders,
        publicOrigin: "https://example.com",
      }),
    );
  });
  await act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 60));
  });
  return container;
}

afterEach(async () => {
  requestJsonMock.mockReset();
  if (mounted) {
    await act(async () => mounted!.root.unmount());
    mounted.container.remove();
    mounted = null;
  }
  document.body.innerHTML = "";
});

const byLabel = (root: ParentNode, label: string) =>
  root.querySelector(`[aria-label="${label}"]`);

const byTestId = (root: ParentNode, id: string): HTMLElement => {
  const element = root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!element) throw new Error(`data-testid="${id}" não encontrado`);
  return element;
};

/** Tokens de `class` do elemento. */
const tokens = (element: Element): string[] =>
  (element.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);

/** Linhas da lixeira, na ordem do DOM. */
const trashRows = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>('[data-testid="trash-row"]'),
];

const sortToggle = (container: HTMLElement): HTMLButtonElement =>
  byTestId(container, "list-sort-toggle") as HTMLButtonElement;

/** Títulos das linhas visíveis (ativas ou da lixeira), na ordem em que aparecem. */
const rowTitles = (container: HTMLElement): (string | null)[] =>
  [...container.querySelectorAll('[data-testid="row-title"]')].map(
    (cell) => cell.firstElementChild!.textContent,
  );

const tab = (container: HTMLElement, name: string): HTMLButtonElement =>
  container.querySelector<HTMLButtonElement>(`[data-tab="${name}"]`)!;

/** Clica um elemento dentro do `act` e deixa a atualização assentar. */
async function click(element: Element): Promise<void> {
  await act(async () => {
    (element as HTMLElement).click();
  });
}

/** Abre a aba da lixeira e espera a consulta dela. */
async function openTrash(container: HTMLElement): Promise<void> {
  await click(tab(container, "trash"));
  await act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 60));
  });
}

/** Nomes acessíveis dos controles alcançáveis por Tab, na ordem do DOM. */
const focusOrder = (row: HTMLElement) =>
  [...row.querySelectorAll<HTMLElement>("input, a[href], button")]
    .filter((element) => element.tabIndex >= 0)
    .map(
      (element) => element.getAttribute("aria-label") ?? element.textContent,
    );

describe("linha de Pages", () => {
  it("o Tab segue a leitura: checkbox, título, Ver, publicar só se há pendência, e o ⋯ por último", async () => {
    const container = await mountWorkspace();
    const [alpha, beta] = contentRows(container);

    // Alpha: rascunho com pendência. Beta: no ar, igual ao publicado.
    expect(focusOrder(alpha!)).toEqual([
      `${bulkCopy.selectItem}: Alpha`,
      "Alpha",
      `${pagesCopy.viewer.view}: Alpha`,
      `${pagesCopy.publishing.switchTurnOn}: Alpha`,
      "Actions for Alpha",
    ]);
    expect(focusOrder(beta!)).toEqual([
      `${bulkCopy.selectItem}: Beta`,
      "Beta",
      `${pagesCopy.viewer.view}: Beta`,
      "Actions for Beta",
    ]);
  });

  it("lei das ações: a lixeira é o último item do ⋯, em vermelho, e não aparece solta na linha", async () => {
    const container = await mountWorkspace();
    const row = contentRows(container)[0]!;
    expect(row.textContent).not.toContain(pagesCopy.moveToTrash);

    const items = await openRowMenu(row);
    expect(items.map((item) => item.textContent)).toEqual([
      pagesCopy.viewer.view,
      pagesCopy.edit,
      pagesCopy.quickEdit,
      pagesCopy.duplicate,
      pagesCopy.copyUrl,
      pagesCopy.publishing.switchTurnOn,
      pagesCopy.moveToTrash,
    ]);
    expect(
      items
        .map((item) => item.getAttribute("data-variant"))
        .lastIndexOf("default"),
    ).toBe(items.length - 2);
    expect(items.at(-1)!.getAttribute("data-variant")).toBe("destructive");
    expect(items.at(-1)!.previousElementSibling?.getAttribute("role")).toBe(
      "separator",
    );
  });

  it("no ar com pendência oferece publicar as mudanças e tirar do ar", async () => {
    const container = await mountWorkspace({
      pages: [{ ...PAGES[1]!, hasUnpublishedChanges: true }],
    });
    const texts = (await openRowMenu(contentRows(container)[0]!)).map(
      (item) => item.textContent,
    );
    expect(texts).toContain(listCopyEn.publishChanges);
    expect(texts).toContain(pagesCopy.publishing.switchTurnOff);
  });

  it("a edição rápida abre pelo ⋯, presa à linha escolhida", async () => {
    const container = await mountWorkspace();
    expect(byLabel(container, `${pagesCopy.quickEdit}: Beta`)).toBeNull();
    await chooseRowAction(contentRows(container)[1]!, pagesCopy.quickEdit);
    expect(byLabel(container, `${pagesCopy.quickEdit}: Beta`)).not.toBeNull();
    expect(byLabel(container, `${pagesCopy.quickEdit}: Alpha`)).toBeNull();
  });

  it("selo e autoria: mudança do agente à espera é dita em texto, não só em cor", async () => {
    const container = await mountWorkspace();
    const alpha = contentRows(container)[0]!;
    expect(byTestId(alpha, "row-state").textContent).toBe(
      listCopyEn.states.draftAgent,
    );
    expect(alpha.textContent).toContain("Ana via MCP");
  });

  it("abaixo de sm o selo desce para baixo do nome; pasta e autoria só de xl", async () => {
    const container = await mountWorkspace();
    const row = contentRows(container)[0]!;
    expect(tokens(row)).toContain("grid-cols-[2rem_auto_minmax(0,1fr)_auto]");
    expect(tokens(byTestId(row, "row-state").parentElement!)).toEqual(
      expect.arrayContaining(["col-3", "row-2", "sm:col-auto"]),
    );
    expect(
      [...row.children].filter((cell) => tokens(cell).includes("xl:block")),
    ).toHaveLength(2);
    expect(tokens(row).filter((token) => /^min-w-/.test(token))).toEqual([]);
  });
});

describe("abas e pasta", () => {
  it("cada aba conta e mostra só o que lhe cabe", async () => {
    const container = await mountWorkspace();
    const label = (name: string) => tab(container, name).textContent;
    expect(
      ["all", "live", "drafts", "pending", "agent", "trash"].map(label),
    ).toEqual([
      "All2",
      "Live1",
      "Drafts1",
      "To publish1",
      "From agent1",
      // A lixeira é outra consulta: sem número até ser aberta.
      "Trash",
    ]);

    await click(tab(container, "live"));
    expect(rowTitles(container)).toEqual(["Beta"]);
    await click(tab(container, "agent"));
    expect(rowTitles(container)).toEqual(["Alpha"]);
    expect(tab(container, "agent").getAttribute("aria-pressed")).toBe("true");
  });

  it("aba sem itens diz que o filtro é que está vazio", async () => {
    const container = await mountWorkspace({ pages: [PAGES[0]!] });
    await click(tab(container, "live"));
    expect(container.textContent).toContain(listCopyEn.emptyFilter);
  });

  it("trocar de aba limpa a seleção: a barra em massa não age sobre linha escondida", async () => {
    const container = await mountWorkspace();
    await click(contentRows(container)[0]!.querySelector("input")!);
    expect(
      container.querySelector('[data-testid="bulk-action-bar"]'),
    ).not.toBeNull();
    await click(tab(container, "live"));
    expect(
      container.querySelector('[data-testid="bulk-action-bar"]'),
    ).toBeNull();
  });

  it("escolher a pasta no filtro restringe a lista e as contagens", async () => {
    const container = await mountWorkspace({
      pages: [PAGES[0]!, { ...PAGES[1]!, folderId: "f-loja" }],
    });
    const filter = byTestId(container, "folder-filter");
    expect(filter.textContent).toBe(pagesCopy.allFolders);
    await click(filter);
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 40));
    });
    const folder = [
      ...document.body.querySelectorAll<HTMLElement>(
        '[data-slot="popover-content"] button',
      ),
    ].find((button) => button.textContent?.trim() === "Loja");
    await click(folder!);

    expect(rowTitles(container)).toEqual(["Beta"]);
    expect(tab(container, "all").textContent).toBe("All1");
    expect(byTestId(container, "folder-filter").textContent).toBe("Loja");
  });
});

describe("filtro de pasta", () => {
  it("criar pasta dentro do filtro: usar o diálogo não fecha o popover nem perde o que foi digitado", async () => {
    const container = await mountWorkspace();
    const pause = () =>
      act(async () => {
        await new Promise((resolve) => window.setTimeout(resolve, 60));
      });
    await click(byTestId(container, "folder-filter"));
    await pause();
    await click(byLabel(document, dictionary.folders.create)!);
    await pause();
    const input = document.querySelector<HTMLInputElement>(
      '[role="dialog"] input[type="text"], [role="dialog"] input:not([type])',
    )!;
    expect(input).not.toBeNull();
    await act(async () => {
      for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
        input.dispatchEvent(new MouseEvent(type, { bubbles: true }));
      }
      input.click();
      input.focus();
    });
    await pause();
    expect(input.isConnected).toBe(true);
    expect(
      document.querySelector('[data-slot="popover-content"]'),
    ).not.toBeNull();
  });
});

describe("ordenação por nome", () => {
  it("alterna A→Z e Z→A: linhas, nome acessível e seta mudam juntos, e valem na lixeira", async () => {
    const container = await mountWorkspace();
    const toggle = sortToggle(container);
    expect(toggle.textContent).toBe(listCopyEn.sortName);
    expect(toggle.getAttribute("aria-label")).toBe(listCopyEn.sortAsc);
    expect(toggle.querySelector("svg.lucide-chevron-up")).not.toBeNull();
    expect(rowTitles(container)).toEqual(["Alpha", "Beta"]);

    await click(toggle);
    expect(rowTitles(container)).toEqual(["Beta", "Alpha"]);
    expect(sortToggle(container).getAttribute("aria-label")).toBe(
      listCopyEn.sortDesc,
    );
    expect(
      sortToggle(container).querySelector("svg.lucide-chevron-down"),
    ).not.toBeNull();

    await openTrash(container);
    expect(rowTitles(container)).toEqual(["Gamma", "Delta"]);
    await click(sortToggle(container));
    expect(rowTitles(container)).toEqual(["Delta", "Gamma"]);
  });
});

describe("lixeira de Pages", () => {
  it("Restaurar vem antes; Excluir permanentemente é o último e o único destrutivo; sem ⋯", async () => {
    const container = await mountWorkspace();
    await openTrash(container);
    const row = trashRows(container)[0]!;

    expect(focusOrder(row)).toEqual([
      `${bulkCopy.selectItem}: Delta`,
      pagesCopy.restore,
      pagesCopy.permanentlyDelete,
    ]);
    expect(row.lastElementChild!.textContent).toBe(pagesCopy.permanentlyDelete);
    expect(row.querySelector('[aria-haspopup="menu"]')).toBeNull();
    expect(row.textContent).toContain("Bia");
    expect(tab(container, "trash").textContent).toBe("Trash2");
  });

  it("quem não pode agir em massa restaura, mas não exclui nem seleciona", async () => {
    const container = await mountWorkspace({ canBulk: false });
    await openTrash(container);
    expect(focusOrder(trashRows(container)[0]!)).toEqual([pagesCopy.restore]);
  });
});

describe("workspace de Pages: seleção em massa (bulk-selected)", () => {
  it("linhas marcadas ganham o fundo de seleção e a barra mantém E à esquerda e D (lixeira) à direita", async () => {
    const container = await mountWorkspace();

    for (const row of contentRows(container)) {
      expect(tokens(row)).not.toContain("bg-primary/5");
      const checkbox = row.querySelector<HTMLInputElement>(
        'input[type="checkbox"]',
      )!;
      await act(async () => {
        checkbox.click();
      });
    }

    for (const row of contentRows(container)) {
      expect(tokens(row)).toContain("bg-primary/5");
    }
    const bar = byTestId(container, "bulk-action-bar");
    const nonDestructive = bar.querySelector<HTMLElement>(
      '[data-slot="bulk-actions"]',
    )!;
    const destructive = bar.querySelector<HTMLElement>(
      '[data-slot="bulk-destructive"]',
    )!;
    const buttonTexts = (slot: HTMLElement) =>
      [...slot.querySelectorAll("button")].map((button) => button.textContent);

    expect(buttonTexts(nonDestructive)).toEqual([bulkCopy.moveFolder]);
    expect(buttonTexts(destructive)).toEqual([bulkCopy.moveToTrash]);
  });
});
