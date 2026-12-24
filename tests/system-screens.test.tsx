// @vitest-environment jsdom

/**
 * Telas do sistema (fase 6): Configurações grava uma vez só e segura a saída com mudança pendente;
 * Registro filtra na hora, inclusive por origem; Equipe deixa remover por último no `⋯` e mostra o
 * link de convite uma vez; Backup só exclui depois de confirmar.
 */

import {
  act,
  createElement,
  type AnchorHTMLAttributes,
  type ReactElement,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getPanelDictionary } from "@/lib/i18n/panel";
import { BackupWorkspace } from "@/lib/Modules/Backup/Components/BackupWorkspace";
import { LogsWorkspace } from "@/lib/Modules/Logs/Components/LogsWorkspace";
import { SettingsWorkspace } from "@/lib/Modules/Settings/Components/SettingsWorkspace";
import { getSettingsArea } from "@/lib/Modules/Settings/nav";
import { parseSettingsSection } from "@/lib/Modules/Settings/sections";
import type { PublicSiteSettings } from "@/lib/Modules/Settings/Types";
import { UsersWorkspace } from "@/lib/Modules/Users/Components/UsersWorkspace";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("next/link", () => ({
  default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) =>
    createElement("a", props),
}));

const dictionary = getPanelDictionary("pt-BR");
const area = getSettingsArea("MASTER", dictionary);
let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

function mount(element: ReactElement) {
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(element));
}

const flush = (ms = 5) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

const button = (text: string) => {
  const found = [
    ...document.body.querySelectorAll<HTMLElement>("button, [role=menuitem]"),
  ].find((item) => item.textContent?.trim() === text);
  if (!found) throw new Error(`Button not found: ${text}`);
  return found;
};

function type(selector: string, value: string) {
  const field = document.querySelector<HTMLInputElement | HTMLSelectElement>(
    selector,
  )!;
  act(() => {
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(field),
      "value",
    )!.set!.call(field, value);
    field.dispatchEvent(
      new Event(field.tagName === "SELECT" ? "change" : "input", {
        bubbles: true,
      }),
    );
  });
}

/** Responde a cada pedido e guarda o que foi enviado. */
function stubFetch(
  reply: (url: string, init?: RequestInit) => [number, unknown],
) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const [status, body] = reply(url, init);
    return { ok: status < 400, status, json: async () => body };
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const settings = {
  siteTitle: "Loja",
  tagline: null,
  seoDescription: null,
  faviconMediaId: null,
  siteUrl: "https://a.example",
  siteLanguage: "pt-BR",
  timezone: "UTC",
  dateFormat: "DD/MM/YYYY",
  timeFormat: "24H",
  weekStartsOn: "SUNDAY",
  homePageId: null,
  notFoundPageId: null,
  notFoundRedirectToHome: false,
  indexable: true,
  allowAiCrawlers: true,
  sitemapEnabled: true,
  cloudflareApiTokenConfigured: false,
  cloudflareZoneId: null,
  webpConversionEnabled: true,
  revisionRetentionLimit: 5,
} as unknown as PublicSiteSettings;

