/**
 * Textos e imagens que se trocam com um clique na página (modo Página do editor).
 *
 * O servidor marca o HTML da prévia (`markEditableContent`) e o painel acha, pelo mesmo número, o
 * trecho do código a trocar (`findEditableTexts`). Os dois lados usam a mesma busca sobre o mesmo
 * texto, então o número basta: a página isolada nunca informa posição nem HTML.
 *
 * A marca é um comentário antes do nó, e não uma tag em volta, para não alterar o que o CSS da
 * página enxerga (`:first-child`, `>`, `gap`). A moldura a remove depois de ler
 * (`previewFrame.ts`).
 *
 * ponytail: imagem de fundo (`url(...)` em CSS) não é marcada e se troca pela lista de imagens do
 * menu; marcar quando for pedido clicar em fundos.
 */
import { Parser } from "htmlparser2";

import { findMediaReferenceRanges } from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import { findPageColors, numberedColor } from "@/lib/Modules/Pages/pageColors";

export type EditableText = {
  /** Trecho do código, sem os espaços das pontas (que separam a frase do negrito ao lado). */
  from: number;
  to: number;
  /** Texto como aparece na tela: entidades resolvidas e espaços seguidos viram um. */
  value: string;
};

/** Espaços que o HTML junta num só. O `&nbsp;` fica de fora: ele aparece na tela. */
const HTML_SPACES = /[ \t\n\r\f]+/g;

/** Conteúdo que não é texto da página, onde o comentário apareceria escrito ou espaços contam. */
const SKIPPED = new Set([
  ..."head title script style template noscript iframe noembed noframes xmp plaintext".split(
    " ",
  ),
  ..."textarea select pre svg math".split(" "),
]);

export function normalizeText(value: string): string {
  return value.replace(HTML_SPACES, " ").replace(/^ | $/g, "");
}

function scan(html: string) {
  const texts: Array<EditableText & { start: number }> = [];
  const images: number[] = [];
  let skipped = 0;
  // O leitor divide um texto em pedaços (a cada entidade); pedaços vizinhos são o mesmo nó.
  let run: { start: number; end: number; value: string } | null = null;

  const closeRun = () => {
    if (!run) return;
    const { start, end, value } = run;
    run = null;
    const text = normalizeText(value);
    if (!text.trim()) return;
    const raw = html.slice(start, end);
    const from = start + raw.search(/[^ \t\n\r\f]/);
    texts.push({
      start,
      from,
      to: start + raw.replace(/[ \t\n\r\f]+$/, "").length,
      value: text,
    });
  };

  const parser = new Parser({
    onopentag(name) {
      closeRun();
      if (SKIPPED.has(name)) skipped += 1;
      if (name === "img" && !skipped) images.push(parser.startIndex);
    },
    onclosetag(name) {
      closeRun();
      if (SKIPPED.has(name)) skipped -= 1;
    },
    oncomment: closeRun,
    onprocessinginstruction: closeRun,
    ontext(value) {
      if (skipped) return;
      const end = parser.endIndex + 1;
      if (run && run.end === parser.startIndex) {
        run.end = end;
        run.value += value;
        return;
      }
      closeRun();
      run = { start: parser.startIndex, end, value };
    },
  });
  parser.end(html);
  closeRun();
  return { texts, images };
}

/** Textos editáveis, na ordem do código. A posição na lista é o número da marca. */
export function findEditableTexts(html: string): EditableText[] {
  return scan(html).texts.map(({ from, to, value }) => ({ from, to, value }));
}

/**
 * HTML com as marcas que a moldura lê e as cores trocadas por variáveis numeradas
 * (`pageColors.ts`). O número da imagem é a posição dela entre as referências de
 * mídia do código, a mesma que `PageEditorHandle.swapImage` recebe.
 */
export function markEditableContent(html: string): string {
  const { texts, images } = scan(html);
  const references = findMediaReferenceRanges(html);
  const marks = texts.map(({ start }, index) => ({
    at: start,
    end: start,
    mark: `<!--kastir:text:${index}-->`,
  }));
  findPageColors(html).forEach(({ from, to, value }, index) =>
    marks.push({ at: from, end: to, mark: numberedColor(index, value) }),
  );
  let reference = 0;
  for (const at of images) {
    const end = html.indexOf(">", at);
    while (reference < references.length && references[reference].from < at)
      reference += 1;
    // `src` sem aspas não é reconhecido como referência: a imagem fica sem marca.
    if (reference < references.length && references[reference].from <= end)
      marks.push({ at, end: at, mark: `<!--kastir:image:${reference}-->` });
  }

  let marked = "";
  let last = 0;
  for (const { at, end, mark } of marks.sort((a, b) => a.at - b.at)) {
    marked += html.slice(last, at) + mark;
    last = end;
  }
  return marked + html.slice(last);
}

/** Texto digitado na página, pronto para entrar no código: nunca vira tag nem entidade. */
export function escapeText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\u00a0/g, "&nbsp;");
}
