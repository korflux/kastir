// @vitest-environment jsdom

/**
 * Tela de um Split test (`SplitTestEditor` e `SplitTestDestinations`) e lista em viewport estreito,
 * com o servidor simulado em `requestJson`.
 *
 * - Cada ação grava na hora e a tela adota a campanha devolvida.
 * - O teste nunca fica sem página ativa nem sem nenhuma página.
 * - Nome e endereço, adicionar e mudar página abrem diálogos, que ficam abertos quando o servidor recusa.
 * - A lixeira é o último item do `⋯` e pede confirmação.
 * - Nada tem largura mínima fixa nem rolagem horizontal.
 */

import {
  act,
  createElement,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const requestJsonMock = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { children?: ReactNode }) =>
    createElement("a", props, children),
}));

vi.mock("@/lib/requestJson", () => ({ requestJson: requestJsonMock }));

import { SplitTestEditor } from "@/lib/Modules/SplitTests/Components/SplitTestEditor";
import { SplitTestsList } from "@/lib/Modules/SplitTests/Components/SplitTestsList";
import type {
  CampaignDetail,
  DestinationDto,
} from "@/lib/Modules/SplitTests/Components/SplitTestsTypes";
import { listCopyEn } from "@/lib/i18n/listCopy";
import { getPanelDictionary } from "@/lib/i18n/panel";

import { chooseRowAction, fill, openRowMenu } from "./fixtures/rowMenu";

const dictionary = getPanelDictionary("en");
const copy = dictionary.splitTests;
const BASE = "/api/admin/split-tests/campaign-id";

const destination = (
  id: string,
  sortOrder: number,
  over: Partial<DestinationDto> = {},
): DestinationDto => ({
  id,
  url: `https://example.com/${id}`,
  label: id.toUpperCase(),
  status: "ACTIVE",
  sortOrder,
  hitCount: 4,
  theoreticalWeight: 50,
  realPercent: 50,
  ...over,
});

const campaign = (over: Partial<CampaignDetail> = {}): CampaignDetail => ({
  id: "campaign-id",
  name: "Campaign",
  slug: "campaign",
  status: "ACTIVE",
  author: null,
  totalHits: 8,
  createdAt: "2026-08-10T00:00:00.000Z",
  updatedAt: "2026-08-10T00:00:00.000Z",
  destinations: [destination("a", 0), destination("b", 1)],
  ...over,
});

let root: Root | undefined;
let host: HTMLDivElement;

beforeEach(() => {
  requestJsonMock.mockReset();
  router.push.mockReset();
  router.replace.mockReset();
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
});

const flush = () =>
  act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  });

/** Monta a tela com `loaded` na carga; as mutações respondem com `saved`. */
async function mountEditor(
  loaded: CampaignDetail,
  { justCreated = false, saved = loaded } = {},
) {
  requestJsonMock.mockImplementation(
    async (_url: string, init?: RequestInit) => ({
      campaign: init?.method ? saved : loaded,
    }),
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      createElement(SplitTestEditor, {
        dictionary: copy,
        campaignId: "campaign-id",
        justCreated,
        publicOrigin: "https://example.com",
      }),
    );
  });
  await flush();
}

const rows = () => [
  ...host.querySelectorAll<HTMLElement>('[data-testid="destination-row"]'),
];
const header = () => host.querySelector("header")!;
const button = (text: string) =>
  [...document.body.querySelectorAll("button")].find(
    (candidate) => candidate.textContent?.trim() === text,
  );
const dialog = () =>
  document.body.querySelector<HTMLElement>('[role="dialog"]');
const input = (name: string) =>
  document.body.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

