/**
 * Onde um arquivo é usado (`findMediaUses`), no Postgres real: rascunho e publicado contam, lixeira e
 * outro arquivo não.
 */
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, expect, it } from "vitest";

import {
  describeIntegration,
  openIntegrationDatabase,
  type IntegrationDatabase,
} from "./helpers/db";

describeIntegration("uso da mídia", () => {
  let db: IntegrationDatabase;
  beforeAll(async () => {
    db = await openIntegrationDatabase();
  });
  afterAll(async () => {
    await db.close();
  });

  it("lista páginas e scripts que citam o arquivo, sem lixeira nem outros arquivos", async () => {
    const { findMediaUses } = await import("@/lib/Modules/Media/Usage");
    const mediaId = randomUUID();
    const image = `<img src="/uploads/${mediaId}/a.webp">`;
    const page = await db.createPage(image);
    const script = await db.createSnippet(image);
    await db.createPage(`<img src="/uploads/${randomUUID()}/a.webp">`);
    const trashed = await db.createPage(image);
    await db.prisma.page.update({
      where: { id: trashed.id },
      data: { deletedAt: new Date() },
    });

    expect(
      (await findMediaUses(mediaId)).map(({ type, id }) => ({ type, id })),
    ).toEqual([
      { type: "PAGE", id: page.id },
      { type: "SCRIPT", id: script.id },
    ]);
  });

  it("conta a página que tirou a imagem do rascunho mas ainda a mostra no ar", async () => {
    const { findMediaUses } = await import("@/lib/Modules/Media/Usage");
    const { userId } = await db.owner();
    const mediaId = randomUUID();
    const page = await db.createPage("<h1>Sem imagem</h1>");
    const row = await db.prisma.page.findUniqueOrThrow({
      where: { id: page.id },
    });
    const revision = await db.prisma.pageRevision.create({
      data: {
        pageId: page.id,
        title: row.title,
        slug: row.slug,
        content: `<img src="/uploads/${mediaId}/a.webp">`,
        folderId: row.folderId,
        authorId: userId,
        fingerprint: randomUUID(),
      },
    });
    await db.prisma.page.update({
      where: { id: page.id },
      data: { publishedRevisionId: revision.id },
    });

    expect((await findMediaUses(mediaId)).map(({ id }) => id)).toEqual([
      page.id,
    ]);
  });
});
