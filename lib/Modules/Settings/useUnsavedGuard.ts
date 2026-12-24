import { useEffect } from "react";

/**
 * Segura a saída enquanto houver mudança não salva: fechar ou recarregar a aba pede confirmação do
 * navegador, e um clique em link interno é barrado e avisa por `onBlocked`. A captura no documento
 * roda antes do `next/link`, então vale também para o menu lateral, sem que ele saiba da tela.
 * ponytail: navegação por código (busca Ctrl K, botão voltar) não passa por aqui; tratar quando o
 * App Router oferecer bloqueio de navegação.
 */
export function useUnsavedGuard(
  dirty: boolean,
  onBlocked: () => void,
  /** Links com este seletor passam (trocam só o que está na própria tela). */
  allowSelector: string,
): void {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      if (
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      if (link.matches(allowSelector)) return;
      event.preventDefault();
      event.stopPropagation();
      onBlocked();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [allowSelector, dirty, onBlocked]);
}
