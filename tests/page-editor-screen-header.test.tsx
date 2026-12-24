// @vitest-environment jsdom

/**
 * Fase 2, T3: o editor de Pages no modelo do switch (spec A1 a A10, C1, C2). Jornadas
 * observáveis no DOM, com o servidor simulado em `requestJson` (estado de verdade: rascunho,
 * versão publicada, versões, `updatedAt` otimista):
 *   - ligar com edição não salva SALVA e publica o conteúdo do editor; sem alteração reativa a
 *     versão publicada (publicar é recusado e o ativar entra); nunca publicada só publica;
 *   - desligar pede confirmação e preserva a edição não salva;
 *   - "Salvar e publicar" no ar, inclusive a recusa benigna "sem alteração";
 *   - "Salvar sem publicar" e "Pré-visualizar" pelo menu ⋯;
 *   - comparação de versão pausa formulário, switch, botão e menu e Voltar a editar retoma;
 *   - restaurar não publica, mostra Desfazer, e Desfazer regrava o rascunho anterior;
 *   - item novo: criar, ou ligar = criar e publicar, sem `?created=1`;
 *   - falhas: salvar falho não publica, publicar falho deixa o rascunho salvo.
 * CodeMirror (editor e diff) e o diálogo do Base UI são trocados por stubs mínimos: o que se
 * prova aqui é a orquestração do editor, não esses componentes (têm testes próprios).
 */

import { createHash } from "node:crypto";

import {
  act,
  createElement,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const requestJsonMock = vi.hoisted(() => vi.fn());
const routerMock = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => routerMock }));

vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { children?: ReactNode }) =>
    createElement("a", props, children),
}));

vi.mock("@/lib/requestJson", () => ({ requestJson: requestJsonMock }));

// Editor de código: um textarea controlado simula a edição do conteúdo. Como o CodeMirror real,
// ele reemite `onChange` quando o conteúdo é trocado por fora (restaurar, desfazer): é o que
// derrubaria o aviso com "Desfazer" se o editor tratasse essa reemissão como edição do usuário.
vi.mock("@/lib/Modules/Pages/Components/PageEditor", async () => {
  const { createElement: h, useEffect, useRef } = await import("react");
  return {
    PageEditor: ({
      ariaLabel,
      hidden,
      onChange,
      value,
    }: {
      ariaLabel: string;
      hidden?: boolean;
      onChange: (value: string) => void;
      value: string;
    }) => {
      const doc = useRef(value);
      useEffect(() => {
        if (doc.current === value) return;
        doc.current = value;
        onChange(value);
      }, [onChange, value]);
      return h("textarea", {
        "aria-label": ariaLabel,
        "data-testid": "content",
        hidden,
        value,
        onChange: (event: { target: { value: string } }) => {
          doc.current = event.target.value;
          onChange(event.target.value);
        },
      });
    },
  };
});

// Diff em CodeMirror: o stub expõe as linhas, o rodapé e o nome acessível para provar o que o
// editor repassa.
vi.mock("@/lib/Modules/Revisions/Components/RevisionDiffPane", () => ({
  RevisionDiffPane: ({
    ariaLabel,
    footer,
    lines,
  }: {
    ariaLabel?: string;
    footer?: string;
    lines: Array<{ marker: string; text: string }>;
  }) =>
    createElement(
      "div",
      { "aria-label": ariaLabel, "data-testid": "diff-pane" },
      lines.map((line, index) =>
        createElement("div", { key: index }, `${line.marker}${line.text}`),
      ),
      footer
        ? createElement("p", { "data-testid": "diff-footer" }, footer)
        : null,
    ),
}));

