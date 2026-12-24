// @vitest-environment jsdom

/**
 * Miniaturas do editor de código: a troca de imagem só abre pela miniatura ou por `Alt+Enter`;
 * clicar no endereço nunca a abre, para que editar à mão seja seguro.
 */
import { EditorState } from "@codemirror/state";
import { EditorView, runScopeHandlers } from "@codemirror/view";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mediaReferenceGutter } from "@/lib/Modules/Pages/Components/mediaReferenceGutter";
import {
  imageLabel,
  isPreviewableImageUrl,
} from "@/lib/Modules/Pages/Components/mediaReferenceRanges";

let view: EditorView | undefined;
afterEach(() => view?.destroy());

function mount(doc: string) {
  const onSwap = vi.fn();
  view = new EditorView({
    parent: document.body,
    state: EditorState.create({
      doc,
      extensions: [mediaReferenceGutter(onSwap, "hint")],
    }),
  });
  const urls = () =>
    onSwap.mock.calls
      .at(-1)?.[0]
      .map((range: { from: number; to: number }) =>
        view!.state.sliceDoc(range.from, range.to),
      );
  return { view, onSwap, urls };
}

const thumbs = () => document.querySelectorAll(".kastir-media-thumb");
const click = (element: Element) =>
  element.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true }),
  );
const altEnter = (target: EditorView) =>
  runScopeHandlers(
    target,
    new KeyboardEvent("keydown", { key: "Enter", altKey: true }),
    "editor",
  );

describe("mediaReferenceGutter", () => {
  it("shows one thumbnail per line, with the count when there are more", () => {
    mount(
      '<h1>x</h1>\n<img src="/uploads/a.png">\n<img src="/uploads/b.png"><img src="/uploads/c.png">',
    );
    expect(thumbs()).toHaveLength(2);
    expect(thumbs()[0].querySelector("img")?.getAttribute("src")).toBe(
      "/uploads/a.png",
    );
    expect(thumbs()[0].querySelector(".kastir-media-count")).toBeNull();
    expect(thumbs()[1].querySelector(".kastir-media-count")?.textContent).toBe(
      "2",
    );
  });

  it("opens the swap from the thumbnail and never from the address", () => {
    const { view, onSwap, urls } = mount('<img src="/uploads/a.png">');
    const line = view.dom.querySelector(".cm-line")!;
    line.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    click(line);
    expect(onSwap).not.toHaveBeenCalled();

    click(thumbs()[0].querySelector("img")!);
    expect(onSwap).toHaveBeenCalledOnce();
    expect(urls()).toEqual(["/uploads/a.png"]);
  });

  it("Alt+Enter targets the image under the cursor", () => {
    const doc =
      '<img src="/uploads/b.png"><img src="/uploads/c.png">\n<p>x</p>';
    const { view, onSwap } = mount(doc);
    view.dispatch({ selection: { anchor: doc.indexOf("c.png") } });
    expect(altEnter(view)).toBe(true);
    expect(onSwap.mock.calls[0][1]).toBe(1);

    view.dispatch({ selection: { anchor: doc.length } });
    expect(altEnter(view)).toBe(false);
  });

  it("follows the text as it is edited", () => {
    const { view } = mount('<img src="/uploads/a.png">');
    view.dispatch({ changes: { from: 0, to: view.state.doc.length } });
    expect(thumbs()).toHaveLength(0);
  });

  it("does not request images from other sites", () => {
    mount('<img src="https://cdn.example/a.png">');
    expect(thumbs()[0].querySelector("img")).toBeNull();
    expect(isPreviewableImageUrl("//cdn.example/a.png")).toBe(false);
    expect(isPreviewableImageUrl("a.png")).toBe(false);
    expect(isPreviewableImageUrl("/uploads/a.png")).toBe(true);
    expect(imageLabel("/uploads/id/foto.webp?v=1")).toBe("foto.webp");
  });
});
