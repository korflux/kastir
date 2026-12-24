// @vitest-environment jsdom

/**
 * Fase 2, T5: pôr no ar e tirar do ar pelo menu `⋯` das listagens de Pages e Scripts segue a mesma regra do editor
 * (spec A12, C1, F9). Jornadas observáveis no DOM, com o servidor mockado em `requestJson`:
 * ligar publica o rascunho salvo; ativar só entra na recusa "sem alteração não publicada";
 * item nunca publicado é ligável; desligar pede confirmação e só então chama unpublish;
 * o StatusToggle, que segue nos editores, mantém a marcação.
 */

import {
  act,
  createElement,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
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

// Diálogo mínimo que expõe título, frase e botões, para provar o conteúdo e o fluxo da
// confirmação sem depender do portal do Dialog.
vi.mock("@/components/Shared/ConfirmDialog", () => ({
  ConfirmDialog: ({
    cancelLabel,
    confirmLabel,
    description,
    onConfirm,
    onOpenChange,
    open,
    title,
  }: {
    cancelLabel?: string;
    confirmLabel: string;
    description: string;
    onConfirm: () => void;
    onOpenChange: (open: boolean) => void;
    open: boolean;
    title: string;
  }) =>
    open
      ? createElement(
          "div",
          { "data-testid": "confirm", role: "dialog" },
          createElement("h2", null, title),
          createElement("p", null, description),
          createElement(
            "button",
            { "data-testid": "confirm-yes", onClick: onConfirm },
            confirmLabel,
          ),
          createElement(
            "button",
            { "data-testid": "confirm-no", onClick: () => onOpenChange(false) },
            cancelLabel,
          ),
        )
      : null,
}));

vi.mock("@/lib/Modules/Pages/Components/PageQuickEditPopover", () => ({
  PageQuickEditPopover: () => null,
}));
vi.mock(
  "@/lib/Modules/CustomCode/Components/CustomCodeQuickEditPopover",
  () => ({
    CustomCodeQuickEditPopover: () => null,
  }),
);

import { StatusToggle } from "@/components/Shared/StatusToggle";
import { CustomCodeList } from "@/lib/Modules/CustomCode/Components/CustomCodeList";
import { PagesWorkspace } from "@/lib/Modules/Pages/Components/PagesWorkspace";
import { listCopyEn } from "@/lib/i18n/listCopy";
import { getPanelDictionary, type PublishingCopy } from "@/lib/i18n/panel";

import { chooseRowAction, contentRows, openRowMenu } from "./fixtures/rowMenu";

const dictionary = getPanelDictionary("en");
const pagesCopy = dictionary.pages;
const scriptsCopy = dictionary.customCode;

/* -------------------------------------------------------------------------- */
/* StatusToggle                                                                */
/* -------------------------------------------------------------------------- */

describe("StatusToggle", () => {
  const base = {
    appearance: "switch" as const,
    publishedLabel: "Live",
    draftLabel: "Offline",
    publishLabel: "Put live",
    unpublishLabel: "Take offline",
    busyLabel: "Working",
    onToggle: () => undefined,
  };

  // Marcação de referência: os editores consomem o switch e não devem mudar por causa das listas.
  const TRACK_ON =
    '<span aria-hidden="true" class="relative inline-flex h-[19px] w-10 shrink-0 items-center rounded-full transition-colors bg-brand"><span class="absolute top-1/2 size-[17px] -translate-y-1/2 rounded-full bg-white shadow transition-all left-[21px]"></span></span>';
  const TRACK_OFF =
    '<span aria-hidden="true" class="relative inline-flex h-[19px] w-10 shrink-0 items-center rounded-full transition-colors bg-muted"><span class="absolute top-1/2 size-[17px] -translate-y-1/2 rounded-full bg-white shadow transition-all left-0.5"></span></span>';
  const BUTTON_CLASS =
    "focus-visible:ring-ring/50 inline-flex min-h-8 items-center gap-2 rounded-md text-sm outline-none focus-visible:ring-2";

  it("renderiza a marcação de sempre nos três estados", () => {
    expect(
      renderToStaticMarkup(
        createElement(StatusToggle, { ...base, published: true }),
      ),
    ).toBe(
      `<button aria-checked="true" aria-disabled="false" aria-label="Take offline" class="${BUTTON_CLASS}" role="switch" type="button">${TRACK_ON}<span class="text-sm text-foreground">Live</span></button>`,
    );
    expect(
      renderToStaticMarkup(
        createElement(StatusToggle, { ...base, published: false }),
      ),
    ).toBe(
      `<button aria-checked="false" aria-disabled="false" aria-label="Put live" class="${BUTTON_CLASS}" role="switch" type="button">${TRACK_OFF}<span class="text-sm text-muted-foreground">Offline</span></button>`,
    );
    expect(
      renderToStaticMarkup(
        createElement(StatusToggle, { ...base, published: false, busy: true }),
      ),
    ).toBe(
      `<button aria-checked="false" aria-disabled="true" aria-label="Put live" class="${BUTTON_CLASS} opacity-60" disabled="" role="switch" type="button">${TRACK_OFF}<span class="text-sm text-muted-foreground">Working</span></button>`,
    );
    expect(
      renderToStaticMarkup(
        createElement(StatusToggle, {
          ...base,
          published: false,
          disabled: true,
        }),
      ),
    ).toBe(
      `<button aria-checked="false" aria-disabled="true" aria-label="Put live" class="${BUTTON_CLASS} opacity-60" disabled="" role="switch" type="button">${TRACK_OFF}<span class="text-sm text-muted-foreground">Offline</span></button>`,
    );
  });
});

/* -------------------------------------------------------------------------- */
/* Apoio das jornadas das listagens                                            */
/* -------------------------------------------------------------------------- */

type Row = {
  id: string;
  /** Título (Pages) ou nome (Scripts); a ordem alfabética define a ordem das linhas. */
  label: string;
  status: "DRAFT" | "PUBLISHED";
  publishedRevisionId: string | null;
};

const ROWS: Row[] = [
  {
    id: "r-out",
    label: "A fora do ar",
    status: "DRAFT",
    publishedRevisionId: "rev-1",
  },
  {
    id: "r-never",
    label: "B nunca publicada",
    status: "DRAFT",
    publishedRevisionId: null,
  },
  {
    id: "r-live",
    label: "C no ar",
    status: "PUBLISHED",
    publishedRevisionId: "rev-2",
  },
];

const states = listCopyEn.states;

/** Erro como o `requestJson` real o devolve: mensagem do servidor + `code`. */
function apiError(code: string, message: string) {
  return Object.assign(new Error(message), { code });
}

type ApiCall = { url: string; method: string };

/**
 * Servidor falso de uma listagem. `base` é o prefixo da API do módulo; `refusePublish`
 * decide, por id, se o publish é recusado e com qual erro. O estado das linhas muda como o
 * servidor mudaria (publish/activate ligam, unpublish desliga) para provar o recarregamento.
 */
function installApi(options: {
  base: string;
  listKey: "pages" | "items";
  toDto: (row: Row) => Record<string, unknown>;
  extraListFields?: Record<string, unknown>;
  refusePublish?: (id: string) => Error | null;
}) {
  const rows = ROWS.map((row) => ({ ...row }));
  const calls: ApiCall[] = [];
  requestJsonMock.mockImplementation(
    async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      if (method === "GET") {
        return {
          [options.listKey]: rows.map(options.toDto),
          ...options.extraListFields,
        };
      }
      const match = url.slice(options.base.length).match(/^\/([^/]+)\/(\w+)$/);
      if (!match) throw new Error(`rota inesperada: ${method} ${url}`);
      const [, id, action] = match;
      const row = rows.find((candidate) => candidate.id === id)!;
      if (action === "publish") {
        const refusal = options.refusePublish?.(id);
        if (refusal) throw refusal;
        row.status = "PUBLISHED";
        row.publishedRevisionId = row.publishedRevisionId ?? "rev-new";
      } else if (action === "activate") {
        row.status = "PUBLISHED";
      } else if (action === "unpublish") {
        row.status = "DRAFT";
      }
      return {};
    },
  );
  return {
    calls,
    /** Chamadas de ciclo de vida (tudo que não é a leitura da lista). */
    actions: () =>
      calls
        .filter((call) => call.method !== "GET")
        .map((call) => `${call.method} ${call.url.slice(options.base.length)}`),
  };
}

