import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DetailsPanel } from "@/components/Shared/DetailsPanel";
import { PanelCommonCopyProvider } from "@/components/Shared/PanelCommonCopy";
import { RequiredMark } from "@/components/Shared/RequiredMark";
import { getPanelDictionary } from "@/lib/i18n/panel";

/**
 * Textos comuns do painel: dentro do provider, os componentes compartilhados usam o idioma
 * configurado; fora dele (componente isolado), o padrão em inglês.
 */
describe("textos comuns do painel", () => {
  const ptBR = getPanelDictionary("pt-BR").common;

  it("usa o idioma do painel dentro do provider", () => {
    const html = renderToStaticMarkup(
      <PanelCommonCopyProvider copy={ptBR}>
        <DetailsPanel details={<RequiredMark />}>
          <p>conteúdo</p>
        </DetailsPanel>
      </PanelCommonCopyProvider>,
    );

    expect(html).toContain(">Detalhes<");
    expect(html).toContain('<span class="sr-only">obrigatório</span>');
  });

  it("usa o padrão em inglês fora do provider e respeita o texto explícito", () => {
    const html = renderToStaticMarkup(
      <DetailsPanel details={<RequiredMark />}>
        <p>content</p>
      </DetailsPanel>,
    );
    expect(html).toContain(">Details<");
    expect(html).toContain('<span class="sr-only">required</span>');

    const explicit = renderToStaticMarkup(
      <PanelCommonCopyProvider copy={ptBR}>
        <RequiredMark label="exigido" />
      </PanelCommonCopyProvider>,
    );
    expect(explicit).toContain('<span class="sr-only">exigido</span>');
  });
});
