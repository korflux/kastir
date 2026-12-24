/**
 * Coluna de miniaturas do editor de código: cada linha que referencia uma imagem mostra a imagem
 * ao lado do número. Passar o mouse amplia e mostra o nome do arquivo; clicar (ou `Alt+Enter` com
 * o cursor na linha) chama `onSwap`. O endereço no código é texto comum: clicar nele só posiciona
 * o cursor, para que editar à mão nunca abra a troca.
 *
 * O CodeMirror marca as colunas como `aria-hidden`, então a miniatura fica fora da ordem do Tab e
 * o caminho por teclado é o atalho.
 */
import { type EditorState, RangeSet, StateField } from "@codemirror/state";
import { EditorView, gutter, GutterMarker, keymap } from "@codemirror/view";

import {
  findMediaReferenceRanges,
  imageLabel,
  isPreviewableImageUrl,
  type MediaReferenceRange,
} from "./mediaReferenceRanges";

/** Imagem de `url`, ou só o quadro com o ícone do CSS quando não dá para desenhar. */
function imageElement(url: string): HTMLElement {
  const frame = document.createElement("span");
  frame.className = "kastir-media-image";
  if (!isPreviewableImageUrl(url)) return frame;
  const image = document.createElement("img");
  image.alt = "";
  image.loading = "lazy";
  image.src = url;
  image.addEventListener("error", () => image.remove());
  frame.append(image);
  return frame;
}

/** Miniatura de uma linha: a primeira imagem e, se houver mais, a quantidade. */
class ThumbnailMarker extends GutterMarker {
  constructor(
    readonly url: string,
    readonly count: number,
    readonly hint: string,
  ) {
    super();
  }

  eq(other: ThumbnailMarker) {
    return this.url === other.url && this.count === other.count;
  }

  toDOM() {
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.className = "kastir-media-thumb";
    button.append(imageElement(this.url));
    if (this.count > 1) {
      const badge = document.createElement("span");
      badge.className = "kastir-media-count";
      badge.textContent = String(this.count);
      button.append(badge);
    }

    const zoom = document.createElement("span");
    zoom.className = "kastir-media-zoom";
    const name = document.createElement("strong");
    name.textContent = imageLabel(this.url);
    const hint = document.createElement("span");
    hint.textContent = this.hint;
    zoom.append(imageElement(this.url), name, hint);
    button.append(zoom);
    // `fixed`: a área rolável do editor cortaria a ampliação nas últimas linhas.
    button.addEventListener("mouseenter", () => {
      const { top, right } = button.getBoundingClientRect();
      zoom.style.left = `${right + 8}px`;
      zoom.style.top = `${Math.max(8, Math.min(top, window.innerHeight - 216))}px`;
    });
    return button;
  }
}

/** Referências do documento e as miniaturas por linha, recalculadas só quando o texto muda. */
function readReferences(state: EditorState, hint: string) {
  const ranges = findMediaReferenceRanges(state.doc.toString());
  const byLine = new Map<number, MediaReferenceRange[]>();
  for (const range of ranges) {
    const line = state.doc.lineAt(range.from).from;
    byLine.set(line, [...(byLine.get(line) ?? []), range]);
  }
  const markers = RangeSet.of(
    [...byLine].map(([line, [first, ...others]]) =>
      new ThumbnailMarker(
        state.sliceDoc(first.from, first.to),
        others.length + 1,
        hint,
      ).range(line),
    ),
  );
  return { ranges, markers };
}

/**
 * Extensão do editor. `onSwap` recebe todas as imagens da linha e o índice da que o cursor aponta
 * (0 no clique); quem chama abre o seletor.
 */
export function mediaReferenceGutter(
  onSwap: (ranges: MediaReferenceRange[], index: number) => void,
  hint: string,
) {
  const references = StateField.define({
    create: (state) => readReferences(state, hint),
    update: (value, transaction) =>
      transaction.docChanged ? readReferences(transaction.state, hint) : value,
  });

  const rangesWithin = (view: EditorView, from: number, to: number) =>
    view.state
      .field(references)
      .ranges.filter((range) => range.from >= from && range.from <= to);

  return [
    references,
    gutter({
      class: "kastir-media-gutter",
      markers: (view) => view.state.field(references).markers,
      domEventHandlers: {
        click(view, line, event) {
          if (!(event.target as Element).closest(".kastir-media-thumb"))
            return false;
          const ranges = rangesWithin(view, line.from, line.to);
          if (!ranges.length) return false;
          onSwap(ranges, 0);
          return true;
        },
      },
    }),
    keymap.of([
      {
        key: "Alt-Enter",
        run(view) {
          const { head } = view.state.selection.main;
          const line = view.state.doc.lineAt(head);
          const ranges = rangesWithin(view, line.from, line.to);
          if (!ranges.length) return false;
          const index = ranges.findIndex(
            (range) => head >= range.from && head <= range.to,
          );
          onSwap(ranges, Math.max(0, index));
          return true;
        },
      },
    ]),
    mediaGutterTheme,
  ];
}

const mediaGutterTheme = EditorView.theme({
  ".kastir-media-gutter .cm-gutterElement": {
    padding: "0 0.375rem 0 0.125rem",
  },
  ".kastir-media-thumb": {
    position: "relative",
    display: "block",
    width: "1.75rem",
    height: "1.25rem",
    marginTop: "1px",
    cursor: "pointer",
  },
  ".kastir-media-thumb:hover > .kastir-media-image": {
    outline: "2px solid var(--color-brand)",
  },
  ".kastir-media-image": {
    display: "block",
    width: "100%",
    height: "100%",
    overflow: "hidden",
    borderRadius: "0.25rem",
    border: "1px solid var(--border)",
    // Quadro com "montanha": aparece quando a imagem não pode ser desenhada aqui.
    background:
      "linear-gradient(135deg, transparent 50%, var(--muted-foreground) 50%) center / 45% 45% no-repeat var(--card)",
  },
  ".kastir-media-image img": {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    background: "var(--card)",
  },
  ".kastir-media-count": {
    position: "absolute",
    right: "-0.375rem",
    bottom: "-0.25rem",
    padding: "0 0.25rem",
    borderRadius: "999px",
    background: "var(--foreground)",
    color: "var(--background)",
    fontSize: "0.625rem",
    lineHeight: "1.4",
  },
  ".kastir-media-zoom": {
    display: "none",
    position: "fixed",
    zIndex: "30",
    width: "15rem",
    gap: "0.25rem",
    padding: "0.5rem",
    borderRadius: "0.625rem",
    border: "1px solid var(--border)",
    background: "var(--popover)",
    color: "var(--muted-foreground)",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.25)",
    fontFamily: "var(--font-geist-sans), sans-serif",
    fontSize: "0.75rem",
    lineHeight: "1.4",
    textAlign: "left",
    whiteSpace: "normal",
    pointerEvents: "none",
  },
  ".kastir-media-zoom .kastir-media-image": { height: "8.5rem" },
  ".kastir-media-zoom img": { objectFit: "contain" },
  ".kastir-media-zoom strong": {
    color: "var(--foreground)",
    fontWeight: "600",
    overflowWrap: "anywhere",
  },
  ".kastir-media-thumb:hover .kastir-media-zoom": { display: "grid" },
});
