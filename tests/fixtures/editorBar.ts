/**
 * Leitura e uso da barra dos editores de Páginas e Scripts no jsdom: botões que só existem quando se
 * aplicam, o menu `⋯` e os diálogos de dados e de versões. Tudo é buscado no `body`, porque menu e
 * diálogos do Base UI renderizam em portal.
 */
import { act } from "react";

import { editorCopyEn } from "@/lib/i18n/editorCopy";
import { getPanelDictionary } from "@/lib/i18n/panel";

import { openRowMenu } from "./rowMenu";

const TURN_OFF = getPanelDictionary("en").pages.publishing.switchTurnOff;

export const byTestId = (id: string) =>
  document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
export const saveButton = () =>
  byTestId("editor-save") as HTMLButtonElement | null;
export const publishButton = () =>
  byTestId("editor-publish") as HTMLButtonElement | null;
export const menuButton = () =>
  document.body.querySelector<HTMLButtonElement>(
    '[data-testid="editor-menu"] [aria-haspopup="menu"]',
  );
/** Selo ao lado do nome: "Unsaved", "Live" ou "Draft". */
export const stateText = () => byTestId("editor-state")?.textContent ?? "";
export const isUnsaved = () => stateText().includes(editorCopyEn.unsaved);
/** Texto do aviso flutuante de resultado. */
export const noticeText = () => byTestId("notice")?.textContent ?? "";
/** Ação do aviso (Desfazer): o botão com texto; o de fechar só tem ícone. */
export const noticeAction = () =>
  [...(byTestId("notice")?.querySelectorAll("button") ?? [])].find(
    (button) => button.textContent,
  ) ?? null;

/** Deixa as cadeias de promessas, efeitos e portais assentarem. */
export async function flush() {
  for (let index = 0; index < 5; index += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/** Itens do `⋯`, na ordem da tela, com o menu fechado de novo. */
export async function menuLabels(): Promise<string[]> {
  const items = await openRowMenu(byTestId("editor-menu")!);
  const labels = items.map((item) => item.textContent ?? "");
  await act(async () => {
    items[0]?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
    );
  });
  await flush();
  return labels;
}

/** No ar segundo a tela: só o que está no ar pode ser tirado do ar. */
export const isLive = async () => (await menuLabels()).includes(TURN_OFF);

/** Escolhe um item do `⋯` pelo texto. */
export async function chooseMenu(label: string) {
  const items = await openRowMenu(byTestId("editor-menu")!);
  const item = items.find((candidate) => candidate.textContent === label);
  if (!item)
    throw new Error(
      `item "${label}" ausente; há: ${items.map((i) => i.textContent).join(", ")}`,
    );
  await act(async () => item.click());
  await flush();
}

/** Abre o diálogo de dados (nome, endereço, onde roda), se ainda não estiver aberto. */
export async function openData() {
  if (document.body.querySelector("#page-title, #snippet-name")) return;
  await act(async () => byTestId("editor-data")!.click());
  await flush();
}

/** Abre Versões e escolhe a linha, o que leva à comparação. */
export async function compareVersion(id: string) {
  await chooseMenu(editorCopyEn.versions);
  await act(async () =>
    document.body
      .querySelector<HTMLElement>(`[data-testid="revision-row-${id}"] button`)!
      .click(),
  );
  await flush();
}
