// @vitest-environment jsdom

/**
 * Troca de textos e imagens por clique, nas duas pontas:
 *   - a moldura (`previewFrame.ts`), com o script real rodando sobre um DOM: o que cada clique
 *     envia e o que se recusa a editar;
 *   - o painel (`PagePreview`), que trata a moldura como não confiável: confere cada mensagem
 *     contra o código antes de pedir a troca.
 * O jsdom não tem layout nem clique real: retângulos são simulados e `isTrusted` é trocado no
 * texto do script, menos no teste que prova a recusa. O clique de verdade se confere no navegador.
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
import {
  PagePreview,
  type PreviewEditing,
} from "@/lib/Modules/Pages/Components/PagePreview";
import {
  findEditableTexts,
  markEditableContent,
} from "@/lib/Modules/Pages/editableContent";
import { PREVIEW_FRAME_HTML } from "@/lib/Modules/Pages/previewFrame";

const settle = (ms = 20) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

describe("frame", () => {
  const source = PREVIEW_FRAME_HTML.match(
    /function enableEditing[\s\S]*?\n}\n(?= {2}addEventListener\("message")/,
  )![0];
  let listeners: AbortController;

  function open(html: string, { trusted = true } = {}) {
    document.body.innerHTML = markEditableContent(html);
    const send = vi.fn();
    listeners = new AbortController();
    const listen = (
      type: string,
      handler: EventListener,
      options?: boolean | AddEventListenerOptions,
    ) =>
      window.addEventListener(type, handler, {
        ...(typeof options === "object" ? options : { capture: options }),
        signal: listeners.signal,
      });
    const script = trusted ? source.replace("event.isTrusted", "true") : source;
    new Function(
      "addEventListener",
      "send",
      "edit",
      `${script}; enableEditing(send, edit);`,
    )(listen, send, {
      texts: findEditableTexts(html).map(({ value }) => value),
      y: 0,
    });
    return send;
  }
  const press = async (selector: string) => {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    document.querySelector(selector)!.dispatchEvent(event);
    await settle(5);
    return event;
  };
  const box = () => document.querySelector("kastir-text");
  const key = (name: string) =>
    box()!.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: name,
        bubbles: true,
        cancelable: true,
      }),
    );

  beforeEach(() => {
    const rect = { left: 0, top: 0, right: 10, bottom: 10 };
    Range.prototype.getClientRects = () => [rect] as unknown as DOMRectList;
    window.scrollTo = vi.fn() as never;
  });
  afterEach(() => {
    listeners.abort();
    document.body.innerHTML = "";
  });

  it("edits a text in place, sends only number and text, and leaves no trace", async () => {
    const send = open("<p>Before <b>bold</b> after</p>");
    expect(document.body.innerHTML).toBe("<p>Before <b>bold</b> after</p>");

    await press("b");
    box()!.textContent = "  <i>new</i>\n text ";
    key("Enter");

    expect(send.mock.calls).toEqual([
      [{ type: "text", index: 1, value: "<i>new</i> text", y: 0 }],
    ]);
    expect(document.body.innerHTML).toBe(
      "<p>Before <b>&lt;i&gt;new&lt;/i&gt; text</b> after</p>",
    );
    // O mesmo texto continua editável, agora comparado com o valor novo.
    await press("b");
    expect(box()).not.toBeNull();
  });

  it("gives up on Escape and stays silent when nothing changed", async () => {
    const send = open("<p>One\n  two</p>");
    await press("p");
    box()!.textContent = "other";
    key("Escape");
    await press("p");
    key("Enter");

    expect(send).not.toHaveBeenCalled();
    expect(document.body.innerHTML).toBe("<p>One\n  two</p>");
  });

  it("saves when the text loses focus", async () => {
    const send = open("<p>One</p>");
    await press("p");
    box()!.textContent = "Two";
    box()!.dispatchEvent(new FocusEvent("blur"));
    expect(send).toHaveBeenCalledWith({
      type: "text",
      index: 0,
      value: "Two",
      y: 0,
    });
  });

  it("refuses text written by a script and text that is not in the page code", async () => {
    const send = open("<p>One</p><div></div>");
    document.querySelector("p")!.firstChild!.nodeValue = "Counter 3";
    document.querySelector("div")!.textContent = "From a script";
    await press("p");
    await press("div");
    expect(box()).toBeNull();
    expect(send.mock.calls).toEqual([
      [{ type: "locked" }],
      [{ type: "locked" }],
    ]);
  });

  it("asks to swap an image and never follows a link", async () => {
    const send = open(
      '<a href="https://example.com"><img src="/uploads/a.webp"></a><a id="t" href="/x">Go</a>',
    );
    expect((await press("img")).defaultPrevented).toBe(true);
    expect(send).toHaveBeenCalledWith({ type: "image", index: 0, y: 0 });
    expect((await press("#t")).defaultPrevented).toBe(true);
    expect(box()?.textContent).toBe("Go");
  });

  it("ignores clicks made by the page itself", async () => {
    const send = open("<p>One</p>", { trusted: false });
    await press("p");
    expect(box()).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});

describe("PagePreview", () => {
  const copy = getPanelDictionary("en").pages.viewer;
  const content = '<p>One &amp; two</p><img src="/uploads/a.webp"><p>Last</p>';
  let root: Root;
  let container: HTMLDivElement;
  const editing = {
    onText: vi.fn<PreviewEditing["onText"]>(),
    onImage: vi.fn<PreviewEditing["onImage"]>(),
    onColors: vi.fn<PreviewEditing["onColors"]>(),
    onUndoColors: vi.fn(),
    colorsOpen: false,
  };

  const render = (source: string, withEditing = true) =>
    act(async () =>
      root.render(
        <PagePreview
          content={source}
          copy={copy}
          device="computer"
          editing={withEditing ? editing : undefined}
          title="Page"
        />,
      ),
    );
  /** Faz o papel da moldura: avisa que está pronta e guarda o que o painel entrega. */
  async function connect() {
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
    const [message, , ports] = post.mock.calls[0];
    return {
      message,
      reply: async (data: unknown) => {
        (ports[0] as MessagePort).postMessage(data);
        await settle();
      },
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.style.setProperty("--color-brand", "green");
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly notify: (entries: unknown[]) => void) {}
        observe() {
          this.notify([{ contentRect: { width: 1280, height: 800 } }]);
        }
        disconnect() {}
      },
    );
    requestJson.mockImplementation(async (_url, { body }) => ({
      html: JSON.parse(body).content,
    }));
    editing.onText.mockReturnValue(true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("asks for marks and opens the channel only when editing", async () => {
    await render(content, false);
    expect((await connect()).message).toEqual({ kastirPreviewHtml: content });
    expect(requestJson.mock.calls[0][1].body).not.toContain("editable");

    await render(content);
    expect(requestJson.mock.calls[1][1].body).toContain('"editable":true');
    const { message } = await connect();
    expect(message.kastirPreviewEdit).toEqual({
      texts: ["One & two", "Last"],
      y: 0,
      color: "green",
      colors: 0,
      colorMode: false,
    });
  });

  it("requests an escaped change of that text only and does not reload the page", async () => {
    await render(content);
    const { reply } = await connect();
    expect(container.textContent).toContain(copy.editHint);
    await reply({ type: "text", index: 0, value: "<b>3</b>", y: 10 });

    expect(editing.onText).toHaveBeenCalledWith({
      from: 3,
      to: 16,
      expected: "One &amp; two",
      insert: "&lt;b&gt;3&lt;/b&gt;",
    });
    expect(container.textContent).not.toContain(copy.editHint);

    const next = content.replace("One &amp; two", "&lt;b&gt;3&lt;/b&gt;");
    await render(next);
    expect(requestJson).toHaveBeenCalledTimes(1);

    // Desfazer: o código volta e a moldura editada dá lugar a outra, na mesma rolagem.
    await render(content);
    expect(requestJson).toHaveBeenCalledTimes(2);
    expect((await connect()).message.kastirPreviewEdit.y).toBe(10);
  });

  it("changes the code editor and undoes, even with Windows line breaks", async () => {
    const handle = createRef<PageEditorHandle>();
    let code = "<h1>Title</h1>\r\n<p>One</p>\r\n<p>Two</p>\r\n";
    function Screen() {
      const [value, setValue] = useState(code);
      code = value;
      return (
        <>
          <PageEditor
            mediaCancelLabel="Cancel"
            mediaCloseLabel="Close"
            onChange={setValue}
            ref={handle}
            value={value}
          />
          <PagePreview
            content={value}
            copy={copy}
            device="computer"
            editing={{
              onText: (change) =>
                handle.current!.replaceText([change], copy.textChanged),
              onImage: () => {},
              onColors: () => false,
              onUndoColors: () => {},
              colorsOpen: false,
            }}
            title="Page"
          />
        </>
      );
    }
    await act(async () => root.render(<Screen />));
    await (
      await connect()
    ).reply({ type: "text", index: 2, value: "A & B", y: 0 });

    expect(code).toBe("<h1>Title</h1>\n<p>One</p>\n<p>A &amp; B</p>\n");
    expect(requestJson).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).toContain(copy.textChanged);

    const undo = [...document.querySelectorAll("button")].find((button) =>
      button.textContent?.includes("Undo"),
    )!;
    await act(async () => undo.click());
    expect(code).toBe("<h1>Title</h1>\n<p>One</p>\n<p>Two</p>\n");
    expect(requestJson).toHaveBeenCalledTimes(2);
  });

  it("reloads after a text is erased, because the numbers change", async () => {
    await render(content);
    await (await connect()).reply({ type: "text", index: 0, value: " ", y: 0 });
    await render(content.replace("One &amp; two", ""));
    expect(requestJson).toHaveBeenCalledTimes(2);
  });

  it("reloads when the code no longer matches", async () => {
    editing.onText.mockReturnValue(false);
    await render(content);
    await (await connect()).reply({ type: "text", index: 1, value: "x", y: 0 });
    expect(requestJson).toHaveBeenCalledTimes(2);
  });

  it("forwards image swaps and explains what cannot be changed", async () => {
    await render(content);
    const { reply } = await connect();
    await reply({ type: "image", index: 0, y: 0 });
    expect(editing.onImage).toHaveBeenCalledWith(0);
    await reply({ type: "locked" });
    expect(container.textContent).toContain(copy.editLocked);
  });

  it.each([
    ["nothing", null],
    ["a string", "text"],
    ["an unknown type", { type: "html", index: 0, value: "x" }],
    ["a missing text", { type: "text", index: 9, value: "x" }],
    ["a negative number", { type: "text", index: -1, value: "x" }],
    ["a fractional number", { type: "image", index: 0.5 }],
    ["a value that is not text", { type: "text", index: 0, value: { a: 1 } }],
    [
      "an oversized text",
      { type: "text", index: 0, value: "a".repeat(20_001) },
    ],
  ])("ignores %s", async (_name, data) => {
    await render(content);
    await (await connect()).reply(data);
    expect(editing.onText).not.toHaveBeenCalled();
    expect(editing.onImage).not.toHaveBeenCalled();
  });
});
