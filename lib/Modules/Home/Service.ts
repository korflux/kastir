import { customCodeService } from "@/lib/Modules/CustomCode/Service";
import type {
  HomeFeed,
  PanelOverview,
  PendingItem,
} from "@/lib/Modules/Home/Types";
import { backupService } from "@/lib/Modules/Backup/Service";
import { logsService } from "@/lib/Modules/Logs/Service";
import { listMcpConnections } from "@/lib/Modules/Mcp/Connections";
import { mediaService } from "@/lib/Modules/Media/Service";
import { canBulkMutate } from "@/lib/Modules/Panel/Policy";
import { visibleMenuItems } from "@/lib/Modules/Panel/Permissions";
import type { EffectiveRole } from "@/lib/Modules/Panel/Types";
import { pageService } from "@/lib/Modules/Pages/Service";
import { splitTestsService } from "@/lib/Modules/SplitTests/Service";
import { usersService } from "@/lib/Modules/Users/Service";

function settledOr<T>(result: PromiseSettledResult<T>, fallback: T): T {
  return result.status === "fulfilled" ? result.value : fallback;
}

/**
 * Orquestra contagens da Home. allSettled: falha isolada zera o card,
 * sem derrubar o painel inteiro.
 */
export async function getPanelOverview(
  role: EffectiveRole = "MASTER",
): Promise<PanelOverview> {
  const includeUsers = visibleMenuItems(role).some(
    (item) => item.key === "users",
  );
  const [pages, media, scripts, splitTests, users] = await Promise.allSettled([
    pageService.countOverview(),
    mediaService.countOverview(),
    customCodeService.countOverview(),
    splitTestsService.countOverview(),
    includeUsers
      ? usersService.countOverview()
      : Promise.resolve({ total: 0, adminCount: 0 }),
  ]);

  return {
    pages: settledOr(pages, { total: 0, publishedThisWeek: 0 }),
    media: settledOr(media, { total: 0, totalSizeBytes: 0 }),
    scripts: settledOr(scripts, { total: 0, draftCount: 0 }),
    splitTests: settledOr(splitTests, { total: 0, inactiveCount: 0 }),
    users: settledOr(users, { total: 0, adminCount: 0 }),
  };
}

const settledOrNull = <T>(result: PromiseSettledResult<T>): T | null =>
  result.status === "fulfilled" ? result.value : null;

/**
 * Pendências, últimas mudanças, backup e agentes da Home. Falha isolada vira `null` no bloco dela.
 *
 * Registro e backup são de administradores: para EDITOR nem são consultados. As conexões já saem
 * filtradas por papel no próprio serviço (o Editor vê só as dele).
 * ponytail: lê todas as páginas com conteúdo para achar as pendentes, como a lista de Páginas já faz;
 * trocar por contagem no banco se a Home ficar lenta em site com milhares de páginas.
 */
export async function getHomeFeed(
  viewerId: string,
  role: EffectiveRole,
): Promise<HomeFeed> {
  const administrator = canBulkMutate(role);
  const [pages, scripts, logs, backups, agents] = await Promise.allSettled([
    pageService.listPages(),
    customCodeService.listSnippets({ pageSize: 100 }),
    administrator
      ? logsService.listLogs(viewerId, { page: 1, pageSize: 5 })
      : Promise.resolve(null),
    administrator ? backupService.listSnapshots() : Promise.resolve(null),
    listMcpConnections(viewerId, role),
  ]);

  const pageItems = settledOrNull(pages);
  const scriptItems = settledOrNull(scripts)?.items ?? null;
  const pending: PendingItem[] | null =
    pageItems && scriptItems
      ? [
          ...pageItems
            .filter((page) => page.hasUnpublishedChanges)
            .map((page) => ({
              kind: "page" as const,
              id: page.id,
              title: page.title,
              live: page.status === "PUBLISHED",
              lastChange: page.lastChange ?? null,
            })),
          ...scriptItems
            .filter((script) => script.hasUnpublishedChanges)
            .map((script) => ({
              kind: "script" as const,
              id: script.id,
              title: script.name,
              live: script.status === "PUBLISHED",
              lastChange: script.lastChange ?? null,
            })),
        ].sort(
          (a, b) =>
            (b.lastChange?.at.getTime() ?? 0) -
            (a.lastChange?.at.getTime() ?? 0),
        )
      : null;

  return {
    pending,
    livePages:
      pageItems?.filter((page) => page.status === "PUBLISHED").length ?? null,
    activeAgents:
      settledOrNull(agents)?.filter((connection) => connection.active).length ??
      null,
    ...(administrator
      ? {
          recent: settledOrNull(logs)?.items ?? null,
          lastBackupAt:
            settledOrNull(backups)
              // As de segurança existem só durante uma restauração.
              ?.filter((snapshot) => !snapshot.safety)
              .map((snapshot) => snapshot.createdAt)
              .sort()
              .at(-1) ?? null,
          backupKnown: backups.status === "fulfilled",
        }
      : {}),
  };
}
