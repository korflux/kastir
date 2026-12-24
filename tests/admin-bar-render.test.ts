// @vitest-environment jsdom

/** Botões flutuantes do site publicado: marcação, permissões, ações e posição salva. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { publicBarLabels } from "@/lib/i18n/publicBar";
import {
  mountAdminBar,
  publicScriptBarLabels,
  renderBarHtml,
  type PublicBarUser,
} from "@/public-scripts/admin-bar";

const STORAGE_KEY = "kastir:site-tools";

const user: PublicBarUser = {
  id: "user-id",
  name: "Visible Name",
  role: "ADMIN",
};

describe("published site buttons renderer", () => {
  it("keeps inlined script labels identical to lib/i18n/publicBar", () => {
    expect(publicScriptBarLabels).toEqual(publicBarLabels);
  });

  it.each([
    ["en", "Edit this page", "Panel", "Media", "Users", "Log out"],
    ["pt-BR", "Editar esta página", "Painel", "Mídia", "Equipe", "Sair"],
  ] as const)("renders the %s labels", (locale, ...expected) => {
    const html = renderBarHtml(user, "page-123", locale);
    for (const label of expected) expect(html).toContain(label);
  });

  it("escapes identity data and builds only internal edit links", () => {
    const html = renderBarHtml(
      {
        id: "user-id",
        name: '<script>alert("x")</script> & name',
        role: "EDITOR",
      },
      'page/" onmouseover="alert(1)',
      "en",
    );

    expect(html).not.toContain('<script>alert("x")</script>');
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(html).toContain(
      "/admin/pages/page%2F%22%20onmouseover%3D%22alert(1)",
    );
    expect(html).not.toContain("http://");
  });

  it("shows the team link only to roles that can open it", () => {
    expect(renderBarHtml(user, "p", "en")).toContain('href="/admin/users"');
    expect(renderBarHtml({ ...user, role: "EDITOR" }, "p", "en")).not.toContain(
      'href="/admin/users"',
    );
  });

  it("omits the edit link when pageId is empty (install landing)", () => {
    const html = renderBarHtml(user, "", "en");
    expect(html).not.toContain("Edit this page");
    expect(html).toContain('class="ball main" draggable="false" href="/admin"');
  });
});

describe("published site buttons behaviour", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset().mockResolvedValue(
      Response.json({
        items: [{ id: "n1", message: "<b>Oi</b>", link: null, readAt: null }],
        unreadCount: 1,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    document.getElementById("kastir-admin-bar")?.remove();
    document.documentElement.style.overflow = "";
    vi.unstubAllGlobals();
  });

  function mount() {
    const host = mountAdminBar(user, "page-123", "en", document, window);
    const root = host.shadowRoot!;
    const find = (selector: string) =>
      root.querySelector<HTMLElement>(selector)!;
    const click = (action: string) => find(`[data-action="${action}"]`).click();
    return { host, root, find, click };
  }

  it("mounts once, isolated from the page, without moving its content", () => {
    const { host } = mount();
    expect(mountAdminBar(user, "page-123", "en", document, window)).toBe(host);
    expect(host.parentElement).toBe(document.documentElement);
    expect(document.documentElement.style.paddingTop).toBe("");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("clicking rotates the three sizes and an option picks one directly", () => {
    const { root, find, click } = mount();
    const width = () => root.querySelector("iframe")?.style.width;

    click("rotate");
    expect(width()).toBe("768px");
    click("rotate");
    expect(width()).toBe("390px");
    expect(find('[data-action="rotate"]').getAttribute("aria-label")).toBe(
      "Screen size: Phone",
    );
    click("rotate");
    expect(root.querySelector("iframe")).toBeNull();
    expect(document.documentElement.style.overflow).toBe("");

    find('[data-device="phone"]').click();
    expect(width()).toBe("390px");
    expect(find('[data-device="phone"]').getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("fetches notifications only when the menu opens, and shows them as text", async () => {
    const { find, click } = mount();
    click("more");
    expect(find(".menu").hidden).toBe(false);
    await vi.waitFor(() =>
      expect(find(".list").textContent).toContain("<b>Oi</b>"),
    );
    expect(find(".list b")).toBeNull();
    expect(find(".count").textContent).toBe("1");

    find(".menu").dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(find(".menu").hidden).toBe(true);
  });

  it("remembers side and collapsed state, and survives a corrupted value", () => {
    const first = mount();
    first.click("more");
    first.click("move");
    expect(first.find(".dock").dataset.side).toBe("right");
    first.click("collapse");
    first.host.remove();

    const second = mount();
    expect(second.find(".dock").dataset.side).toBe("right");
    expect(second.find(".tools").hidden).toBe(true);
    second.click("expand");
    expect(second.find(".tools").hidden).toBe(false);
    second.host.remove();

    for (const value of ["null", "{", '{"side":"x","y":"9","collapsed":1}']) {
      localStorage.setItem(STORAGE_KEY, value);
      const { host, find } = mount();
      expect(find(".dock").dataset.side).toBe("left");
      expect(find(".tools").hidden).toBe(false);
      host.remove();
    }
  });

  it("drops on the nearest side and swallows only the click of the drag", async () => {
    const { find } = mount();
    const dock = find(".dock");
    const captured = vi.fn();
    dock.setPointerCapture = captured;
    const pointer = (type: string, x: number, y: number) =>
      new MouseEvent(type, {
        bubbles: true,
        button: 0,
        clientX: x,
        clientY: y,
      });
    dock.getBoundingClientRect = () => new DOMRect(900, 300, 42, 150);

    dock.dispatchEvent(pointer("pointerdown", 20, 20));
    window.dispatchEvent(pointer("pointermove", 23, 20));
    expect(captured).not.toHaveBeenCalled();
    window.dispatchEvent(pointer("pointermove", 900, 300));
    window.dispatchEvent(pointer("pointerup", 900, 300));
    find('[data-action="more"]').click();
    expect(find(".menu").hidden).toBe(true);
    expect(dock.dataset.side).toBe("right");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).side).toBe("right");

    await new Promise((resolve) => setTimeout(resolve, 5));
    find('[data-action="more"]').click();
    expect(find(".menu").hidden).toBe(false);
  });
});
