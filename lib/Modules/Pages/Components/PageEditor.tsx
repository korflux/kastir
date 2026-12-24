"use client";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";

import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  isolateHistory,
  undo,
} from "@codemirror/commands";
import { html } from "@codemirror/lang-html";
import {
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import { lintKeymap } from "@codemirror/lint";
import {
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  highlightSelectionMatches,
  openSearchPanel,
  replaceAll,
  replaceNext,
  search,
  SearchQuery,
  searchKeymap,
  setSearchQuery,
} from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import {
  crosshairCursor,
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  placeholder as editorPlaceholder,
  rectangularSelection,
  runScopeHandlers,
  type Panel,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";

import { MediaPickerDialog } from "@/components/Shared/MediaPickerDialog";
import { NoticeToast } from "@/components/Shared/NoticeToast";
import { usePanelCommonCopy } from "@/components/Shared/PanelCommonCopy";

import { mediaReferenceGutter } from "./mediaReferenceGutter";
import {
  findMediaReferenceRanges,
  type MediaReferenceRange,
} from "./mediaReferenceRanges";

/** Cores da sintaxe, por tema: as variáveis `--code-*` ficam em `app/globals.css`. */
const SYNTAX_COLORS = {
  tag: "var(--code-tag)",
  attribute: "var(--code-attribute)",
  string: "var(--code-string)",
  comment: "var(--code-comment)",
  keyword: "var(--code-keyword)",
  number: "var(--code-number)",
};

export const syntaxHighlightStyle = HighlightStyle.define([
  { tag: tags.tagName, color: SYNTAX_COLORS.tag },
  { tag: tags.angleBracket, color: SYNTAX_COLORS.tag },
  { tag: tags.attributeName, color: SYNTAX_COLORS.attribute },
  { tag: tags.attributeValue, color: SYNTAX_COLORS.string },
  { tag: tags.string, color: SYNTAX_COLORS.string },
  { tag: tags.comment, color: SYNTAX_COLORS.comment, fontStyle: "italic" },
  { tag: tags.keyword, color: SYNTAX_COLORS.keyword },
  { tag: tags.number, color: SYNTAX_COLORS.number },
]);

/**
 * Tema compartilhado pelos editores de código editável e de revisão.
 * O diff usa as mesmas cores de sintaxe; só acrescenta acentos de linha/gutter.
 */
export function createPanelEditorTheme(dark: boolean, fill = false) {
  return EditorView.theme(
    {
      "&": {
        color: "var(--foreground)",
        backgroundColor: "var(--card)",
        // fill: ocupa a coluna inteira do Pages EDIT (não trava em 28rem).
        height: fill ? "100%" : "28rem",
        minHeight: fill ? "100%" : "28rem",
        fontSize: "0.875rem",
        position: "relative",
      },
      "&.cm-focused": {
        outline: "none",
      },
      // Float the search panel over the top-right corner instead of the
      // default sticky bar, which reserves flow height and pushes content.
      ".cm-panels.cm-panels-top": {
        position: "absolute",
        top: "0.5rem",
        right: "0.5rem",
        left: "auto",
        width: "auto",
        border: "none",
        background: "transparent",
        zIndex: "20",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily:
          "var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
        lineHeight: "1.55",
        ...(fill ? { height: "100%", minHeight: "100%" } : {}),
      },
      ".cm-content": {
        caretColor: "var(--foreground)",
        minHeight: fill ? "100%" : "28rem",
        padding: "0.75rem 0",
      },
      ".cm-line": {
        padding: "0 0.75rem",
      },
      ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: "var(--foreground)",
      },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
        {
          backgroundColor:
            "color-mix(in oklab, var(--foreground) 22%, transparent)",
        },
      ".cm-activeLine": {
        backgroundColor:
          "color-mix(in oklab, var(--foreground) 6%, transparent)",
      },
      ".cm-gutters": {
        backgroundColor: "var(--muted)",
        color: "var(--muted-foreground)",
        border: "none",
        borderRight: "1px solid var(--border)",
      },
      // O marcador fica em um gutter separado para não inserir caracteres no
      // documento e preservar a indentação original do código revisado.
      ".kastir-diff-gutter": {
        backgroundColor: "var(--muted)",
        color: "var(--muted-foreground)",
        borderRight: "1px solid var(--border)",
        minWidth: "1.25rem",
        textAlign: "center",
      },
      ".kastir-diff-marker-added": {
        color: "var(--color-brand)",
        fontWeight: "700",
      },
      ".kastir-diff-marker-removed": {
        color: "var(--destructive)",
        fontWeight: "700",
      },
      ".kastir-diff-line-added": {
        backgroundColor:
          "color-mix(in oklab, var(--color-brand) 12%, transparent)",
      },
      ".kastir-diff-line-removed": {
        backgroundColor:
          "color-mix(in oklab, var(--destructive) 12%, transparent)",
      },
      ".kastir-diff-word-added": {
        backgroundColor:
          "color-mix(in oklab, var(--color-brand) 28%, transparent)",
      },
      ".kastir-diff-word-removed": {
        backgroundColor:
          "color-mix(in oklab, var(--destructive) 28%, transparent)",
      },
      ".cm-activeLineGutter": {
        backgroundColor:
          "color-mix(in oklab, var(--foreground) 6%, transparent)",
        color: "var(--foreground)",
      },
      ".cm-placeholder": {
        color: "var(--muted-foreground)",
        fontStyle: "italic",
      },
      ".kastir-search-panel": {
        display: "flex",
        flexDirection: "column",
        gap: "0.375rem",
        padding: "0.375rem 0.5rem",
        borderRadius: "0.5rem",
        border: "1px solid var(--border)",
        background: "var(--card)",
        boxShadow: "0 2px 10px rgba(0, 0, 0, 0.15)",
      },
      ".kastir-search-panel__row, .kastir-search-panel__advanced": {
        display: "flex",
        alignItems: "center",
        gap: "0.25rem",
        flexWrap: "wrap",
      },
      ".kastir-search-panel__field": {
        color: "var(--foreground)",
        backgroundColor: "var(--background)",
        border: "1px solid var(--border)",
        borderRadius: "0.25rem",
        padding: "0.125rem 0.375rem",
        fontSize: "0.8125rem",
        width: "9rem",
      },
      ".kastir-search-panel__count": {
        color: "var(--muted-foreground)",
        fontSize: "0.75rem",
        minWidth: "1.5rem",
        textAlign: "center",
      },
      ".kastir-search-panel__button": {
        color: "var(--foreground)",
        background: "transparent",
        border: "1px solid transparent",
        borderRadius: "0.25rem",
        padding: "0.125rem 0.375rem",
        cursor: "pointer",
        fontSize: "0.8125rem",
      },
      ".kastir-search-panel__button:hover": {
        background: "color-mix(in oklab, var(--foreground) 8%, transparent)",
      },
      ".kastir-search-panel__checkbox": {
        display: "inline-flex",
        alignItems: "center",
        gap: "0.25rem",
        color: "var(--muted-foreground)",
        fontSize: "0.75rem",
      },
    },
    { dark },
  );
}

/** Mantém o termo escolhido ao reabrir a busca, mesmo após substituir o texto selecionado. */
export function shouldPreserveSearchQuery(
  previousQuery: SearchQuery,
  nextQuery: SearchQuery,
): boolean {
  // Query vazia permite que o CodeMirror derive o termo da seleção atual.
  return previousQuery.search.length > 0 && !nextQuery.eq(previousQuery);
}

function openSearchPanelPreservingQuery(view: EditorView): boolean {
  const previousQuery = getSearchQuery(view.state);
  const handled = openSearchPanel(view);

  // O CodeMirror usa a seleção atual como novo termo; depois de um replace-all,
  // isso pode trocar "hello" pelo texto de reposição e perder a intenção da busca.
  if (shouldPreserveSearchQuery(previousQuery, getSearchQuery(view.state))) {
    view.dispatch({ effects: setSearchQuery.of(previousQuery) });
  }

  return handled;
}

/**
 * Custom search panel: default state exposes only field + match count +
 * previous/next + close (4 controls) — replace and case/regex/whole-word
 * live behind a discrete toggle, closed by default. Positioned top-right via
 * `.cm-panels.cm-panels-top` overrides in `createPanelEditorTheme`.
 */
function buildSearchPanel(view: EditorView): Panel {
  const initialQuery = getSearchQuery(view.state);
  let lastQuery = initialQuery;

  const dom = document.createElement("div");
  dom.className = "kastir-search-panel";
  dom.setAttribute("role", "search");
  dom.setAttribute("aria-label", "Find in editor");

  function button(label: string, ariaLabel: string, onClick: () => void) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.setAttribute("aria-label", ariaLabel);
    el.className = "kastir-search-panel__button";
    el.addEventListener("click", onClick);
    return el;
  }

  function textField(value: string, ariaLabel: string) {
    const el = document.createElement("input");
    el.type = "text";
    el.value = value;
    el.placeholder = ariaLabel;
    el.setAttribute("aria-label", ariaLabel);
    el.className = "kastir-search-panel__field";
    return el;
  }

  function checkbox(labelText: string, ariaLabel: string, checked: boolean) {
    const label = document.createElement("label");
    label.className = "kastir-search-panel__checkbox";
    label.title = ariaLabel;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = checked;
    input.setAttribute("aria-label", ariaLabel);
    label.append(input, document.createTextNode(labelText));
    return { label, input };
  }

  const searchField = textField(initialQuery.search, "Find");
  // CodeMirror usa este marcador para focar o campo principal ao abrir o painel.
  searchField.setAttribute("main-field", "true");
  const countLabel = document.createElement("span");
  countLabel.className = "kastir-search-panel__count";
  countLabel.setAttribute("aria-live", "polite");

  const prevButton = button("‹", "Previous match", () => findPrevious(view));
  const nextButton = button("›", "Next match", () => findNext(view));
  const closeButton = button("×", "Close search", () => {
    closeSearchPanel(view);
    view.focus();
  });

  const advancedRow = document.createElement("div");
  advancedRow.className = "kastir-search-panel__advanced";
  advancedRow.hidden = true;

  const toggleButton = button("⋯", "Toggle search options", () => {
    advancedRow.hidden = !advancedRow.hidden;
    toggleButton.setAttribute("aria-expanded", String(!advancedRow.hidden));
  });
  toggleButton.setAttribute("aria-expanded", "false");

  const replaceField = textField(initialQuery.replace, "Replace");
  const replaceButton = button("Replace", "Replace next match", () =>
    replaceNext(view),
  );
  const replaceAllButton = button("Replace all", "Replace all matches", () =>
    replaceAll(view),
  );
  const caseSensitive = checkbox(
    "Aa",
    "Match case",
    initialQuery.caseSensitive,
  );
  const regexp = checkbox(".*", "Regular expression", initialQuery.regexp);
  const wholeWord = checkbox("Ab", "Whole word", initialQuery.wholeWord);

  const mainRow = document.createElement("div");
  mainRow.className = "kastir-search-panel__row";
  mainRow.append(
    searchField,
    countLabel,
    prevButton,
    nextButton,
    toggleButton,
    closeButton,
  );

  advancedRow.append(
    replaceField,
    replaceButton,
    replaceAllButton,
    caseSensitive.label,
    regexp.label,
    wholeWord.label,
  );

  dom.append(mainRow, advancedRow);

  function currentQuery(): SearchQuery {
    return new SearchQuery({
      search: searchField.value,
      replace: replaceField.value,
      caseSensitive: caseSensitive.input.checked,
      regexp: regexp.input.checked,
      wholeWord: wholeWord.input.checked,
    });
  }

  function commit() {
    const query = currentQuery();
    // Do not touch `lastQuery` here — `update()` below is the single place
    // that syncs it, from the effect this dispatch produces. Setting it
    // eagerly would make the eq-check there always pass and the count/field
    // sync would silently never run.
    if (query.eq(lastQuery)) return;
    view.dispatch({ effects: setSearchQuery.of(query) });
  }

  function updateCount() {
    const query = getSearchQuery(view.state);
    if (!query.valid) {
      countLabel.textContent = "";
      return;
    }
    let count = 0;
    const cursor = query.getCursor(view.state);
    while (!cursor.next().done && count < 1000) count += 1;
    countLabel.textContent = String(count);
  }

  for (const field of [searchField, replaceField]) {
    field.addEventListener("input", commit);
  }
  for (const { input } of [caseSensitive, regexp, wholeWord]) {
    input.addEventListener("change", commit);
  }

  dom.addEventListener("keydown", (event) => {
    if (runScopeHandlers(view, event, "search-panel")) {
      event.preventDefault();
      return;
    }
    if (event.key === "Enter" && event.target === searchField) {
      event.preventDefault();
      (event.shiftKey ? findPrevious : findNext)(view);
    } else if (event.key === "Enter" && event.target === replaceField) {
      event.preventDefault();
      replaceNext(view);
    }
  });

  updateCount();

  return {
    dom,
    top: true,
    mount() {
      searchField.focus();
      searchField.select();
    },
    update(update) {
      let queryChanged = false;
      for (const tr of update.transactions) {
        for (const effect of tr.effects) {
          if (effect.is(setSearchQuery) && !effect.value.eq(lastQuery)) {
            lastQuery = effect.value;
            searchField.value = lastQuery.search;
            replaceField.value = lastQuery.replace;
            caseSensitive.input.checked = lastQuery.caseSensitive;
            regexp.input.checked = lastQuery.regexp;
            wholeWord.input.checked = lastQuery.wholeWord;
            queryChanged = true;
          }
        }
      }
      if (queryChanged || update.docChanged) updateCount();
    },
  };
}

