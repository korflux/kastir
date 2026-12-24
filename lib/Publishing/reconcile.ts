import "server-only";

import { prisma } from "@/lib/prisma";
import {
  resolvePublishedPage,
  type PublishedPageSource,
} from "@/lib/Modules/Revisions/publishedState";
import {
  createPageFileStore,
  type PageFileStore,
} from "@/lib/Publishing/fileStore";
import { rebuildSettings } from "@/lib/Publishing/settingsRebuild";
import {
  backfillPublishedRevisions,
  type RevisionBackfillDatabase,
} from "@/lib/Modules/Revisions/backfill";
import type { TriggerConfig } from "@/lib/Modules/CustomCode/Types";

export type PublishedSiteReconcileDatabase = {
  page: {
    findMany(args: {
      where: { status: "PUBLISHED"; deletedAt: null };
      include?: { publishedRevision: true };
    }): Promise<PublishedPageSource[]>;
  };
};

export type PublishedSiteReconcileDependencies = {
  database: PublishedSiteReconcileDatabase;
  fileStore: PageFileStore;
  rebuildGlobal: () => Promise<void>;
  backfill?: () => Promise<unknown>;
};

/**
 * Liga o backfill ao client Prisma sem cast do banco inteiro: campo inexistente
 * ou renomeado no schema acusa no typecheck. A única conversão é a de
 * `triggerConfig`, `Json` no Prisma e `TriggerConfig` no snapshot; o valor só é
 * gravado depois de validado pelo schema de Custom Code. Na escrita, `undefined`
 * deixa a coluna NULL, porque o tipo `Json?` do Prisma não aceita `null` literal.
 */
const backfillDatabase: RevisionBackfillDatabase = {
  page: {
    findMany: () => prisma.page.findMany(),
    update: (args) => prisma.page.update(args),
  },
  user: { findFirst: (args) => prisma.user.findFirst(args) },
  snippet: {
    findMany: async (args) =>
      (await prisma.snippet.findMany(args)).map((snippet) => ({
        ...snippet,
        triggerConfig: snippet.triggerConfig as TriggerConfig | null,
      })),
    update: (args) => prisma.snippet.update(args),
  },
  pageRevision: {
    findFirst: (args) => prisma.pageRevision.findFirst(args),
    create: (args) => prisma.pageRevision.create(args),
  },
  snippetRevision: {
    findFirst: (args) => prisma.snippetRevision.findFirst(args),
    create: ({ data }) =>
      prisma.snippetRevision.create({
        data: { ...data, triggerConfig: data.triggerConfig ?? undefined },
      }),
  },
};

const defaultDependencies: PublishedSiteReconcileDependencies = {
  database: prisma as unknown as PublishedSiteReconcileDatabase,
  fileStore: createPageFileStore(),
  rebuildGlobal: () => rebuildSettings("GLOBAL"),
  backfill: () => backfillPublishedRevisions(backfillDatabase),
};

export type PublishedSiteReconcileResult = {
  checked: number;
  missing: number;
  rebuilt: boolean;
};

/**
 * Published pages are served as static files under public/ (see nginx.conf);
 * nothing re-renders them on request. Some hosts (e.g. a PaaS app configured
 * without a persistent volume mount) recreate that directory from the image
 * on every deploy, silently dropping every previously published page even
 * though the database still says PUBLISHED. Detect that by checking whether
 * each published page's static output still exists on disk, and rebuild the
 * whole site if any are missing so links recover without manual action.
 */
export async function reconcilePublishedSite(
  dependencies: PublishedSiteReconcileDependencies = defaultDependencies,
): Promise<PublishedSiteReconcileResult> {
  // O backfill não pode impedir a recuperação do HTML publicado, que é o motivo
  // deste passo existir: se falhar, registra e segue, e o próximo boot tenta de novo.
  try {
    await dependencies.backfill?.();
  } catch (error) {
    console.error(
      "[Kastir] Revision backfill failed",
      error instanceof Error ? error.name : "unknown error",
    );
  }
  const pages = await dependencies.database.page.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    include: { publishedRevision: true },
  });
  const publishedPages = pages
    .map(resolvePublishedPage)
    .filter((page) => page !== null);
  if (publishedPages.length === 0)
    return { checked: 0, missing: 0, rebuilt: false };

  let missing = 0;
  for (const page of publishedPages) {
    const content = await dependencies.fileStore.read(page.slug);
    if (content === null) missing += 1;
  }

  if (missing === 0)
    return { checked: publishedPages.length, missing: 0, rebuilt: false };

  await dependencies.rebuildGlobal();
  return { checked: publishedPages.length, missing, rebuilt: true };
}
