"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { PanelDictionary } from "@/lib/i18n/panel";

/**
 * Textos comuns do painel (`PanelDictionary["common"]`) para componentes compartilhados que
 * aparecem em vários módulos (Details, marca de obrigatório, seletor de mídia). O layout do
 * painel injeta a seção no idioma configurado, e os componentes leem por `usePanelCommonCopy`
 * em vez de receber o texto por props em cada tela.
 *
 * Fora do provider (testes de componente isolado) o hook devolve `null`, e cada componente usa
 * o próprio texto padrão em inglês.
 */
const PanelCommonCopyContext = createContext<PanelDictionary["common"] | null>(
  null,
);

export function PanelCommonCopyProvider({
  copy,
  children,
}: {
  copy: PanelDictionary["common"];
  children: ReactNode;
}) {
  return (
    <PanelCommonCopyContext.Provider value={copy}>
      {children}
    </PanelCommonCopyContext.Provider>
  );
}

/** Textos comuns do idioma do painel, ou `null` fora do layout do painel. */
export function usePanelCommonCopy(): PanelDictionary["common"] | null {
  return useContext(PanelCommonCopyContext);
}
