// @vitest-environment jsdom

/**
 * A listagem de Pages: ordem de leitura, menu `⋯`, filtros, pastas, lixeira com desfazer e larguras.
 *
 * O jsdom não calcula layout; o que se prova é o comportamento do componente real (`PagesWorkspace`,
 * com `requestJson` mockado) e o contrato declarado nas classes. A medição na tela é da prova visual.
 *
 * - ordem do DOM = ordem de leitura e de foco: checkbox → título → publicar (se pendente) → Ver → `⋯`;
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

// Só as confirmações ficam fora da prova: o mock mostra que uma foi aberta e a aceita ao clicar.
vi.mock("@/components/Shared/ConfirmDialog", () => ({
  ConfirmDialog: ({
    onConfirm,
    open,
  }: {
    onConfirm: () => void;
    open: boolean;
  }) =>
    open
      ? createElement("button", {
          "data-testid": "confirm",
          onClick: onConfirm,
        })
      : null,
}));

import { PagesWorkspace } from "@/lib/Modules/Pages/Components/PagesWorkspace";
import { listCopyEn } from "@/lib/i18n/listCopy";
import { getPanelDictionary } from "@/lib/i18n/panel";

import {
  chooseRowAction,
  chooseTab,
  contentRows,
  openListFilter,
  openRowMenu,
  toggleSort,
} from "./fixtures/rowMenu";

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

/** Títulos das linhas visíveis (ativas ou da lixeira), na ordem em que aparecem. */
const rowTitles = (container: HTMLElement): (string | null)[] =>
  [...container.querySelectorAll('[data-testid="row-title"]')].map(
    (cell) =>
      // Linha ativa: o link do nome. Lixeira: o primeiro bloco.
      (cell.querySelector("a") ?? cell.firstElementChild!).textContent,
  );

/** Clica um elemento dentro do `act` e deixa a atualização assentar. */
async function click(element: Element): Promise<void> {
  await act(async () => {
    (element as HTMLElement).click();
  });
}

