/**
 * Abre o menu `⋯` de uma linha das listagens (Páginas, Scripts, Split tests) no jsdom e lê os itens.
 * O menu real (Base UI) renderiza em portal no `body`, por isso a busca não é dentro da linha.
 */
import { act } from "react";

/** Linhas da lista, na ordem da tela. */
export const contentRows = (container: ParentNode): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>('[data-testid="content-row"]'),
];

const settle = () =>
  act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 40));
  });

/** Clica no `⋯` e devolve os itens do menu aberto, na ordem da tela. */
export async function openRowMenu(row: HTMLElement): Promise<HTMLElement[]> {
  const trigger = row.querySelector<HTMLButtonElement>(
    '[aria-haspopup="menu"]',
  );
  if (!trigger) throw new Error("botão ⋯ não encontrado na linha");
  await act(async () => trigger.click());
  await settle();
  return [
    ...document.body.querySelectorAll<HTMLElement>(
      '[data-slot="dropdown-menu-item"]',
    ),
  ];
}

/** Abre o `⋯` da linha e escolhe o item pelo texto visível. */
export async function chooseRowAction(
  row: HTMLElement,
  label: string,
): Promise<void> {
  const items = await openRowMenu(row);
  const item = items.find((candidate) => candidate.textContent === label);
  if (!item) {
    throw new Error(
      `item "${label}" ausente; há: ${items.map((i) => i.textContent).join(", ")}`,
    );
  }
  await act(async () => item.click());
  await settle();
}
