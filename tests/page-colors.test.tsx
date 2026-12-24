// @vitest-environment jsdom

/**
 * Modo Cores da prévia, em três partes: achar as cores no código (`pageColors.ts`), marcá-las na
 * prévia sem mudar mais nada, e o painel, que confere a resposta da moldura e troca só os trechos
 * escolhidos. A leitura do ponto clicado depende do motor de CSS e de layout, que o jsdom não tem:
 * ela se confere no navegador.
 */
import { act, createRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const requestJson = vi.hoisted(() => vi.fn());
vi.mock("@/lib/requestJson", () => ({ requestJson }));

import { getPanelDictionary } from "@/lib/i18n/panel";
import {
  PageEditor,
  type PageEditorHandle,
} from "@/lib/Modules/Pages/Components/PageEditor";
import { PagePreview } from "@/lib/Modules/Pages/Components/PagePreview";
import { readColorPoint } from "@/lib/Modules/Pages/Components/PreviewColors";
import { markEditableContent } from "@/lib/Modules/Pages/editableContent";
import {
  blend,
  colorKey,
  contrastRatio,
  findPageColors,
  parseColor,
  recolor,
} from "@/lib/Modules/Pages/pageColors";

const values = (html: string) => findPageColors(html).map(({ value }) => value);
const css = (rules: string) => values(`<style>${rules}</style>`);

describe("findPageColors", () => {
  it("finds every notation in style blocks and attributes, in code order", () => {
    const html =
      "<style>a{color:#FFF;background:linear-gradient(90deg, rgba(0, 0, 0, .5), Navy 40%)}" +
      "@media (min-width:1px){b{border:1px solid hsl(10 20% 30% / 50%)}}</style>" +
      `<p style="color: #123456; font-family:'Red Hat'">x</p><p style='background:teal'>y</p>` +
      "<p style=color:red>z</p>";
    expect(values(html)).toEqual([
      "#FFF",
      "rgba(0, 0, 0, .5)",
      "Navy",
      "hsl(10 20% 30% / 50%)",
      "#123456",
      "teal",
      "red",
    ]);
    for (const { from, to, value } of findPageColors(html))
      expect(html.slice(from, to)).toBe(value);
  });

  it("does not mistake ids, names, texts and addresses for colors", () => {
    expect(
      css(
        "#fff{margin:0}a:hover,#add b{animation:red 1s;font-family:Tan,serif}" +
          "@media (color:1){i{background:url(#abc) url('/red.png');content:'#fff'}}" +
          "/* color:#fff; */ u{color:var(--red);grid-area:gold;border-color:dark-red}" +
          "@property --x{syntax:'<color>';inherits:true;initial-value:#fff}",
      ),
    ).toEqual([]);
  });

  it("reads variables, nesting, tricky separators and a missing last semicolon", () => {
    expect(
      css(
        ":root{--brand:#0a0;--name:red;--stack:Red, serif;--parts:1 2 3}" +
          ".a{&:hover{color:blue}background:url(data:image/png;base64,AA==) #111;" +
          "content:'a<b';color:rgb(var(--parts))}/* < */.b{color:#222}",
      ),
    ).toEqual(["#0a0", "red", "blue", "#111", "#222"]);
  });

  it("ignores scripts, comments and plain text", () => {
    expect(
      values(
        '<script>const a = \'<p style="color:red">\'</script><!-- <p style="color:red"> -->color:red;',
      ),
    ).toEqual([]);
  });

  it("numbers the colors in the preview and changes nothing else", () => {
    const html =
      '<style>a{color:#fff}</style><p style="color:red">One</p><img src="/uploads/a.webp" style="border:1px solid #000">';
    const marked = markEditableContent(html);
    expect(marked).toBe(
      '<style>a{color:var(--kastir-color-0, #fff)}</style><p style="color:var(--kastir-color-1, red)"><!--kastir:text:0-->One</p>' +
        '<!--kastir:image:0--><img src="/uploads/a.webp" style="border:1px solid var(--kastir-color-2, #000)">',
    );
  });
});

describe("color math", () => {
  it("keeps the old transparency and compares notations", () => {
    expect(recolor("#00000080", "#ff0000")).toBe("#ff000080");
    expect(recolor("#000", "#ff0000")).toBe("#ff0000");
    expect(colorKey("#FFF")).toBe(colorKey("#ffffff"));
  });

  it("measures contrast through a see-through layer", () => {
    const [white, black, veil] = ["#fff", "#000", "#00000080"].map((value) =>
      parseColor(value)!,
    );
    expect(contrastRatio(white, black)).toBeCloseTo(21);
    expect(blend(veil, white)).toEqual({ r: 127, g: 127, b: 127, a: 1 });
  });
});

describe("readColorPoint", () => {
  const item = { index: 0, role: "text", on: "block" };
  const place = { x: 1, top: 1, bottom: 1 };
  it.each([
    ["no list", {}],
    ["an unknown number", { items: [{ ...item, index: 3 }] }],
    ["a fractional number", { items: [{ ...item, index: 0.5 }] }],
    ["an unknown role", { items: [{ ...item, role: "<b>" }] }],
    ["an empty item", { items: [null] }],
    ["too many items", { items: Array(31).fill(item) }],
    ["a place that is not a number", { items: [item], x: "1" }],
  ])("refuses %s", (_name, message) => {
    expect(readColorPoint({ ...place, ...message }, 3)).toBeNull();
  });
});

describe("colors balloon", () => {
  const copy = getPanelDictionary("en").pages.viewer;
  const page =
    "<style>h1{color:#ffffff}a{color:#ffffff}div{background:#111111}i{background:#00000080}</style>\r\n<h1>Hi</h1>";
  let root: Root;
  let container: HTMLDivElement;
  let code: string;
  let sent: Array<Record<string, unknown>>;
  let reply: (data: unknown) => Promise<void>;

  const settle = () =>
    act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
  const button = (name: string) =>
    [...document.querySelectorAll("button")].find(
      (element) =>
        element.getAttribute("aria-label") === name ||
        element.textContent === name,
    )!;
  const click = async (element: HTMLElement) => {
    await act(async () => element.click());
    await settle();
  };
  const balloon = () =>
    document.querySelector<HTMLElement>("[data-testid=preview-colors]");
  const clickPoint = () =>
    reply({
      type: "colors",
      image: -1,
      y: 0,
      x: 100,
      top: 40,
      bottom: 60,
      items: [
        { index: 0, role: "text", on: "title" },
        { index: 3, role: "background", on: "block" },
        { index: 2, role: "background", on: "block" },
      ],
    });

  function Screen() {
    const [value, setValue] = useState(page);
    const [editor] = useState(() => createRef<PageEditorHandle>());
    useCode(value);
    return (
      <>
        <PageEditor
          mediaCancelLabel="Cancel"
          mediaCloseLabel="Close"
          onChange={setValue}
          ref={editor}
          value={value}
        />
        <PagePreview
          content={value}
          copy={copy}
          device="computer"
          editing={{
            onText: () => false,
            onImage: () => {},
            onColors: (changes) => editor.current!.replaceText(changes, null),
            onUndoColors: () => editor.current!.undo(),
            colorsOpen: true,
          }}
          title="Page"
        />
      </>
    );
  }
  /** Expõe o código atual ao teste. */
  function useCode(value: string) {
    code = value;
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    // O jsdom não mede texto, e o CodeMirror mede ao desenhar o cursor.
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly notify: (entries: unknown[]) => void) {}
        observe() {
          this.notify([{ contentRect: { width: 1280, height: 800 } }]);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    requestJson.mockResolvedValue({ html: "<p>page</p>" });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(<Screen />));

    const frame = container.querySelector("iframe")!.contentWindow!;
    const post = vi.fn();
    frame.postMessage = post as never;
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: "kastir-preview-ready",
          source: frame,
        }),
      );
    });
    const [message, , [port]] = post.mock.calls[0];
    expect(message.kastirPreviewEdit).toMatchObject({
      colors: 4,
      colorMode: true,
    });
    sent = [];
    port.onmessage = (event: MessageEvent) => sent.push(event.data);
    reply = async (data) => {
      port.postMessage(data);
      await settle();
    };
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("lists the point from front to back and changes only that place", async () => {
    expect(container.textContent).toContain(copy.colors.hint);
    await clickPoint();
    const rows = [...balloon()!.querySelectorAll("li")].map(
      (row) => row.textContent,
    );
    expect(rows).toEqual([
      copy.colors.names.textTitle,
      copy.colors.names.veil,
      copy.colors.names.background,
    ]);

    await click(button(copy.colors.names.textTitle));
    expect(sent.at(-1)).toEqual({ type: "focus", indexes: [0] });
    await click(button("Use #111111"));

    expect(code).toContain("h1{color:#111111}a{color:#ffffff}");
    expect(sent.at(-1)).toEqual({
      type: "paint",
      colors: [{ index: 0, value: "#111111" }],
    });
    // A moldura já mostra a cor: nada recarrega.
    expect(requestJson).toHaveBeenCalledTimes(1);
    expect(balloon()!.textContent).toContain(copy.colors.lowContrast);

    await click(button(copy.colors.undo));
    expect(code).toContain("h1{color:#ffffff}");
    expect(sent.at(-1)).toEqual({
      type: "paint",
      colors: [{ index: 0, value: "#ffffff" }],
    });
    expect(requestJson).toHaveBeenCalledTimes(1);
  });

  it("changes the other places with the same color when asked", async () => {
    await clickPoint();
    await click(button(copy.colors.names.textTitle));
    expect(balloon()!.textContent).toContain(
      copy.colors.everywhere.replace("{count}", "2"),
    );
    await click(balloon()!.querySelector("[role=switch]")!);
    await click(button("Use #111111"));
    expect(code).toContain("h1{color:#111111}a{color:#111111}div{background:");

    // A cor nova já existia no fundo: a troca seguinte não o leva junto.
    await click(button("Use #000000"));
    expect(code).toContain(
      "h1{color:#000000}a{color:#000000}div{background:#111111}",
    );
  });

  it("keeps the transparency of a see-through layer", async () => {
    await clickPoint();
    await click(button(copy.colors.names.veil));
    await click(button("Use #111111"));
    expect(code).toContain("i{background:#11111180}");
  });

  it("previews while the picker moves and writes the code once, at the end", async () => {
    await clickPoint();
    await click(button(copy.colors.names.background));
    const input =
      balloon()!.querySelector<HTMLInputElement>("input[type=color]")!;
    input.value = "#224466";
    await act(async () =>
      input.dispatchEvent(new Event("input", { bubbles: true })),
    );
    await settle();
    expect(sent.at(-1)).toEqual({
      type: "paint",
      colors: [{ index: 2, value: "#224466" }],
    });
    expect(code.replace(/\r\n/g, "\n")).toBe(page.replace(/\r\n/g, "\n"));

    await act(async () =>
      input.dispatchEvent(new Event("change", { bubbles: true })),
    );
    expect(code).toContain("div{background:#224466}");
  });

  it("ignores a forged answer, and closes to the hint", async () => {
    await reply({
      type: "colors",
      items: [{ index: 99, role: "text", on: "title" }],
      x: 1,
      top: 1,
      bottom: 1,
    });
    expect(balloon()).toBeNull();
    await clickPoint();
    expect(balloon()).not.toBeNull();
    expect(container.textContent).not.toContain(copy.colors.hint);
    await click(button(copy.colors.close));
    expect(balloon()).toBeNull();
    expect(container.textContent).toContain(copy.colors.hint);
    expect(sent.at(-1)).toEqual({ type: "focus", indexes: [] });
  });
});
