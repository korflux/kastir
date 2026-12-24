// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getPanelDictionary } from "@/lib/i18n/panel";
import { McpWorkspace } from "@/lib/Modules/Mcp/Components/McpWorkspace";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

/** Abre o `⋯` da primeira conexão e escolhe Desconectar, que pede confirmação. */
async function openDisconnect(container: HTMLElement, label: string) {
  const row = container.querySelector('[data-testid="mcp-connection"]')!;
  await act(async () => row.querySelector("button")!.click());
  const item = [
    ...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
  ].find((entry) => entry.textContent?.trim() === label)!;
  await act(async () => item.click());
}

describe("MCP connections workspace", () => {
  it("renders the loading state and shows the public endpoint in the connect dialog", async () => {
    const dictionary = getPanelDictionary("en").mcpConnections;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => [] })),
    );
    const element = React.createElement(McpWorkspace, {
      dictionary,
      endpoint: "https://cms.example.test/api/mcp",
    });
    const html = renderToStaticMarkup(element);
    expect(html).toContain(dictionary.title);
    expect(html).toContain(dictionary.loading);

    const container = document.body.appendChild(document.createElement("div"));
    root = createRoot(container);
    await act(async () => root?.render(element));
    act(() =>
      [...container.querySelectorAll("button")]
        .find((button) => button.textContent?.trim() === dictionary.connect)!
        .click(),
    );
    expect(document.body.textContent).toContain(
      "https://cms.example.test/api/mcp",
    );
  });

  // Fase 4, T3 (A3): o cancelar e o X do diálogo de revogação vêm do dicionário, nos dois
  // idiomas; antes o cancelar era o literal "Cancel" e o X, o "Close" do primitivo.
  it.each([
    ["en", "Cancel", "Close"],
    ["pt-BR", "Cancelar", "Fechar"],
  ] as const)(
    "names the revoke dialog cancel and close buttons in %s",
    async (language, expectedCancel, expectedClose) => {
      const dictionary = getPanelDictionary(language).mcpConnections;
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => ({
          ok: true,
          json: async () => [
            {
              id: "connection-1",
              clientId: "client-1",
              clientName: "Claude",
              clientUri: null,
              user: {
                id: "user-1",
                name: "Marco",
                email: "marco@example.test",
                role: "MASTER",
              },
              scopes: ["pages:read"],
              createdAt: "2026-10-16T12:00:00.000Z",
              updatedAt: "2026-10-16T12:00:00.000Z",
              lastTokenIssuedAt: null,
              active: true,
            },
          ],
        })),
      );
      const container = document.createElement("div");
      document.body.append(container);
      root = createRoot(container);
      act(() =>
        root?.render(
          React.createElement(McpWorkspace, {
            dictionary,
            endpoint: "https://cms.example.test/api/mcp",
          }),
        ),
      );
      // A carga sai num `setTimeout(0)`: espera o timer e a resposta assentarem.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });

      await openDisconnect(container, dictionary.disconnect);

      const content = document.body.querySelector<HTMLElement>(
        '[data-slot="dialog-content"]',
      );
      expect(content).not.toBeNull();
      const buttons = [...content!.querySelectorAll("button")];
      expect(buttons.map((button) => button.textContent?.trim())).toContain(
        expectedCancel,
      );
      expect(
        buttons.find((button) => button.querySelector("svg"))?.textContent,
      ).toBe(expectedClose);
      if (language === "pt-BR") {
        expect(content!.textContent).not.toMatch(/\b(Close|Cancel)\b/);
      }
    },
  );

  it("removes every row of the revoked agent and user, and nothing else", async () => {
    const dictionary = getPanelDictionary("en").mcpConnections;
    const row = (id: string, clientId: string, userId: string) => ({
      id,
      clientId,
      clientName: `${clientId} of ${userId}`,
      clientUri: null,
      user: {
        id: userId,
        name: userId,
        email: `${userId}@example.test`,
        role: "EDITOR",
      },
      scopes: ["cms:read"],
      createdAt: "2026-10-16T12:00:00.000Z",
      updatedAt: "2026-10-16T12:00:00.000Z",
      lastTokenIssuedAt: null,
      active: true,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => [
          row("c1", "claude", "ana"),
          row("c2", "claude", "ana"),
          row("c3", "claude", "bia"),
          row("c4", "codex", "ana"),
        ],
      })),
    );
    const container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() =>
      root?.render(
        React.createElement(McpWorkspace, {
          dictionary,
          endpoint: "https://cms.example.test/api/mcp",
        }),
      ),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(container.textContent).toContain("claude of ana");

    await openDisconnect(container, dictionary.disconnect);
    const dialog = document.body.querySelector('[data-slot="dialog-content"]')!;
    await act(async () =>
      [...dialog.querySelectorAll("button")]
        .find((button) => button.textContent?.trim() === dictionary.disconnect)!
        .click(),
    );

    expect(container.textContent).not.toContain("claude of ana");
    expect(container.textContent).toContain("claude of bia");
    expect(container.textContent).toContain("codex of ana");
  });
});
