"use client";

import { usePanelCommonCopy } from "@/components/Shared/PanelCommonCopy";

/**
 * Asterisco vermelho de campo obrigatório (Figma).
 * Uso: <label>Name <RequiredMark /></label>
 * O visual é o "*", o leitor de tela ouve o texto via sr-only: `label`, senão o `common.required`
 * do idioma do painel, senão "required" (fora do layout do painel, em testes isolados).
 */
export function RequiredMark({
  label,
}: {
  /** Texto anunciado ao leitor de tela (i18n do consumidor). */
  label?: string;
}) {
  const common = usePanelCommonCopy();
  const announced = label ?? common?.required ?? "required";
  return (
    <span
      className="text-destructive ms-0.5 inline-flex font-medium"
      data-testid="required-mark"
    >
      <span aria-hidden="true">*</span>
      <span className="sr-only">{announced}</span>
    </span>
  );
}