describe("Configurações", () => {
  const copy = dictionary.settings;
  const mountSettings = () =>
    mount(
      createElement(SettingsWorkspace, {
        area,
        copy,
        initialSettings: settings,
        options: { faviconMedia: [], homePages: [] },
      }),
    );
  const bar = () =>
    document.querySelector('[data-testid="settings-save-bar"]')?.textContent;

  it("mantém as mudanças entre seções e envia tudo num único PUT", async () => {
    const fetchMock = stubFetch((_url, init) => [
      200,
      { settings: { ...settings, ...JSON.parse(String(init?.body)) } },
    ]);
    mountSettings();
    expect(bar()).toBeUndefined();

    type("#site-title", "Loja nova");
    expect(bar()).toContain(copy.unsavedOne);
    act(() =>
      document
        .querySelector<HTMLElement>('a[href$="section=language"]')!
        .click(),
    );
    type("#date-format", "YYYY-MM-DD");
    expect(bar()).toContain("2 mudanças");
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => button(copy.save).click());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toMatchObject(
      { siteTitle: "Loja nova", dateFormat: "YYYY-MM-DD" },
    );
    expect(bar()).toBe(copy.saved);
  });

  it("descarta e volta ao que estava salvo", () => {
    mountSettings();
    type("#site-title", "Outro");
    act(() => button(copy.discard).click());
    expect(document.querySelector<HTMLInputElement>("#site-title")!.value).toBe(
      "Loja",
    );
    expect(bar()).toBeUndefined();
  });

  it("só troca o endereço do site depois da confirmação", async () => {
    const fetchMock = stubFetch((_url, init) => {
      const body = JSON.parse(String(init?.body));
      return body.confirmSiteUrl
        ? [200, { settings: { ...settings, siteUrl: body.siteUrl } }]
        : [409, { code: "CONFIRMATION_REQUIRED" }];
    });
    mountSettings();
    type("#site-url", "https://b.example");
    await act(async () => button(copy.save).click());
    expect(document.body.textContent).toContain(copy.confirmUrlTitle);
    expect(bar()).toContain(copy.unsavedOne);

    await act(async () => button(copy.confirm).click());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(bar()).toBe(copy.saved);
  });

  it("barra a saída por link enquanto há mudança não salva", () => {
    mountSettings();
    const backup = document.querySelector<HTMLElement>(
      'a[href="/admin/settings/backup"]',
    )!;
    const leave = () => {
      const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      act(() => void backup.dispatchEvent(event));
      return event.defaultPrevented;
    };
    type("#site-title", "Outro");
    expect(leave()).toBe(true);
    expect(bar()).toContain(copy.unsavedLeave);
    act(() => button(copy.discard).click());
    expect(leave()).toBe(false);
  });

  it("abre a primeira seção quando a pedida não existe", () => {
    expect(parseSettingsSection("publishing")).toBe("publishing");
    expect(parseSettingsSection("x")).toBe("site");
    expect(parseSettingsSection(["search"])).toBe("site");
  });
});

describe("menu de Configurações", () => {
  it("mostra a cada papel só as telas que ele abre", () => {
    const keys = (role: "MASTER" | "EDITOR") =>
      getSettingsArea(role, dictionary).items.map((item) => item.key);
    expect(keys("MASTER")).toEqual([
      "site",
      "search",
      "language",
      "publishing",
      "backup",
      "users",
      "connections",
      "logs",
    ]);
    expect(keys("EDITOR")).toEqual(["connections"]);
  });
});

describe("Registro", () => {
  const copy = dictionary.logs;
  const entry = (id: string, source: "PANEL" | "MCP", createdAt: string) => ({
    id,
    userId: "u1",
    actor: {
      id: "u1",
      name: "Marco",
      role: "MASTER" as const,
      removed: false,
    },
    action: "PAGE_UPDATED",
    objectType: "PAGE" as const,
    objectLabel: `Página ${id}`,
    objectId: id,
    source,
    tool: null,
    resource: null,
    requestId: null,
    createdAt: new Date(createdAt),
  });
  const result = {
    items: [
      entry("a", "MCP", "2026-12-20T14:00:00Z"),
      entry("b", "PANEL", "2026-12-20T10:00:00Z"),
      entry("c", "PANEL", "2026-12-18T10:00:00Z"),
    ],
    total: 3,
    page: 1,
    pageSize: 50,
  };

  it("agrupa por dia, marca o agente e filtra por origem na hora", async () => {
    const fetchMock = stubFetch((url) =>
      url.startsWith("/api/admin/users")
        ? [200, { users: { items: [], total: 0, page: 1, pageSize: 100 } }]
        : [200, { ...result, items: [], total: 0 }],
    );
    mount(createElement(LogsWorkspace, { copy, initialData: result }));
    await flush();

    expect(
      [...document.querySelectorAll("h3")].map((item) => item.textContent),
    ).toEqual(["20/12/2026", "18/12/2026"]);
    expect(
      document.querySelector('[data-source="MCP"]')?.textContent,
    ).toContain("Marco via MCP");
    expect(
      document.querySelector('a[href="/admin/pages/a"]')?.textContent,
    ).toBe("Página a");

    act(() =>
      document
        .querySelector<HTMLElement>(`[aria-label="${copy.filter}"]`)!
        .click(),
    );
    await act(async () => button(copy.sources.mcp).click());
    expect(fetchMock.mock.calls.at(-1)![0]).toContain("source=MCP");
    expect(document.body.textContent).toContain(copy.empty);

    await act(async () => button(copy.clear).click());
    expect(fetchMock.mock.calls.at(-1)![0]).not.toContain("source=");
  });
});