/** Envia o formulário do diálogo aberto e espera a resposta. */
async function submitDialog() {
  await act(async () => {
    dialog()!
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  await flush();
}

/** Pedidos de escrita: caminho, método e corpo. */
const writes = () =>
  requestJsonMock.mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method)
    .map(([url, init]) => [
      url,
      init.method,
      init.body ? JSON.parse(init.body) : undefined,
    ]);

describe("Split test: páginas que recebem os acessos", () => {
  it("mostra acessos e divisão de cada página", async () => {
    await mountEditor(
      campaign({
        totalHits: 4,
        destinations: [
          destination("a", 0, { hitCount: 3, realPercent: 75 }),
          destination("b", 1, { hitCount: 1, realPercent: 25 }),
        ],
      }),
    );
    expect(rows().map((row) => row.textContent)).toEqual([
      expect.stringContaining("3 75%"),
      expect.stringContaining("1 25%"),
    ]);
    expect(host.textContent).toContain(copy.splitNote.replace("{count}", "4"));
  });

  it("pausar grava na hora e a tela adota a resposta", async () => {
    await mountEditor(campaign(), {
      saved: campaign({
        destinations: [
          destination("a", 0, { status: "PAUSED" }),
          destination("b", 1),
        ],
      }),
    });
    await chooseRowAction(rows()[0], copy.pauseDestination);
    expect(writes()).toEqual([
      [`${BASE}/destinations/a`, "PATCH", { status: "PAUSED" }],
    ]);
    expect(rows()[0].textContent).toContain(copy.pausedDestination);
  });

  it("não deixa pausar a única página ativa nem remover a única página", async () => {
    await mountEditor(campaign({ destinations: [destination("a", 0)] }));
    const items = await openRowMenu(rows()[0]);
    const pause = items.find(
      (item) => item.textContent === copy.cannotPauseLastActive,
    );
    expect(pause?.hasAttribute("data-disabled")).toBe(true);
    expect(items.map((item) => item.textContent)).not.toContain(
      copy.removeDestination,
    );
  });

  it("reordena mandando a lista inteira; as pontas não oferecem o que não fazem", async () => {
    await mountEditor(campaign());
    const labels = (await openRowMenu(rows()[0])).map(
      (item) => item.textContent,
    );
    expect(labels).not.toContain(copy.moveUp);
    expect(labels.at(-1)).toBe(copy.removeDestination);
    act(() => root?.unmount());
    document.body.innerHTML = "";

    await mountEditor(campaign());
    await chooseRowAction(rows()[0], copy.moveDown);
    expect(writes()).toEqual([
      [`${BASE}/destinations`, "POST", { orderedIds: ["b", "a"] }],
    ]);
  });

  it("remover confirma antes", async () => {
    await mountEditor(campaign(), {
      saved: campaign({ destinations: [destination("a", 0)] }),
    });
    await chooseRowAction(rows()[1], copy.removeDestination);
    expect(writes()).toEqual([]);
    await act(async () => button(copy.removeDestination)?.click());
    await flush();
    expect(writes()).toEqual([[`${BASE}/destinations/b`, "DELETE", undefined]]);
    expect(rows()).toHaveLength(1);
  });

  it("adicionar exige nome e endereço antes de chamar o servidor", async () => {
    await mountEditor(campaign());
    await act(async () => button(copy.addDestination)?.click());
    await submitDialog();
    expect(writes()).toEqual([]);
    expect(dialog()?.textContent).toContain(copy.destinationRequired);

    await act(async () => fill(input("destination-label"), " C "));
    await act(async () => fill(input("destination-url"), "https://c.test"));
    await submitDialog();
    expect(writes()).toEqual([
      [`${BASE}/destinations`, "POST", { label: "C", url: "https://c.test" }],
    ]);
    expect(dialog()).toBeNull();
  });

  it("recusa do servidor mantém o diálogo aberto com o que foi digitado", async () => {
    await mountEditor(campaign());
    await chooseRowAction(rows()[0], copy.editDestination);
    requestJsonMock.mockRejectedValueOnce({ message: "bad url" });
    await act(async () => fill(input("destination-url"), "https://x"));
    await submitDialog();
    expect(dialog()?.textContent).toContain("bad url");
    expect(input("destination-url").value).toBe("https://x");
  });
});

describe("Split test: a tela", () => {
  it("teste novo abre o diálogo de nome uma vez e limpa a URL", async () => {
    await mountEditor(campaign({ status: "PAUSED" }), { justCreated: true });
    expect(input("rename-name").value).toBe("Campaign");
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(
      "/admin/split-tests/campaign-id",
    );
  });

  it("pausado oferece Ativar à vista; ativo leva Pausar para o menu", async () => {
    await mountEditor(campaign({ status: "PAUSED" }), {
      saved: campaign(),
    });
    await act(async () => button(copy.publish)?.click());
    await flush();
    expect(writes()).toEqual([[BASE, "PATCH", { status: "ACTIVE" }]]);
    expect(button(copy.publish)).toBeUndefined();

    const labels = (await openRowMenu(header())).map(
      (item) => item.textContent,
    );
    expect(labels).toEqual([
      listCopyEn.rename.title,
      copy.unpublish,
      copy.moveToTrash,
    ]);
  });

  it("lixeira confirma, exclui e volta para a lista", async () => {
    await mountEditor(campaign());
    await chooseRowAction(header(), copy.moveToTrash);
    expect(writes()).toEqual([]);
    await act(async () => button(copy.moveToTrash)?.click());
    await flush();
    expect(writes()).toEqual([[BASE, "DELETE", undefined]]);
    expect(router.push).toHaveBeenCalledWith("/admin/split-tests");
  });

  it("rola na vertical, sem largura mínima nem rolagem horizontal", async () => {
    await mountEditor(campaign());
    expect(host.querySelector("section")?.className).toContain(
      "overflow-y-auto",
    );
    expect(host.innerHTML).not.toMatch(/min-w-\[|overflow-x-auto/);
  });

  it("mantém o shell da lista sem overflow horizontal no documento", () => {
    const html = renderToStaticMarkup(
      createElement(SplitTestsList, {
        bulkDictionary: dictionary.bulk,
        canBulk: false,
        dictionary: copy,
        publicOrigin: "https://example.com",
      }),
    );

    expect(html).toContain("min-w-0");
    expect(html).toContain("overflow-x-hidden");
    expect(html).toContain("overflow-y-auto");
  });
});