/** Abre a aba da lixeira e espera a consulta dela. */
async function openTrash(container: HTMLElement): Promise<void> {
  await chooseTab(container, "trash");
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
  it("o Tab segue a leitura: checkbox, título, publicar só se há pendência, Ver, e o ⋯ por último", async () => {
    const container = await mountWorkspace();
    const [alpha, beta] = contentRows(container);

    // Alpha: rascunho com pendência. Beta: no ar, igual ao publicado.
    expect(focusOrder(alpha!)).toEqual([
      `${bulkCopy.selectItem}: Alpha`,
      "Alpha",
      `${pagesCopy.publishing.switchTurnOn}: Alpha`,
      `${pagesCopy.viewer.view}: Alpha`,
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
      pagesCopy.publishing.switchTurnOn,
      listCopyEn.rename.title,
      listCopyEn.moveToFolder,
      pagesCopy.duplicate,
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

  it("mudar nome e endereço abre com os dados da linha escolhida", async () => {
    const container = await mountWorkspace();
    await chooseRowAction(contentRows(container)[1]!, listCopyEn.rename.title);
    expect(
      document.querySelector<HTMLInputElement>('[name="rename-name"]')!.value,
    ).toBe("Beta");
  });

  it("estado e autoria: a marca do agente é dita em texto, não só em cor", async () => {
    const container = await mountWorkspace();
    const [alpha, beta] = contentRows(container);
    expect(byTestId(alpha!, "row-state").textContent).toBe(
      listCopyEn.states.draft,
    );
    expect(alpha!.textContent).toContain(listCopyEn.byAgent);
    expect(alpha!.textContent).toContain("Ana via MCP");
    expect(beta!.textContent).not.toContain(listCopyEn.byAgent);
  });

  it("abaixo de sm o estado desce para baixo do nome; a data só entra de lg", async () => {
    const container = await mountWorkspace();
    const row = contentRows(container)[0]!;
    expect(tokens(row)).toContain("grid-cols-[auto_minmax(0,1fr)_auto]");
    expect(tokens(byTestId(row, "row-state").parentElement!)).toEqual(
      expect.arrayContaining(["col-2", "row-2", "sm:col-auto"]),
    );
    expect(
      [...row.children].filter((cell) => tokens(cell).includes("lg:block")),
    ).toHaveLength(1);
    expect(tokens(row).filter((token) => /^min-w-/.test(token))).toEqual([]);
  });
});

describe("filtros e pastas", () => {
  it("cada filtro conta e mostra só o que lhe cabe, e a etiqueta o tira", async () => {
    const container = await mountWorkspace();
    const items = await openListFilter(container);
    expect(
      items
        .filter((item) => item.dataset.tab)
        .map((item) => item.textContent?.trim()),
    ).toEqual([
      "All2",
      "Live1",
      "Drafts1",
      "To publish1",
      "From agent1",
      // A lixeira é outra consulta: sem número até ser aberta.
      "Trash",
    ]);
    await act(async () =>
      items.find((item) => item.dataset.tab === "live")!.click(),
    );
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 40));
    });
    expect(rowTitles(container)).toEqual(["Beta"]);
    await chooseTab(container, "agent");
    expect(rowTitles(container)).toEqual(["Alpha"]);

    await click(byTestId(container, "active-filter"));
    expect(rowTitles(container)).toEqual(["Alpha", "Beta"]);
  });

  it("o atalho do cabeçalho diz quantas faltam publicar e filtra por elas", async () => {
    const container = await mountWorkspace();
    const chip = byTestId(container, "pending-chip");
    expect(chip.textContent).toBe("1 to publish");
    await click(chip);
    expect(rowTitles(container)).toEqual(["Alpha"]);
  });

  it("filtro sem itens diz que o filtro é que está vazio", async () => {
    const container = await mountWorkspace({ pages: [PAGES[0]!] });
    await chooseTab(container, "live");
    expect(container.textContent).toContain(listCopyEn.emptyFilter);
  });

  it("trocar de filtro limpa a seleção: a barra em massa não age sobre linha escondida", async () => {
    const container = await mountWorkspace();
    await click(contentRows(container)[0]!.querySelector("input")!);
    expect(
      container.querySelector('[data-testid="bulk-action-bar"]'),
    ).not.toBeNull();
    await chooseTab(container, "live");
    expect(
      container.querySelector('[data-testid="bulk-action-bar"]'),
    ).toBeNull();
  });

  it("tocar na pasta restringe a lista e as contagens; na lixeira a faixa some", async () => {
    const container = await mountWorkspace({
      pages: [PAGES[0]!, { ...PAGES[1]!, folderId: "f-loja" }],
    });
    await click(container.querySelector('[data-folder="f-loja"]')!);
    expect(rowTitles(container)).toEqual(["Beta"]);
    // Beta não tem pendência: o atalho do cabeçalho some junto.
    expect(container.querySelector('[data-testid="pending-chip"]')).toBeNull();
    await openTrash(container);
    expect(container.querySelector('[data-testid="folder-chips"]')).toBeNull();
  });

  it("mover pelo menu usa a rota da página e o desfazer devolve à pasta de origem", async () => {
    const container = await mountWorkspace();
    await chooseRowAction(contentRows(container)[0]!, listCopyEn.moveToFolder);
    await click(
      document.querySelector('[name="move-folder"][value="f-loja"]')!,
    );
    const confirm = [...document.querySelectorAll("button")].find(
      (button) => button.textContent === dictionary.folders.move,
    )!;
    await click(confirm);
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 60));
    });
    const notice = byTestId(container, "notice");
    expect(notice.textContent).toContain("Moved to Loja.");
    await click(notice.querySelector("button")!);
    expect(
      requestJsonMock.mock.calls
        .filter(([, init]) => init?.method === "PUT")
        .map(([url, init]) => [url, JSON.parse(init.body)]),
    ).toEqual([
      ["/api/admin/pages/p-alpha", { folderId: "f-loja" }],
      ["/api/admin/pages/p-alpha", { folderId: "base" }],
    ]);
  });
});

describe("mover para a lixeira", () => {
  it("rascunho vai direto e o desfazer o restaura", async () => {
    const container = await mountWorkspace();
    await chooseRowAction(contentRows(container)[0]!, pagesCopy.moveToTrash);
    expect(container.querySelector('[data-testid="confirm"]')).toBeNull();
    await click(byTestId(container, "notice").querySelector("button")!);
    expect(
      requestJsonMock.mock.calls
        .filter(([, init]) => init?.method)
        .map(([url, init]) => `${init.method} ${url}`),
    ).toEqual([
      "DELETE /api/admin/pages/p-alpha",
      "POST /api/admin/pages/p-alpha/restore",
    ]);
  });

  it("página no ar pergunta antes, porque a restauração não a devolve ao ar", async () => {
    const container = await mountWorkspace();
    await chooseRowAction(contentRows(container)[1]!, pagesCopy.moveToTrash);
    expect(
      requestJsonMock.mock.calls.filter(([, init]) => init?.method),
    ).toEqual([]);
    await click(byTestId(container, "confirm"));
    expect(requestJsonMock).toHaveBeenCalledWith(
      "/api/admin/pages/p-beta",
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});

describe("ordenação por nome", () => {
  it("o item do menu oferece a ordem contrária; vale na lista e na lixeira", async () => {
    const container = await mountWorkspace();
    expect(rowTitles(container)).toEqual(["Alpha", "Beta"]);
    expect(await toggleSort(container)).toBe(listCopyEn.sortDesc);
    expect(rowTitles(container)).toEqual(["Beta", "Alpha"]);

    await openTrash(container);
    expect(rowTitles(container)).toEqual(["Gamma", "Delta"]);
    expect(await toggleSort(container)).toBe(listCopyEn.sortAsc);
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
    const trash = (await openListFilter(container)).find(
      (item) => item.dataset.tab === "trash",
    );
    expect(trash!.textContent).toBe("Trash2");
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