let mounted: { root: Root; container: HTMLElement } | null = null;

async function settle() {
  await act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 40));
  });
}

async function mount(element: ReactNode) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(element);
  });
  // Pages carrega em seguida; Scripts espera um debounce de 180 ms.
  await act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 260));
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

/** n-ésima linha (ordem alfabética de `ROWS`). */
function rowAt(container: HTMLElement, index: number): HTMLElement {
  const row = contentRows(container)[index];
  if (!row) throw new Error(`linha ${index} não encontrada`);
  return row;
}

/** Selo de estado da n-ésima linha. */
const stateAt = (container: HTMLElement, index: number) =>
  rowAt(container, index).querySelector('[data-testid="row-state"]')
    ?.textContent;

async function click(element: Element) {
  await act(async () => {
    (element as HTMLElement).click();
  });
  await settle();
}

const byTestId = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/* -------------------------------------------------------------------------- */
/* Jornadas: a mesma regra em Pages e em Scripts                               */
/* -------------------------------------------------------------------------- */

type Scenario = {
  name: string;
  base: string;
  copy: PublishingCopy;
  working: string;
  render: () => ReactNode;
  install: (
    refusePublish?: (id: string) => Error | null,
  ) => ReturnType<typeof installApi>;
};

const scenarios: Scenario[] = [
  {
    name: "Pages",
    base: "/api/admin/pages",
    copy: pagesCopy.publishing,
    working: pagesCopy.working,
    render: () =>
      createElement(PagesWorkspace, {
        bulkDictionary: dictionary.bulk,
        canBulk: false,
        dictionary: pagesCopy,
        folderDictionary: dictionary.folders,
        publicOrigin: "https://example.com",
      }),
    install: (refusePublish) =>
      installApi({
        base: "/api/admin/pages",
        listKey: "pages",
        refusePublish,
        extraListFields: {
          folders: [
            {
              id: "base",
              name: "Base",
              color: null,
              parentId: null,
              isBase: true,
            },
          ],
        },
        toDto: (row) => ({
          id: row.id,
          title: row.label,
          slug: row.id,
          status: row.status,
          folderId: "base",
          authorId: "u1",
          author: { id: "u1", name: "Ana" },
          publishedRevisionId: row.publishedRevisionId,
          publishedAt: null,
          deletedAt: null,
          createdAt: "2026-08-10T00:00:00.000Z",
        }),
      }),
  },
  {
    name: "Scripts",
    base: "/api/admin/custom-code",
    copy: scriptsCopy.publishing,
    working: scriptsCopy.working,
    render: () =>
      createElement(CustomCodeList, {
        bulkDictionary: dictionary.bulk,
        canBulk: false,
        dictionary: scriptsCopy,
      }),
    install: (refusePublish) =>
      installApi({
        base: "/api/admin/custom-code",
        listKey: "items",
        refusePublish,
        toDto: (row) => ({
          id: row.id,
          name: row.label,
          location: "HEADER",
          priority: 1,
          status: row.status,
          publishedRevisionId: row.publishedRevisionId,
          createdAt: "2026-08-10T00:00:00.000Z",
          deletedAt: null,
          deletedBy: null,
          scopeType: "ALL_PAGES",
          scopedPages: [],
        }),
      }),
  },
];

