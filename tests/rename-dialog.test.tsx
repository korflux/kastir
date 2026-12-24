// @vitest-environment jsdom

/** "Mudar nome e endereço" das listagens: validação, aviso de link no ar e falha sem fechar. */

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  canSubmitRename,
  RenameDialog,
} from "@/components/Shared/RenameDialog";
import { listCopyEn } from "@/lib/i18n/listCopy";

import { fill } from "./fixtures/rowMenu";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
});

async function mountDialog(
  item: { name: string; slug?: string },
  onSave: (value: { name: string; slug: string }) => Promise<void>,
) {
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const onClose = vi.fn();
  await act(async () =>
    root!.render(
      createElement(RenameDialog, {
        copy: {
          cancel: "Cancel",
          close: "Close",
          save: "Save",
          working: "Working",
        },
        errorFallback: "Error",
        item,
        whenLive: "onPublish",
        onClose,
        onSave,
      }),
    ),
  );
  return onClose;
}

const field = (name: string) =>
  document.querySelector<HTMLInputElement>(`[name="${name}"]`);
const submit = () =>
  act(async () => {
    document
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

describe("mudar nome e endereço", () => {
  it("exige nome e, para quem tem, endereço", () => {
    expect(canSubmitRename({ name: "Home", slug: "home" }, true)).toBe(true);
    expect(canSubmitRename({ name: "  ", slug: "home" }, true)).toBe(false);
    expect(canSubmitRename({ name: "Home", slug: "  " }, true)).toBe(false);
    expect(canSubmitRename({ name: "Pixel", slug: "" }, false)).toBe(true);
  });

  it("script só tem nome", async () => {
    await mountDialog({ name: "Pixel" }, async () => undefined);
    expect(field("rename-slug")).toBeNull();
    expect(document.body.textContent).toContain(listCopyEn.rename.titleName);
  });

  it("avisa do link antigo só quando o endereço muda, e normaliza ao salvar", async () => {
    const onSave = vi.fn(async () => undefined);
    const onClose = await mountDialog({ name: "Sale", slug: "sale" }, onSave);
    expect(document.body.textContent).not.toContain(
      listCopyEn.rename.publishWarning,
    );
    await fill(field("rename-slug")!, "Big Sale");
    expect(document.body.textContent).toContain(
      listCopyEn.rename.publishWarning,
    );
    await submit();
    expect(onSave).toHaveBeenCalledWith({ name: "Sale", slug: "big-sale" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("não fecha com o envio em curso; na falha, mostra o erro e continua aberto", async () => {
    let fail: (error: Error) => void = () => undefined;
    const onClose = await mountDialog(
      { name: "Sale", slug: "sale" },
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    await submit();
    await act(async () => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => fail(new Error("Address already in use")));
    expect(document.querySelector('[role="alert"]')!.textContent).toBe(
      "Address already in use",
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
