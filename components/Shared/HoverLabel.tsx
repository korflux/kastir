"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Nome dos botões só de ícone, mostrado na hora ao passar o mouse ou chegar pelo teclado.
 *
 * Um único elemento para o painel inteiro: qualquer controle com `data-tip` ganha o rótulo, inclusive
 * linhas de lista (que cortam o que passa da borda) e gatilhos de menu. É só visual: o nome acessível
 * continua no `aria-label` do próprio controle. No toque não aparece.
 */
export function HoverLabel() {
  const ref = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<{ text: string; rect: DOMRect } | null>(
    null,
  );

  useEffect(() => {
    const show = (target: EventTarget | null) => {
      const element =
        target instanceof Element
          ? target.closest<HTMLElement>("[data-tip]")
          : null;
      setLabel(
        element
          ? {
              text: element.dataset.tip ?? "",
              rect: element.getBoundingClientRect(),
            }
          : null,
      );
    };
    const onPointer = (event: PointerEvent) =>
      show(event.pointerType === "touch" ? null : event.target);
    const onFocus = (event: FocusEvent) =>
      show(
        event.target instanceof Element &&
          event.target.matches(":focus-visible")
          ? event.target
          : null,
      );
    const hide = () => setLabel(null);
    document.addEventListener("pointerover", onPointer);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", hide);
    document.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("pointerover", onPointer);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", hide);
      document.removeEventListener("scroll", hide, true);
    };
  }, []);

  useEffect(() => {
    const box = ref.current;
    if (!box || !label) return;
    const { rect } = label;
    const left = rect.left + rect.width / 2 - box.offsetWidth / 2;
    const max = window.innerWidth - box.offsetWidth - 8;
    box.style.left = `${Math.max(8, Math.min(left, max))}px`;
    box.style.top = `${rect.bottom + 40 > window.innerHeight ? rect.top - 34 : rect.bottom + 6}px`;
  }, [label]);

  if (!label?.text) return null;
  return (
    <div
      aria-hidden
      className="bg-foreground text-background pointer-events-none fixed z-[70] rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap"
      ref={ref}
    >
      {label.text}
    </div>
  );
}