const nothingToPublish = (kind: string) =>
  apiError("INVALID_STATE", `${kind} has no unpublished changes`);

describe.each(scenarios)(
  "no ar e fora do ar na listagem de $name",
  (scenario) => {
    const { copy } = scenario;
    const noticeText = (container: HTMLElement) =>
      container.querySelector('[role="status"]')?.textContent ?? "";

    it("o selo mostra o estado e o menu oferece só a ação que cabe a cada linha", async () => {
      scenario.install();
      const container = await mount(scenario.render());

      expect([0, 1, 2].map((index) => stateAt(container, index))).toEqual([
        states.draft,
        states.draft,
        states.live,
      ]);
      const labels = async (index: number) => {
        const items = await openRowMenu(rowAt(container, index));
        const texts = items.map((item) => item.textContent);
        // Fecha antes de abrir o da próxima linha.
        await act(async () => {
          document.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
          );
        });
        await settle();
        return texts;
      };
      const offline = await labels(0);
      expect(offline).toContain(copy.switchTurnOn);
      expect(offline).not.toContain(copy.switchTurnOff);
      const live = await labels(2);
      expect(live).toContain(copy.switchTurnOff);
      expect(live).not.toContain(copy.switchTurnOn);
    });

    it("pôr no ar um item fora do ar publica o rascunho salvo, sem salvar nem ativar", async () => {
      const api = scenario.install();
      const container = await mount(scenario.render());

      await chooseRowAction(rowAt(container, 0), copy.switchTurnOn);

      expect(api.actions()).toEqual([`POST /r-out/publish`]);
      expect(noticeText(container)).toBe(copy.noticePublished);
      // A lista foi recarregada e a linha agora está no ar.
      expect(stateAt(container, 0)).toBe(states.live);
    });

    it("quando o servidor recusa 'sem alteração não publicada', ativa a versão publicada", async () => {
      const api = scenario.install((id) =>
        id === "r-out" ? nothingToPublish("Item") : null,
      );
      const container = await mount(scenario.render());

      await chooseRowAction(rowAt(container, 0), copy.switchTurnOn);

      expect(api.actions()).toEqual([
        `POST /r-out/publish`,
        `POST /r-out/activate`,
      ]);
      expect(noticeText(container)).toBe(copy.noticeBackLive);
      expect(stateAt(container, 0)).toBe(states.live);
    });

    it("item nunca publicado entra no ar publicando", async () => {
      const api = scenario.install();
      const container = await mount(scenario.render());

      await chooseRowAction(rowAt(container, 1), copy.switchTurnOn);

      expect(api.actions()).toEqual([`POST /r-never/publish`]);
      expect(noticeText(container)).toBe(copy.noticePublished);
      expect(stateAt(container, 1)).toBe(states.live);
    });

    it("outro erro do publish (ex.: mídia não pronta) é mostrado, não ativa e mantém a linha fora do ar", async () => {
      const mediaError = apiError(
        "VALIDATION_ERROR",
        "Referenced media is not ready to publish",
      );
      const api = scenario.install((id) =>
        id === "r-out" ? mediaError : null,
      );
      const container = await mount(scenario.render());

      await chooseRowAction(rowAt(container, 0), copy.switchTurnOn);

      expect(api.actions()).toEqual([`POST /r-out/publish`]);
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(
        "Referenced media is not ready to publish",
      );
      expect(stateAt(container, 0)).toBe(states.draft);
    });

    it("tirar do ar abre a confirmação e só chama unpublish ao confirmar", async () => {
      const api = scenario.install();
      const container = await mount(scenario.render());

      await chooseRowAction(rowAt(container, 2), copy.switchTurnOff);

      // Confirmação com o texto do módulo; nada foi chamado ainda.
      const dialog = byTestId(container, "confirm");
      expect(dialog?.textContent).toContain(copy.unpublishTitle);
      expect(dialog?.textContent).toContain(copy.unpublishDescription);
      expect(byTestId(container, "confirm-yes")?.textContent).toBe(
        copy.unpublishConfirm,
      );
      expect(api.actions()).toEqual([]);

      // Cancelar não muda nada.
      await click(byTestId(container, "confirm-no")!);
      expect(api.actions()).toEqual([]);
      expect(byTestId(container, "confirm")).toBeNull();
      expect(stateAt(container, 2)).toBe(states.live);

      // Confirmar tira do ar, avisa e fecha o diálogo.
      await chooseRowAction(rowAt(container, 2), copy.switchTurnOff);
      await click(byTestId(container, "confirm-yes")!);
      expect(api.actions()).toEqual([`POST /r-live/unpublish`]);
      expect(noticeText(container)).toBe(copy.noticeTakenOffline);
      expect(byTestId(container, "confirm")).toBeNull();
      expect(stateAt(container, 2)).toBe(states.draft);
    });

    it("ocupado aparece só na linha em curso; nas demais as mutações ficam inertes", async () => {
      let releasePublish: () => void = () => undefined;
      const api = scenario.install();
      const baseImpl = requestJsonMock.getMockImplementation()!;
      requestJsonMock.mockImplementation(
        async (url: string, init?: RequestInit) => {
          if (url.endsWith("/r-out/publish")) {
            await new Promise<void>((resolve) => {
              releasePublish = resolve;
            });
          }
          return baseImpl(url, init);
        },
      );
      const container = await mount(scenario.render());

      await chooseRowAction(rowAt(container, 0), copy.switchTurnOn);
      expect(stateAt(container, 0)).toBe(copy.buttonPublishing);
      expect(stateAt(container, 1)).toBe(states.draft);
      const other = (await openRowMenu(rowAt(container, 1))).find(
        (item) => item.textContent === copy.switchTurnOn,
      )!;
      expect(other.getAttribute("aria-disabled")).toBe("true");

      await act(async () => {
        releasePublish();
      });
      await settle();
      expect(api.actions()).toEqual([`POST /r-out/publish`]);
      expect(stateAt(container, 0)).toBe(states.live);
    });
  },
);