describe("Equipe", () => {
  const copy = dictionary.users;
  const person = (id: string, name: string, role: string) => ({
    id,
    name,
    email: `${id}@example.test`,
    role,
    isMaster: role === "MASTER",
    createdAt: "2026-12-01T00:00:00Z",
  });
  const mountTeam = async (actorId: string, actorRole: "MASTER" | "ADMIN") => {
    const fetchMock = stubFetch((url) =>
      url.endsWith("/invites")
        ? [
            201,
            {
              inviteUrl: "https://a.example/admin/invite/t0",
              expiresAt: "2026-12-25T00:00:00Z",
            },
          ]
        : [
            200,
            {
              users: {
                items: [
                  person("m", "Marco", "MASTER"),
                  person("a", "Ana", "ADMIN"),
                  person("r", "Rui", "EDITOR"),
                ],
                total: 3,
                page: 1,
              },
            },
          ],
    );
    mount(
      createElement(UsersWorkspace, { actorId, actorRole, dictionary: copy }),
    );
    await flush(220);
    return fetchMock;
  };
  const openMenu = async (index: number) => {
    const row = document.querySelectorAll('[data-testid="user-row"]')[index]!;
    await act(async () => row.querySelector("button")!.click());
    return [...document.querySelectorAll('[role="menuitem"]')].map((item) =>
      item.textContent?.trim(),
    );
  };

  it("põe remover por último e não dá menu ao Master", async () => {
    await mountTeam("m", "MASTER");
    const rows = document.querySelectorAll('[data-testid="user-row"]');
    expect(rows[0]!.querySelector("button")).toBeNull();
    expect(rows[0]!.textContent).toContain(copy.you);
    expect(await openMenu(1)).toEqual([
      copy.edit,
      copy.resetPassword,
      copy.remove,
    ]);
  });

  it("não oferece editar nem remover outro administrador a um administrador", async () => {
    await mountTeam("x", "ADMIN");
    expect(await openMenu(1)).toEqual([copy.resetPassword]);
  });

  it("troca o formulário de convite pelo link gerado", async () => {
    const fetchMock = await mountTeam("m", "MASTER");
    act(() => button(copy.newUser).click());
    type("#invite-name", "Bia");
    act(() =>
      document.querySelector<HTMLInputElement>('input[value="ADMIN"]')!.click(),
    );
    await act(async () => button(copy.createInvite).click());

    const invite = fetchMock.mock.calls.find(([url]) =>
      url.endsWith("/invites"),
    )!;
    expect(JSON.parse(String(invite[1]!.body))).toEqual({
      name: "Bia",
      role: "ADMIN",
    });
    expect(document.body.textContent).toContain(
      "https://a.example/admin/invite/t0",
    );
    expect(document.querySelector("#invite-name")).toBeNull();
  });
});

describe("Backup", () => {
  it("só exclui depois de confirmar", async () => {
    const copy = dictionary.backup;
    const fetchMock = stubFetch(() => [200, { snapshots: [] }]);
    mount(
      createElement(BackupWorkspace, {
        copy,
        initialSchedule: {
          enabled: false,
          intervalDays: 7,
          hour: 3,
          minute: 0,
          timezone: "UTC",
        },
        initialSnapshots: [
          {
            id: "s1",
            fileName: "s1.kastir",
            createdAt: "2026-12-20T03:00:00Z",
            sizeBytes: 2048,
            kastirVersion: "2.5.2",
            schemaVersion: "1",
            origin: "https://a.example",
            siteTitle: "Loja",
          },
        ],
      }),
    );
    const row = document.querySelector('[data-testid="backup-row"]')!;
    await act(async () => row.querySelector("button")!.click());
    expect(
      [...document.querySelectorAll('[role="menuitem"]')].map((item) =>
        item.textContent?.trim(),
      ),
    ).toEqual([copy.download, copy.restore, copy.delete]);
    await act(async () => button(copy.delete).click());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(copy.deleteTitle);

    const dialog = document.querySelector('[data-slot="dialog-content"]')!;
    await act(async () =>
      [...dialog.querySelectorAll("button")]
        .find((item) => item.textContent?.trim() === copy.delete)!
        .click(),
    );
    expect(fetchMock.mock.calls[0]).toEqual([
      "/api/admin/backup/snapshots/s1",
      { method: "DELETE" },
    ]);
  });
});
