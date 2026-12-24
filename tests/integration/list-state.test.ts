/**
 * Estado das listagens no Postgres de teste: a pendência e a origem da última mudança vêm das tabelas
 * reais de revisão e de registro, sem coluna própria. O unitário (`tests/list-state.test.ts`) simula o
 * banco; aqui se prova a consulta (`distinct` com a mais recente primeiro) e a ligação com os serviços.
 */
import { afterAll, beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  describeIntegration,
  openIntegrationDatabase,
  type IntegrationDatabase,
} from "./helpers/db";

describeIntegration("estado das listagens", () => {
  let db: IntegrationDatabase;
  const logIds: string[] = [];

  beforeAll(async () => {
    db = await openIntegrationDatabase();
  });
  afterAll(async () => {
    await db.prisma.logEntry.deleteMany({ where: { id: { in: logIds } } });
    await db.close();
  });

  it("nunca publicada é pendente e a mudança mais recente vence", async () => {
    const { pageService } = await import("@/lib/Modules/Pages/Service");
    const { userId } = await db.owner();
    const page = await db.createPage("<h1>Oi</h1>");
    for (const [source, createdAt] of [
      ["PANEL", new Date("2026-12-01T00:00:00.000Z")],
      ["MCP", new Date("2026-12-02T00:00:00.000Z")],
    ] as const) {
      const entry = await db.prisma.logEntry.create({
        data: {
          userId,
          action: "PAGE_UPDATED",
          objectType: "PAGE",
          objectId: page.id,
          objectLabel: "Oi",
          source,
          createdAt,
        },
      });
      logIds.push(entry.id);
    }

    const listed = (await pageService.listPages()).find(
      (item) => item.id === page.id,
    );
    expect(listed).toMatchObject({
      hasUnpublishedChanges: true,
      lastChange: { source: "MCP", at: new Date("2026-12-02T00:00:00.000Z") },
    });
  });

  it("script igual à revisão publicada não é pendente", async () => {
    const { customCodeService } =
      await import("@/lib/Modules/CustomCode/Service");
    const { snippetSnapshotFingerprint } =
      await import("@/lib/Modules/Revisions/snapshot");
    const { snippetInclude, toSnippetRevisionSnapshot } =
      await import("@/lib/Modules/CustomCode/lifecycle");
    const { userId } = await db.owner();
    const snippet = await db.createSnippet("console.log(1)");
    const find = async () =>
      (await customCodeService.listSnippets({ search: snippet.name })).items[0];
    expect((await find())?.hasUnpublishedChanges).toBe(true);

    const row = await db.prisma.snippet.findUniqueOrThrow({
      where: { id: snippet.id },
      include: snippetInclude,
    });
    const snapshot = toSnippetRevisionSnapshot({
      ...row,
      triggerConfig: null,
    });
    const revision = await db.prisma.snippetRevision.create({
      data: {
        ...snapshot,
        snippetId: snippet.id,
        fingerprint: snippetSnapshotFingerprint(snapshot),
        authorId: userId,
      } as never,
    });
    await db.prisma.snippet.update({
      where: { id: snippet.id },
      data: { publishedRevisionId: revision.id },
    });
    expect((await find())?.hasUnpublishedChanges).toBe(false);
  });
});
