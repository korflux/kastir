// @vitest-environment jsdom

/**
 * A barra dos editores (`EditorHeader`) mostra, para cada estado de `getEditorHeaderState`, só o que se
 * aplica: "Salvar" com algo a salvar, "Publicar" com algo a publicar, o selo de situação, o menu `⋯`
 * e a dica de pausa em comparação. O mesmo componente atende Páginas e Scripts.
 */

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Trash2 } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

import {
  EditorFeedback,
  EditorHeader,
  type EditorHeaderBusy,
} from "@/lib/Modules/Revisions/Components/EditorHeader";
import {
  getEditorHeaderState,
  type EditorStateInput,
} from "@/lib/Modules/Revisions/Components/revisionEditorState";
import { editorCopyEn } from "@/lib/i18n/editorCopy";
import { getPanelDictionary } from "@/lib/i18n/panel";

import {
  byTestId,
  menuButton,
  noticeAction,
  noticeText,
  publishButton,
  saveButton,
  stateText,
} from "./fixtures/editorBar";

const pages = getPanelDictionary("en").pages;

/** Item fora do ar, sem edição na tela. */
const base: EditorStateInput = {
  live: false,
  hasUnpublishedChanges: false,
  isDirty: false,
  inspecting: false,
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  document.body.innerHTML = "";
});

async function mount(element: Parameters<Root["render"]>[0]) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(element));
}

/** Monta a barra para um estado e devolve os callbacks espiados. */
async function mountHeader(
  overrides: Partial<EditorStateInput> = {},
  options: { busy?: EditorHeaderBusy; mode?: "code" | "page" } = {},
) {
  const input = { ...base, ...overrides };
  const callbacks = {
    onData: vi.fn(),
    onPublish: vi.fn(),
    onSave: vi.fn(),
    onMode: vi.fn(),
  };
  await mount(
    createElement(EditorHeader, {
      back: { href: "/admin/pages", label: "Back" },
      busy: options.busy,
      copy: pages.publishing,
      dataHint: editorCopyEn.pageDataHint,
      menu: [
        {
          key: "trash",
          label: "Trash",
          icon: Trash2,
          destructive: true,
          onSelect: vi.fn(),
        },
      ],
      name: "Minha página",
      row: { live: input.live, pending: input.hasUnpublishedChanges },
      state: getEditorHeaderState(input),
      view: {
        mode: options.mode ?? "code",
        onMode: callbacks.onMode,
        device: "computer",
        onDevice: vi.fn(),
      },
      viewer: pages.viewer,
      onData: callbacks.onData,
      onPublish: callbacks.onPublish,
      onSave: callbacks.onSave,
    }),
  );
  return callbacks;
}

describe("EditorHeader: o que aparece em cada estado", () => {
  it.each([
    ["fora do ar, em dia", {}, false, true],
    ["fora do ar, com edição", { isDirty: true }, true, true],
    ["no ar, em dia", { live: true }, false, false],
    ["no ar, com edição", { live: true, isDirty: true }, true, true],
    [
      "no ar, com mudança salva não publicada",
      { live: true, hasUnpublishedChanges: true },
      false,
      true,
    ],
  ])("%s", async (_name, overrides, save, publish) => {
    await mountHeader(overrides);

    expect(Boolean(saveButton())).toBe(save);
    expect(Boolean(publishButton())).toBe(publish);
    // Nenhum controle visível fica apagado sem explicação (C4).
    expect(document.body.querySelector("button:disabled")).toBeNull();
  });

  it("o selo diz a situação, e edição não salva vem antes dela", async () => {
    await mountHeader({ live: true });
    expect(stateText()).toBe("Live");
    act(() => root?.unmount());
    container?.remove();

    await mountHeader({ live: true, isDirty: true });
    expect(stateText()).toBe(editorCopyEn.unsaved);
  });

  it("cada controle chama a própria ação", async () => {
    const callbacks = await mountHeader({ isDirty: true });

    await act(async () => saveButton()!.click());
    await act(async () => publishButton()!.click());
    await act(async () => byTestId("editor-data")!.click());
    await act(async () => byTestId("editor-mode-page")!.click());

    expect(callbacks.onSave).toHaveBeenCalledTimes(1);
    expect(callbacks.onPublish).toHaveBeenCalledTimes(1);
    expect(callbacks.onData).toHaveBeenCalledTimes(1);
    expect(callbacks.onMode).toHaveBeenCalledWith("page");
  });

  it("tamanho de tela só no modo Página", async () => {
    const device = () =>
      document.body.querySelector(`[aria-label="${pages.viewer.deviceLabel}"]`);
    await mountHeader();
    expect(device()).toBeNull();
    act(() => root?.unmount());
    container?.remove();

    await mountHeader({}, { mode: "page" });
    expect(device()).not.toBeNull();
  });
});

describe("EditorHeader: comparação de versão", () => {
  it("pausa a barra inteira e mostra a dica uma única vez", async () => {
    await mountHeader({ live: true, isDirty: true, inspecting: true });

    expect(saveButton()!.disabled).toBe(true);
    expect(publishButton()!.disabled).toBe(true);
    expect((byTestId("editor-data") as HTMLButtonElement).disabled).toBe(true);
    expect(menuButton()!.matches(":disabled")).toBe(true);
    expect(byTestId("editor-mode-code")).toBeNull();
    expect(byTestId("editor-paused-hint")?.textContent).toBe(
      pages.publishing.reasonInspecting,
    );
  });
});

describe("EditorHeader: operação em andamento", () => {
  it.each([
    ["saving", pages.publishing.buttonSaving, editorCopyEn.publish],
    ["publishing", editorCopyEn.save, pages.publishing.buttonPublishing],
    ["other", editorCopyEn.save, editorCopyEn.publish],
  ] as const)(
    "%s: tudo inerte e o texto certo",
    async (busy, save, publish) => {
      await mountHeader({ isDirty: true }, { busy });

      expect(saveButton()!.textContent).toBe(save);
      expect(publishButton()!.textContent).toBe(publish);
      expect(saveButton()!.disabled).toBe(true);
      expect(publishButton()!.disabled).toBe(true);
      expect(menuButton()!.matches(":disabled")).toBe(true);
    },
  );
});

describe("EditorFeedback", () => {
  const props = {
    closeLabel: "Fechar",
    error: null,
    notice: null,
    onClose: vi.fn(),
  };

  it("erro vira alerta e resultado vira status; sem ação não há botão de ação", async () => {
    await mount(
      createElement(EditorFeedback, {
        ...props,
        error: "Falhou",
        notice: "Salvo",
      }),
    );

    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
      "Falhou",
    );
    expect(byTestId("notice")?.getAttribute("role")).toBe("status");
    expect(noticeText()).toBe("Salvo");
    expect(noticeAction()).toBeNull();
  });

  it("a ação do aviso dispara uma vez e some com uma operação em curso", async () => {
    const onAction = vi.fn();
    const withAction = {
      ...props,
      notice: "Restaurado",
      action: { label: "Desfazer", onAction },
    };
    await mount(createElement(EditorFeedback, withAction));
    await act(async () => noticeAction()!.click());
    expect(onAction).toHaveBeenCalledTimes(1);

    await act(async () =>
      root!.render(
        createElement(EditorFeedback, { ...withAction, busy: true }),
      ),
    );
    expect(noticeAction()).toBeNull();
  });
});