function isDocumentDark(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

export type PageEditorHandle = {
  /** Abre a troca da imagem na posição `index` entre as referências do código. */
  swapImage: (index: number) => void;
  /**
   * Troca os trechos num passo só e mostra `notice` com Desfazer. Devolve false, sem alterar nada,
   * quando o código já não tem `expected` em alguma das posições. Sem `notice`, quem chamou mostra
   * o próprio Desfazer e usa `undo`.
   */
  replaceText: (changes: TextChange[], notice: string | null) => boolean;
  /** Desfaz a última edição do código. */
  undo: () => void;
};

export type TextChange = {
  from: number;
  to: number;
  expected: string;
  insert: string;
};

export function PageEditor({
  ref,
  hidden = false,
  value,
  onChange,
  ariaLabel = "Page HTML, CSS and JavaScript content",
  placeholder = "Paste or type HTML, CSS and JavaScript here…",
  /** Preenche o painel pai (Pages EDIT) em vez da altura fixa de 28rem. */
  fill = false,
  /**
   * Textos do seletor de imagem. Título e confirmar têm padrão em inglês; cancelar (rodapé) e
   * fechar (X do canto) são obrigatórios e separados, como no `ConfirmDialog` (fase 4, A3). O
   * editor não recebe o dicionário do painel, então quem o usa passa os rótulos, como `ariaLabel`
   * e `placeholder`.
   */
  mediaTitle = "Choose image",
  mediaSelectLabel = "Select",
  mediaCancelLabel,
  mediaCloseLabel,
}: {
  ref?: Ref<PageEditorHandle>;
  /** Esconde o código sem desmontar: preserva desfazer, seleção, rolagem e a troca de imagem. */
  hidden?: boolean;
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  fill?: boolean;
  mediaTitle?: string;
  mediaSelectLabel?: string;
  mediaCancelLabel: string;
  mediaCloseLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const initialValueRef = useRef(value);
  const ariaLabelRef = useRef(ariaLabel);
  const placeholderRef = useRef(placeholder);
  const fillRef = useRef(fill);
  const copy = usePanelCommonCopy()?.mediaPicker;
  const swapHintRef = useRef(copy?.swapHint ?? "Click to swap (Alt+Enter)");
  /** Troca em andamento: as imagens da linha, com o endereço atual, e qual delas será trocada. */
  const [swap, setSwap] = useState<{
    targets: Array<MediaReferenceRange & { url: string }>;
    index: number;
  } | null>(null);
  /** Aviso com Desfazer, só até a próxima edição: depois dela, desfazer reverteria outra coisa. */
  const [swapped, setSwapped] = useState<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  /** Abre o seletor para as referências dadas, com o endereço atual de cada uma. */
  const openSwap = (ranges: MediaReferenceRange[], index: number) => {
    const current = viewRef.current;
    if (!current) return;
    setSwap({
      targets: ranges.map((range) => ({
        ...range,
        url: current.state.sliceDoc(range.from, range.to),
      })),
      index,
    });
  };

  useImperativeHandle(ref, () => ({
    swapImage(index) {
      const range = findMediaReferenceRanges(
        viewRef.current?.state.doc.toString() ?? "",
      )[index];
      if (range) openSwap([range], 0);
    },
    replaceText(changes, notice) {
      const view = viewRef.current;
      if (
        !view ||
        changes.some(
          ({ from, to, expected }) =>
            view.state.sliceDoc(from, to) !== expected,
        )
      )
        return false;
      view.dispatch({
        changes: changes.map(({ from, to, insert }) => ({ from, to, insert })),
        // Passo próprio no histórico: Desfazer reverte só esta troca.
        annotations: isolateHistory.of("full"),
      });
      setSwapped(notice);
      return true;
    },
    undo() {
      if (viewRef.current) undo(viewRef.current);
    },
  }));

  const undoSwap = () => {
    const view = viewRef.current;
    if (!view) return;
    undo(view);
    view.focus();
  };

  useEffect(() => {
    fillRef.current = fill;
  }, [fill]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const themeCompartment = new Compartment();
    const fillMode = fillRef.current;

    const state = EditorState.create({
      doc: initialValueRef.current,
      extensions: [
        // Recomposed from `basicSetup` (codemirror package) minus its default
        // searchKeymap-driven panel — search() below supplies our own panel
        // via createPanel instead of the built-in "cheio de botão" one.
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        foldGutter(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        bracketMatching(),
        closeBrackets(),
        autocompletion(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        search({ createPanel: buildSearchPanel, top: true }),
        keymap.of([
          { key: "Mod-f", run: openSearchPanelPreservingQuery },
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap.filter(({ key }) => key !== "Mod-f"),
          ...historyKeymap,
          ...foldKeymap,
          ...completionKeymap,
          ...lintKeymap,
        ]),
        html(),
        syntaxHighlighting(syntaxHighlightStyle),
        mediaReferenceGutter(openSwap, swapHintRef.current),
        keymap.of([indentWithTab]),
        editorPlaceholder(placeholderRef.current),
        themeCompartment.of(createPanelEditorTheme(isDocumentDark(), fillMode)),
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            setSwapped(null);
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: container });
    view.dom.setAttribute("role", "textbox");
    view.dom.setAttribute("aria-multiline", "true");
    view.dom.setAttribute("aria-label", ariaLabelRef.current);
    viewRef.current = view;

    const themeObserver = new MutationObserver(() => {
      view.dispatch({
        effects: themeCompartment.reconfigure(
          createPanelEditorTheme(isDocumentDark(), fillRef.current),
        ),
      });
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      themeObserver.disconnect();
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || view.state.doc.toString() === value) return;

    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
    });
  }, [value]);

  return (
    <>
      <div
        className={
          hidden
            ? "hidden"
            : fill
              ? "flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-transparent"
              : "border-border bg-card text-card-foreground overflow-hidden rounded-lg border"
        }
      >
        <div
          className={
            fill
              ? // Cadeia h-full até o .cm-editor — preenche a tela do editor.
                "flex min-h-0 flex-1 cursor-text flex-col [&_.cm-editor]:h-full [&_.cm-editor]:min-h-0"
              : "min-h-[28rem] cursor-text [&_.cm-editor]:h-[28rem] [&_.cm-editor]:max-h-[28rem]"
          }
          onClick={() => viewRef.current?.focus()}
        >
          <div
            className={
              fill ? "min-h-0 flex-1 [&_.cm-editor]:h-full" : undefined
            }
            ref={containerRef}
          />
        </div>
      </div>

      <NoticeToast
        action={{ label: copy?.undo ?? "Undo", onAction: undoSwap }}
        closeLabel={mediaCloseLabel}
        notice={swapped}
        onClose={() => setSwapped(null)}
      />

      <MediaPickerDialog
        cancelLabel={mediaCancelLabel}
        closeLabel={mediaCloseLabel}
        current={
          swap
            ? {
                urls: swap.targets.map(({ url }) => url),
                index: swap.index,
                onIndexChange: (index) => setSwap({ ...swap, index }),
              }
            : undefined
        }
        open={swap !== null}
        selectedId=""
        selectLabel={mediaSelectLabel}
        title={mediaTitle}
        onOpenChange={(open) => {
          if (!open) setSwap(null);
        }}
        onSelect={(item) => {
          const view = viewRef.current;
          if (view && swap) {
            const { from, to } = swap.targets[swap.index];
            view.dispatch({
              changes: { from, to, insert: item.url },
              // Passo próprio no histórico: Desfazer reverte só a troca.
              annotations: isolateHistory.of("full"),
            });
            setSwapped(copy?.swapped ?? "Image swapped.");
          }
          setSwap(null);
        }}
      />
    </>
  );
}