// Diálogo: expõe título, frase, corpo e botões, sem depender do portal do Base UI.
vi.mock("@/components/Shared/ConfirmDialog", () => ({
  ConfirmDialog: ({
    busy,
    cancelLabel,
    children,
    confirmLabel,
    description,
    onConfirm,
    onOpenChange,
    open,
    title,
  }: {
    busy?: boolean;
    cancelLabel?: string;
    children?: ReactNode;
    confirmLabel: string;
    description: string;
    onConfirm: () => void | Promise<void>;
    onOpenChange: (open: boolean) => void;
    open: boolean;
    title: string;
  }) =>
    open
      ? createElement(
          "div",
          { "aria-label": title, "data-testid": "confirm", role: "dialog" },
          createElement("h2", null, title),
          createElement("p", null, description),
          children,
          createElement(
            "button",
            {
              "data-testid": "confirm-yes",
              disabled: busy,
              onClick: () => void onConfirm(),
            },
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

// Prévia: só o que o editor entrega a ela (a busca e o iframe têm teste próprio).
vi.mock("@/lib/Modules/Pages/Components/PagePreview", () => ({
  PagePreview: ({ content, pageId }: { content?: string; pageId?: string }) =>
    createElement(
      "div",
      { "data-testid": "preview", "data-page": pageId },
      content,
    ),
  PreviewDeviceToggle: () => null,
}));

import { PageEditorScreen } from "@/lib/Modules/Pages/Components/PageEditorScreen";
import { fillRevisionCopy } from "@/lib/Modules/Revisions/Components/RevisionHistoryPanel";
import { formatPanelDateTime } from "@/lib/Modules/Settings/format";
import { editorCopyEn } from "@/lib/i18n/editorCopy";
import { getPanelDictionary } from "@/lib/i18n/panel";

import {
  byTestId,
  chooseMenu,
  compareVersion,
  flush,
  isLive,
  isUnsaved,
  menuButton,
  menuLabels,
  noticeAction,
  noticeText,
  openData,
  publishButton,
  saveButton,
} from "./fixtures/editorBar";

const dictionary = getPanelDictionary("en");
const pages = dictionary.pages;
const publishing = pages.publishing;
const revisions = dictionary.revisions;

/* -------------------------------------------------------------------------- */
/* Servidor simulado                                                           */
/* -------------------------------------------------------------------------- */

type Snap = {
  title: string;
  slug: string;
  content: string;
  folderId: string;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeyword: string | null;
};

type Call = { method: string; url: string; body?: Record<string, unknown> };

const BASE_SNAP: Snap = {
  title: "Home",
  slug: "home",
  content: "<p>old</p>",
  folderId: "f-base",
  seoTitle: null,
  seoDescription: null,
  seoKeyword: null,
};

const server = {
  draft: { ...BASE_SNAP } as Snap,
  published: null as { id: string; snap: Snap } | null,
  live: false,
  revisions: [] as Array<{
    id: string;
    snap: Snap;
    createdAt: string;
    pinned: boolean;
  }>,
  updatedAt: "",
  tick: 0,
  nextRevision: 1,
  calls: [] as Call[],
  failures: new Map<string, { code?: string; message: string }>(),
};

const fingerprintOf = (snap: Snap) =>
  createHash("sha1").update(JSON.stringify(snap)).digest("hex");

function bump() {
  server.tick += 1;
  server.updatedAt = new Date(
    Date.UTC(2026, 9, 14, 12, 0, server.tick),
  ).toISOString();
}

/** Estado inicial do servidor: item existente, fora do ar e nunca publicado, salvo e em dia. */
function seed(
  options: {
    live?: boolean;
    published?: Partial<Snap> | null;
    draft?: Partial<Snap>;
    revisions?: Array<{ id: string; snap: Partial<Snap>; createdAt: string }>;
  } = {},
) {
  server.tick = 0;
  server.calls = [];
  server.failures = new Map();
  server.draft = { ...BASE_SNAP, ...options.draft };
  server.live = Boolean(options.live);
  server.revisions = (options.revisions ?? []).map((revision) => ({
    ...revision,
    snap: { ...BASE_SNAP, ...revision.snap },
    pinned: false,
  }));
  server.nextRevision = server.revisions.length + 1;
  server.published = options.published
    ? {
        id: "r-published",
        snap: { ...BASE_SNAP, ...options.published },
      }
    : null;
  if (server.published) {
    server.revisions.unshift({
      id: server.published.id,
      snap: server.published.snap,
      createdAt: "2026-10-14T09:00:00.000Z",
      pinned: false,
    });
  }
  bump();
}

function pageDto(withAuthor = true) {
  return {
    id: "p1",
    ...server.draft,
    status: server.live ? "PUBLISHED" : "DRAFT",
    publishedAt: server.published ? "2026-10-14T09:00:00.000Z" : null,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: server.updatedAt,
    publishedRevisionId: server.published?.id ?? null,
    hasUnpublishedChanges: server.published
      ? fingerprintOf(server.draft) !== fingerprintOf(server.published.snap)
      : true,
    draftFingerprint: fingerprintOf(server.draft),
    ...(withAuthor ? { author: { id: "u1", name: "Ana" } } : {}),
  };
}

function fail(code: string | undefined, message: string): never {
  throw Object.assign(new Error(message), { code });
}

/** Rotas do painel que o editor usa; qualquer outra é falha do teste. */
async function handle(url: string, init?: RequestInit) {
  const method = init?.method ?? "GET";
  const body = init?.body
    ? (JSON.parse(init.body as string) as Record<string, unknown>)
    : undefined;
  server.calls.push({ method, url, body });

  const failure = server.failures.get(`${method} ${url}`);
  if (failure) fail(failure.code, failure.message);

  if (method === "GET" && url === "/api/admin/pages") {
    return {
      folders: [
        {
          id: "f-base",
          name: "Base",
          color: null,
          parentId: null,
          isBase: true,
        },
      ],
    };
  }
  if (method === "GET" && url === "/api/admin/pages/p1") {
    return { page: pageDto() };
  }
  if (method === "POST" && url === "/api/admin/pages") {
    server.draft = { ...BASE_SNAP, ...(body as Partial<Snap>) };
    bump();
    return { page: { ...pageDto(false), id: "new-id" } };
  }
  if (method === "PUT" && url === "/api/admin/pages/p1") {
    if (body?.expectedUpdatedAt !== server.updatedAt) {
      fail("CONFLICT", "Page was updated by another request");
    }
    const values = { ...body } as Partial<Snap> & {
      expectedUpdatedAt?: string;
    };
    delete values.expectedUpdatedAt;
    server.draft = { ...server.draft, ...values };
    bump();
    return { page: pageDto(false) };
  }

  if (method === "POST" && url === "/api/admin/pages/p1/duplicate") {
    return { page: { ...pageDto(false), id: "copy-id" } };
  }

  const lifecycle =
    /^\/api\/admin\/pages\/(p1|new-id)\/(publish|activate|unpublish)$/.exec(
      url,
    );
  if (method === "POST" && lifecycle) {
    const action = lifecycle[2];
    if (action === "publish") {
      if (
        server.published &&
        fingerprintOf(server.draft) === fingerprintOf(server.published.snap)
      ) {
        fail("INVALID_STATE", "Page has no unpublished changes");
      }
      const id = `r${server.nextRevision++}`;
      server.published = { id, snap: { ...server.draft } };
      server.revisions.unshift({
        id,
        snap: { ...server.draft },
        createdAt: "2026-10-14T12:30:00.000Z",
        pinned: false,
      });
      server.live = true;
    } else if (action === "activate") {
      if (!server.published)
        fail("INVALID_STATE", "Page has no published revision");
      server.live = true;
    } else {
      server.live = false;
    }
    bump();
    return { page: { ...pageDto(false), id: lifecycle[1] } };
  }

  if (method === "GET" && url.startsWith("/api/admin/pages/p1/revisions?")) {
    return {
      items: server.revisions.map((revision) => ({
        id: revision.id,
        fingerprint: fingerprintOf(revision.snap),
        authorId: "u1",
        authorName: "Ana",
        createdAt: revision.createdAt,
        pinned: revision.pinned,
        published: revision.id === server.published?.id,
      })),
    };
  }
  const revisionGet = /^\/api\/admin\/pages\/p1\/revisions\/([^/]+)$/.exec(url);
  if (method === "GET" && revisionGet) {
    const revision = server.revisions.find(
      (item) => item.id === revisionGet[1],
    );
    if (!revision) fail("NOT_FOUND", "Revision not found");
    return {
      revision: {
        ...revision.snap,
        id: revision.id,
        createdAt: revision.createdAt,
      },
    };
  }
  const restore = /^\/api\/admin\/pages\/p1\/revisions\/([^/]+)\/restore$/.exec(
    url,
  );
  if (method === "POST" && restore) {
    if (body?.expectedUpdatedAt !== server.updatedAt) {
      fail("CONFLICT", "Page was updated by another request");
    }
    const revision = server.revisions.find((item) => item.id === restore[1])!;
    server.draft = { ...revision.snap };
    bump();
    return { page: pageDto(false) };
  }

  throw new Error(`Rota não simulada: ${method} ${url}`);
}

/* -------------------------------------------------------------------------- */
/* Montagem e interação                                                        */
/* -------------------------------------------------------------------------- */

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  requestJsonMock.mockImplementation(handle);
  routerMock.replace.mockReset();
  routerMock.push.mockReset();
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  document.body.innerHTML = "";
  requestJsonMock.mockReset();
  vi.restoreAllMocks();
});

async function mountEditor(pageId = "p1") {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      createElement(PageEditorScreen, {
        dictionary: pages,
        pageId,
        revisions,
      }),
    );
  });
  await flush();
}

