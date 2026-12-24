/** Mantém o popover aberto enquanto a mutação assíncrona ainda pode falhar. */
export function canChangeQuickEditOpen(
  nextOpen: boolean,
  saving: boolean,
): boolean {
  return nextOpen || !saving;
}

/**
 * Edição rápida aberta por outro controle (o menu `⋯` da linha): sem gatilho próprio, já nasce aberta
 * presa a `anchor` e avisa ao fechar, para a lista desmontá-la. Sem `anchor`, o popover mostra o raio.
 */
export type QuickEditAnchorProps = {
  anchor?: HTMLElement | null;
  onClose?: () => void;
};
