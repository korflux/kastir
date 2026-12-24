/**
 * Estado das listagens de Páginas e Scripts: pendência de publicação pela impressão digital e
 * origem da última mudança pelo registro de atividades.
 */
import { describe, expect, it, vi } from "vitest";

import { readListStates } from "@/lib/Modules/Revisions/listState";
import { listStateData } from "@/lib/Modules/Mcp/Tools/Shared";

const at = new Date("2026-12-20T12:00:00.000Z");

function stores() {
  return {
    revisions: {
      findMany: vi.fn(async () => [
        { id: "rev-same", fingerprint: "same" },
        { id: "rev-old", fingerprint: "old" },
      ]),
    },
    log: {
      findMany: vi.fn(async () => [
        {
          objectId: "changed",
          userId: "u1",
          source: "MCP" as const,
          createdAt: at,
        },
        {
          objectId: "same",
          userId: "gone",
          source: "PANEL" as const,
          createdAt: at,
        },
      ]),
    },
    users: { findMany: vi.fn(async () => [{ id: "u1", name: "Ana" }]) },
  };
}

const items = [
  { id: "same", publishedRevisionId: "rev-same", fingerprint: "same" },
  { id: "changed", publishedRevisionId: "rev-old", fingerprint: "new" },
  { id: "never", publishedRevisionId: null, fingerprint: "x" },
];

describe("readListStates", () => {
  it("marca pendência por diferença de conteúdo e por nunca publicado, na ordem recebida", async () => {
    const states = await readListStates(items, "PAGE", stores());
    expect(states.map((state) => state.hasUnpublishedChanges)).toEqual([
      false,
      true,
      true,
    ]);
  });

  it("traz origem e nome; conta apagada vira null e item sem registro não tem mudança", async () => {
    const states = await readListStates(items, "PAGE", stores());
    expect(states.map((state) => state.lastChange)).toEqual([
      { source: "PANEL", at, by: null },
      { source: "MCP", at, by: "Ana" },
      null,
    ]);
  });

  it("consulta só ações de conteúdo do próprio tipo", async () => {
    const source = stores();
    await readListStates(items, "SCRIPT", source);
    expect(source.log.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          objectType: "SCRIPT",
          action: {
            in: [
              "SCRIPT_CREATED",
              "SCRIPT_UPDATED",
              "SCRIPT_DUPLICATED",
              "SCRIPT_REVISION_RESTORED",
            ],
          },
        }),
      }),
    );
  });

  it("lista vazia não consulta o banco", async () => {
    const source = stores();
    expect(await readListStates([], "PAGE", source)).toEqual([]);
    expect(source.log.findMany).not.toHaveBeenCalled();
  });
});

describe("listStateData (MCP)", () => {
  it("sai nas listagens e fica fora de onde o serviço não calcula", () => {
    expect(listStateData({})).toEqual({});
    expect(listStateData({ hasUnpublishedChanges: true })).toEqual({
      hasUnpublishedChanges: true,
      lastChange: null,
    });
  });
});