const contentInput = () => byTestId("content") as HTMLTextAreaElement;
const titleInput = () =>
  document.body.querySelector<HTMLInputElement>("#page-title")!;
const pageText = () => document.body.textContent ?? "";

/** Campo controlado do React: precisa do setter nativo e de um evento `input`. */
async function setValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
) {
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(
      element,
      value,
    );
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function click(element: Element | null) {
  expect(element).not.toBeNull();
  await act(async () => {
    (element as HTMLElement).click();
  });
  await flush();
}

/** Chamadas que mudam o servidor, na ordem, como "METHOD /caminho" (sem as leituras). */
const mutations = () =>
  server.calls
    .filter((call) => call.method !== "GET")
    .map((call) => `${call.method} ${call.url}`);

const REVISION_ROWS = [
  {
    id: "r-old",
    snap: { title: "Old title", content: "<p>older</p>" },
    createdAt: "2026-10-10T08:15:00.000Z",
  },
];

/* -------------------------------------------------------------------------- */
/* Publicar                                                                    */
/* -------------------------------------------------------------------------- */

describe("PageEditorScreen: publicar fora do ar (A2, A3, C1)", () => {
  it("com edição não salva: salva e publica exatamente o conteúdo do editor", async () => {
    seed({ published: {} });
    await mountEditor();
    expect(await isLive()).toBe(false);

    await setValue(contentInput(), "<p>new</p>");
    await click(publishButton());

    expect(mutations()).toEqual([
      "PUT /api/admin/pages/p1",
      "POST /api/admin/pages/p1/publish",
    ]);
    expect(
      server.calls.find((call) => call.method === "PUT")?.body,
    ).toMatchObject({
      content: "<p>new</p>",
      expectedUpdatedAt: expect.any(String),
    });
    expect(server.published?.snap.content).toBe("<p>new</p>");
    expect(await isLive()).toBe(true);
    expect(pageText()).toContain(publishing.noticeSavedAndPublished);
    expect(server.revisions).toHaveLength(2);
  });

  it("sem alteração (rascunho igual ao publicado): publicar é recusado e só reativa a versão, sem versão nova", async () => {
    seed({ published: {} });
    await mountEditor();

    await click(publishButton());

    expect(mutations()).toEqual([
      "POST /api/admin/pages/p1/publish",
      "POST /api/admin/pages/p1/activate",
    ]);
    expect(server.revisions).toHaveLength(1);
    expect(await isLive()).toBe(true);
    expect(pageText()).toContain(publishing.noticeBackLive);
    expect(document.body.querySelector('[role="alert"]')).toBeNull();
  });

  it("nunca publicada, sem edição: publica o rascunho salvo e não tenta ativar", async () => {
    seed();
    await mountEditor();

    await click(publishButton());

    expect(mutations()).toEqual(["POST /api/admin/pages/p1/publish"]);
    expect(server.published?.snap.content).toBe("<p>old</p>");
    expect(pageText()).toContain(publishing.noticePublished);
  });

  it("salvar falho não publica nada e continua fora do ar", async () => {
    seed({ published: {} });
    await mountEditor();
    server.failures.set("PUT /api/admin/pages/p1", {
      code: "CONFLICT",
      message: "Page was updated by another request",
    });

    await setValue(contentInput(), "<p>new</p>");
    await click(publishButton());

    expect(mutations()).toEqual(["PUT /api/admin/pages/p1"]);
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
      revisions.conflict,
    );
    expect(await isLive()).toBe(false);
    expect(contentInput().value).toBe("<p>new</p>");
  });

  it("publicar falho depois de salvar: rascunho fica salvo, fora do ar e erro do servidor visível", async () => {
    seed({ published: {} });
    await mountEditor();
    server.failures.set("POST /api/admin/pages/p1/publish", {
      code: "VALIDATION_ERROR",
      message: "Referenced media is not ready",
    });

    await setValue(contentInput(), "<p>new</p>");
    await click(publishButton());

    expect(mutations()).toEqual([
      "PUT /api/admin/pages/p1",
      "POST /api/admin/pages/p1/publish",
    ]);
    expect(server.draft.content).toBe("<p>new</p>");
    expect(await isLive()).toBe(false);
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
      "Referenced media is not ready",
    );
    // O rascunho foi salvo: já não há "Não salvo".
    expect(isUnsaved()).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* Tirar do ar                                                                 */
/* -------------------------------------------------------------------------- */

describe("PageEditorScreen: despublicar fora do ar (A5)", () => {
  it("pede confirmação, cancelar não muda nada e confirmar tira do ar preservando a edição não salva", async () => {
    seed({ live: true, published: {} });
    await mountEditor();
    await setValue(contentInput(), "<p>unsaved edit</p>");

    await chooseMenu(publishing.switchTurnOff);
    const dialog = byTestId("confirm");
    expect(dialog?.textContent).toContain(publishing.unpublishTitle);
    expect(dialog?.textContent).toContain(publishing.unpublishDescription);
    expect(mutations()).toEqual([]);

    await click(byTestId("confirm-no"));
    expect(byTestId("confirm")).toBeNull();
    expect(mutations()).toEqual([]);
    expect(await isLive()).toBe(true);

    await chooseMenu(publishing.switchTurnOff);
    await click(byTestId("confirm-yes"));

    expect(mutations()).toEqual(["POST /api/admin/pages/p1/unpublish"]);
    expect(await isLive()).toBe(false);
    expect(contentInput().value).toBe("<p>unsaved edit</p>");
    expect(isUnsaved()).toBe(true);
    expect(pageText()).toContain(publishing.noticeTakenOffline);
  });

  it("falha do servidor: o item continua no ar e a faixa mostra o erro", async () => {
    seed({ live: true, published: {} });
    await mountEditor();
    server.failures.set("POST /api/admin/pages/p1/unpublish", {
      code: "INTERNAL",
      message: "Could not take the page offline",
    });

    await chooseMenu(publishing.switchTurnOff);
    await click(byTestId("confirm-yes"));

    expect(await isLive()).toBe(true);
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
      "Could not take the page offline",
    );
    expect(byTestId("confirm")).toBeNull();
  });
});

/* -------------------------------------------------------------------------- */
/* Salvar e publicar, Salvar sem publicar, Pré-visualizar                       */
/* -------------------------------------------------------------------------- */

describe("PageEditorScreen: item no ar (A4, A6)", () => {
  it("em dia: não há Publicar; com edição salva e publica, criando versão", async () => {
    seed({ live: true, published: {} });
    await mountEditor();
    expect(publishButton()).toBeNull();
    expect(publishButton()).toBeNull();

    await setValue(contentInput(), "<p>v2</p>");
    expect(publishButton()).not.toBeNull();
    await click(publishButton());

    expect(mutations()).toEqual([
      "PUT /api/admin/pages/p1",
      "POST /api/admin/pages/p1/publish",
    ]);
    expect(server.published?.snap.content).toBe("<p>v2</p>");
    expect(server.revisions).toHaveLength(2);
    expect(pageText()).toContain(publishing.noticeSavedAndPublished);
    expect(publishButton()).toBeNull();
  });

  it("com alterações salvas não publicadas: publica sem salvar de novo", async () => {
    seed({
      live: true,
      published: {},
      draft: { content: "<p>saved only</p>" },
    });
    await mountEditor();

    expect(saveButton()).toBeNull();
    expect(publishButton()).not.toBeNull();

    await click(publishButton());

    expect(mutations()).toEqual(["POST /api/admin/pages/p1/publish"]);
    expect(pageText()).toContain(publishing.noticePublished);
    expect(publishButton()).toBeNull();
  });

  it("se o salvar deixa o rascunho igual ao que está no ar, a recusa 'sem alteração' é sucesso benigno", async () => {
    seed({
      live: true,
      published: {},
      draft: { content: "<p>saved only</p>" },
    });
    await mountEditor();

    // O usuário volta o texto ao que já está no ar: salvar iguala rascunho e publicado.
    await setValue(contentInput(), "<p>old</p>");
    await click(publishButton());

    expect(mutations()).toEqual([
      "PUT /api/admin/pages/p1",
      "POST /api/admin/pages/p1/publish",
    ]);
    expect(document.body.querySelector('[role="alert"]')).toBeNull();
    // O aviso descreve o resultado real (C1/A4): salvou, mas nada foi publicado.
    expect(pageText()).toContain(publishing.noticeSavedAlreadyLive);
    expect(pageText()).not.toContain(publishing.noticeSavedAndPublished);
    expect(server.revisions).toHaveLength(1);
  });

  it("Salvar, com o item no ar, grava o rascunho e não toca no ar", async () => {
    seed({ live: true, published: {} });
    await mountEditor();
    await setValue(contentInput(), "<p>draft only</p>");

    await click(saveButton());

    expect(mutations()).toEqual(["PUT /api/admin/pages/p1"]);
    expect(server.published?.snap.content).toBe("<p>old</p>");
    expect(server.draft.content).toBe("<p>draft only</p>");
    expect(await isLive()).toBe(true);
    expect(pageText()).toContain(publishing.noticeSavedNotPublished);
    expect(publishButton()).not.toBeNull();
  });

  it("o ⋯ só traz o que se aplica, com a lixeira por último", async () => {
    seed({ live: true, published: {} });
    await mountEditor();
    expect(await menuLabels()).toEqual([
      "Images (0)",
      editorCopyEn.versions,
      editorCopyEn.openLive,
      editorCopyEn.duplicate,
      publishing.switchTurnOff,
      pages.moveToTrash,
    ]);
  });

  it("Duplicar salva a edição antes e abre a cópia", async () => {
    seed({ live: true, published: {} });
    await mountEditor();
    await setValue(contentInput(), "<p>edited</p>");

    await chooseMenu(editorCopyEn.duplicate);

    expect(mutations()).toEqual([
      "PUT /api/admin/pages/p1",
      "POST /api/admin/pages/p1/duplicate",
    ]);
    expect(routerMock.push).toHaveBeenCalledWith("/admin/pages/copy-id");
  });

  it("endereço já usado: abre os dados com o erro no campo", async () => {
    seed({ published: {} });
    await mountEditor();
    server.failures.set("PUT /api/admin/pages/p1", {
      code: "CONFLICT",
      message: "Slug already in use",
    });
    await setValue(contentInput(), "<p>new</p>");
    await click(saveButton());

    expect(document.body.querySelector("#page-slug-error")?.textContent).toBe(
      pages.slugConflict,
    );
  });

  it("modo Página: mostra o texto não salvo sem salvar, e voltar ao Código mantém o editor", async () => {
    seed({ draft: { content: "<p>saved</p>" } });
    await mountEditor();
    const code = contentInput();
    await setValue(code, "<p>typed</p>");
    const writes = server.calls.filter(({ method }) => method !== "GET").length;

    await click(byTestId("editor-mode-page"));
    expect(byTestId("preview")?.textContent).toBe("<p>typed</p>");
    expect(byTestId("preview")?.dataset.page).toBe("p1");
    expect(byTestId("editor-mode-page")?.getAttribute("aria-pressed")).toBe(
      "true",
    );

    await click(byTestId("editor-mode-code"));
    expect(byTestId("preview")).toBeNull();
    // O mesmo elemento: o editor não foi desmontado, então desfazer e rolagem continuam.
    expect(contentInput()).toBe(code);
    expect(server.calls.filter(({ method }) => method !== "GET")).toHaveLength(
      writes,
    );
  });
});

/* -------------------------------------------------------------------------- */
/* Comparação de versão                                                        */
/* -------------------------------------------------------------------------- */

describe("PageEditorScreen: comparação de versão (A7, A8)", () => {
  it("pausa a barra com a dica; Voltar a editar devolve tudo intacto", async () => {
    seed({ live: true, published: {}, revisions: REVISION_ROWS });
    await mountEditor();
    await setValue(contentInput(), "<p>unsaved edit</p>");

    await compareVersion("r-old");

    expect(byTestId("revision-compare-bar")).not.toBeNull();
    expect(contentInput().hidden).toBe(true);
    expect(byTestId("diff-pane")).not.toBeNull();
    expect((byTestId("editor-data") as HTMLButtonElement).disabled).toBe(true);
    expect(saveButton()!.disabled).toBe(true);
    expect(publishButton()!.disabled).toBe(true);
    expect(menuButton()!.matches(":disabled")).toBe(true);
    expect(byTestId("editor-paused-hint")?.textContent).toBe(
      publishing.reasonInspecting,
    );
    // O código somente leitura tem nome próprio, distinto da região "Versões".
    expect(byTestId("diff-pane")?.getAttribute("aria-label")).toBe(
      revisions.versionCode,
    );
    expect(revisions.versionCode).not.toBe(revisions.title);
    // Restaurar indisponível por edição não salva, com o motivo ao lado.
    expect(byTestId("revision-restore-reason")?.textContent).toBe(
      revisions.restoreBlockedDirty,
    );
    expect(byTestId("diff-footer")?.textContent).toContain("Ana");
    // Os campos fora do código que o restaurar trocaria aparecem na barra.
    expect(byTestId("revision-field-name")?.textContent).toContain("Old title");

    const back = [...document.body.querySelectorAll("button")].find(
      (button) => button.textContent === revisions.backToEditing,
    );
    await click(back ?? null);

    expect(byTestId("revision-compare-bar")).toBeNull();
    expect(contentInput().value).toBe("<p>unsaved edit</p>");
    expect(contentInput().hidden).toBe(false);
    expect(saveButton()!.disabled).toBe(false);
    expect(mutations()).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* Selo da linha Rascunho                                                      */
/* -------------------------------------------------------------------------- */

describe("PageEditorScreen: selo da linha Rascunho", () => {
  const draftRow = () => byTestId("revision-row-draft")?.textContent ?? "";

  it("fora do ar, com o rascunho igual à versão publicada guardada: 'igual à publicada', não 'igual ao ar'", async () => {
    seed({ live: false, published: {} });
    await mountEditor();
    await chooseMenu(editorCopyEn.versions);

    expect(draftRow()).toContain(revisions.draftSameAsPublished);
    expect(draftRow()).not.toContain(revisions.draftSameAsLive);
  });

  it("no ar, com o rascunho igual à versão publicada: 'igual ao ar'", async () => {
    seed({ live: true, published: {} });
    await mountEditor();
    await chooseMenu(editorCopyEn.versions);

    expect(draftRow()).toContain(revisions.draftSameAsLive);
    expect(draftRow()).not.toContain(revisions.draftSameAsPublished);
  });
});

/* -------------------------------------------------------------------------- */
/* Restaurar e desfazer                                                        */
/* -------------------------------------------------------------------------- */

describe("PageEditorScreen: restaurar e Desfazer (A9, A10)", () => {
  const restoreButton = () =>
    [...document.body.querySelectorAll("button")].find(
      (button) => button.textContent === revisions.restoreAction,
    ) ?? null;

  it("a confirmação lista código e campos; confirmar restaura sem publicar e Desfazer devolve o rascunho anterior", async () => {
    seed({
      published: {},
      draft: { title: "Current title", content: "<p>current draft</p>" },
      revisions: REVISION_ROWS,
    });
    await mountEditor();
    const savedBeforeRestore = server.updatedAt;

    await compareVersion("r-old");
    expect(restoreButton()?.disabled).toBe(false);
    await click(restoreButton());

    // Confirmação: título com data e autor, frase "nada é publicado" e a lista de campos.
    const dialog = byTestId("confirm");
    expect(dialog?.textContent).toContain(revisions.confirmRestoreDescription);
    expect(byTestId("revision-restore-list")?.textContent).toContain(
      "Old title",
    );
    expect(byTestId("revision-restore-warning")).not.toBeNull();

    await click(byTestId("confirm-yes"));

    // Restaurou com o updatedAt carregado, no rascunho, e nada foi publicado nem ativado.
    expect(mutations()).toEqual([
      "POST /api/admin/pages/p1/revisions/r-old/restore",
    ]);
    expect(
      server.calls.find((call) => call.url.endsWith("/restore"))?.body,
    ).toEqual({ expectedUpdatedAt: savedBeforeRestore });
    expect(server.draft.title).toBe("Old title");
    expect(server.published?.snap.content).toBe("<p>old</p>");
    await openData();
    expect(titleInput().value).toBe("Old title");
    expect(contentInput().value).toBe("<p>older</p>");
    expect(byTestId("revision-compare-bar")).toBeNull();
    const restoredAt = server.updatedAt;
    expect(noticeText()).toContain(
      fillRevisionCopy(revisions.restored, {
        date: formatPanelDateTime("2026-10-10T08:15:00.000Z", undefined, "en"),
      }),
    );

    // Desfazer: regrava o rascunho anterior pelo salvar normal, com o updatedAt do restaurar.
    await click(noticeAction());

    expect(mutations()).toEqual([
      "POST /api/admin/pages/p1/revisions/r-old/restore",
      "PUT /api/admin/pages/p1",
    ]);
    const undoCall = server.calls.find((call) => call.method === "PUT")!;
    expect(undoCall.body).toMatchObject({
      title: "Current title",
      content: "<p>current draft</p>",
      expectedUpdatedAt: restoredAt,
    });
    expect(server.draft.title).toBe("Current title");
    expect(titleInput().value).toBe("Current title");
    expect(contentInput().value).toBe("<p>current draft</p>");
    expect(pageText()).toContain(revisions.undone);
    expect(noticeAction()).toBeNull();
  });

  it("restaurar com a pasta da versão excluída: o erro do servidor aparece e o formulário não muda", async () => {
    seed({
      published: {},
      draft: { title: "Current title" },
      revisions: REVISION_ROWS,
    });
    await mountEditor();
    server.failures.set("POST /api/admin/pages/p1/revisions/r-old/restore", {
      code: "NOT_FOUND",
      message: "Page folder was not found",
    });

    await compareVersion("r-old");
    await click(restoreButton());
    await click(byTestId("confirm-yes"));

    expect(pageText()).toContain("Page folder was not found");
    expect(server.draft.title).toBe("Current title");
    expect(noticeText()).toBe("");
  });

  it("Desfazer com a página alterada em outra sessão: erro de conflito e nada é sobrescrito", async () => {
    seed({
      published: {},
      draft: { title: "Current title" },
      revisions: REVISION_ROWS,
    });
    await mountEditor();
    await compareVersion("r-old");
    await click(restoreButton());
    await click(byTestId("confirm-yes"));

    // Outra sessão salva depois do restaurar: o updatedAt do Desfazer fica velho.
    bump();
    await click(noticeAction());

    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
      revisions.conflict,
    );
    expect(server.draft.title).toBe("Old title");
  });
});

/* -------------------------------------------------------------------------- */
/* Item novo                                                                   */
/* -------------------------------------------------------------------------- */

describe("PageEditorScreen: item novo", () => {
  it("sem nome: Salvar e Publicar não gravam, abrem os dados e dizem o que falta", async () => {
    seed();
    await mountEditor("new");
    // O modelo de página nova já traz uma imagem de exemplo.
    expect(await menuLabels()).toEqual(["Images (1)"]);

    await click(publishButton());
    expect(mutations()).toEqual([]);
    expect(titleInput()).not.toBeNull();
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
      pages.invalidForm,
    );

    await setValue(titleInput(), "Nova");
    expect(
      document.body.querySelector<HTMLInputElement>("#page-slug")!.value,
    ).toBe("nova");
    await click(saveButton());
    expect(mutations()).toEqual(["POST /api/admin/pages"]);
  });

  it("Criar grava o rascunho e vai para a página criada, sem ?created=1 e sem publicar", async () => {
    seed();
    await mountEditor("new");
    await openData();
    await setValue(titleInput(), "Nova");

    await click(saveButton());

    expect(mutations()).toEqual(["POST /api/admin/pages"]);
    expect(routerMock.replace).toHaveBeenCalledTimes(1);
    expect(routerMock.replace).toHaveBeenCalledWith("/admin/pages/new-id");
  });

  it("Publicar cria e publica numa só ação e vai para a página criada", async () => {
    seed();
    await mountEditor("new");
    await openData();
    await setValue(titleInput(), "Nova");

    await click(publishButton());

    expect(mutations()).toEqual([
      "POST /api/admin/pages",
      "POST /api/admin/pages/new-id/publish",
    ]);
    expect(routerMock.replace).toHaveBeenCalledTimes(1);
    expect(routerMock.replace).toHaveBeenCalledWith("/admin/pages/new-id");
    expect(server.live).toBe(true);
  });

  it("publicar falho depois de criar leva para a página criada (tentar de novo não duplica)", async () => {
    seed();
    await mountEditor("new");
    await openData();
    await setValue(titleInput(), "Nova");
    server.failures.set("POST /api/admin/pages/new-id/publish", {
      code: "VALIDATION_ERROR",
      message: "Referenced media is not ready",
    });

    await click(publishButton());

    expect(routerMock.replace).toHaveBeenCalledWith("/admin/pages/new-id");
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
      "Referenced media is not ready",
    );
  });
});