/* -------------------------------------------------------------------------- */
/* Scripts: rótulo de cancelar das confirmações unitárias                      */
/* -------------------------------------------------------------------------- */

/**
 * As confirmações de lixeira e de exclusão permanente de uma linha são decisões, não
 * navegação: o botão que as dispensa diz "Cancelar", como nas demais confirmações do módulo,
 * e nunca "Voltar para scripts" (rótulo de saída do editor, mesma causa raiz da T5 do editor).
 * O ConfirmDialog mockado acima expõe `cancelLabel` em `confirm-no`.
 */
describe.each(["en", "pt-BR"] as const)(
  "confirmações unitárias da lista de Scripts (%s)",
  (locale) => {
    const copy = getPanelDictionary(locale).customCode;
    const panel = getPanelDictionary(locale);

    /** Lista com uma linha; `trash` devolve a mesma linha já na lixeira. */
    const installList = () =>
      requestJsonMock.mockImplementation(async (url: string) => ({
        items: [
          {
            id: "s-1",
            name: "Script A",
            location: "HEADER",
            priority: 1,
            status: "DRAFT",
            publishedRevisionId: null,
            createdAt: "2026-08-10T00:00:00.000Z",
            deletedAt: url.includes("trash=1")
              ? "2026-08-11T00:00:00.000Z"
              : null,
            deletedBy: null,
            scopeType: "ALL_PAGES",
            scopedPages: [],
          },
        ],
      }));

    const mountList = () =>
      mount(
        createElement(CustomCodeList, {
          bulkDictionary: panel.bulk,
          canBulk: true,
          dictionary: copy,
        }),
      );

    it("os rótulos de cancelar e de voltar são distintos (a prova não é vazia)", () => {
      expect(copy.cancel).not.toBe(copy.back);
    });

    it("a lixeira unitária dispensa com Cancelar, não com Voltar", async () => {
      installList();
      const container = await mountList();

      await chooseRowAction(rowAt(container, 0), copy.moveToTrash);

      expect(byTestId(container, "confirm")).not.toBeNull();
      expect(byTestId(container, "confirm-no")?.textContent).toBe(copy.cancel);
      expect(byTestId(container, "confirm-no")?.textContent).not.toBe(
        copy.back,
      );
    });

    it("a exclusão permanente unitária dispensa com Cancelar, não com Voltar", async () => {
      installList();
      const container = await mountList();

      // Entra na lixeira pela aba.
      const toggle =
        container.querySelector<HTMLButtonElement>('[data-tab="trash"]');
      expect(toggle).not.toBeNull();
      await click(toggle!);
      await act(async () => {
        await new Promise((resolve) => window.setTimeout(resolve, 260));
      });

      const permanent = [...container.querySelectorAll("button")].find(
        (button) => button.textContent === copy.permanentlyDelete,
      );
      expect(permanent).not.toBeUndefined();
      await click(permanent!);

      expect(byTestId(container, "confirm")).not.toBeNull();
      expect(byTestId(container, "confirm-no")?.textContent).toBe(copy.cancel);
      expect(byTestId(container, "confirm-no")?.textContent).not.toBe(
        copy.back,
      );
    });
  },
);
