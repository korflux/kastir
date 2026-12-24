import { customCodeService } from "@/lib/Modules/CustomCode/Service";
import type { HomeFeed, PendingItem } from "@/lib/Modules/Home/Types";
import { logsService } from "@/lib/Modules/Logs/Service";
import { canBulkMutate } from "@/lib/Modules/Panel/Policy";
import type { EffectiveRole } from "@/lib/Modules/Panel/Types";
import { pageService } from "@/lib/Modules/Pages/Service";

const settledOrNull = <T>(result: PromiseSettledResult<T>): T | null =>
  result.status === "fulfilled" ? result.value : null;

/**
 * Pendências e últimas mudanças da Home. Falha isolada vira `null` no bloco dela.
 *
 * O registro é de administradores: para EDITOR nem é consultado.
 * ponytail: lê todas as páginas com conteúdo para achar as pendentes, como a lista de Páginas já faz;
 * trocar por contagem no banco se a Home ficar lenta em site com milhares de páginas.
 */
export async function getHomeFeed(
  viewerId: string,
  role: EffectiveRole,
): Promise<HomeFeed> {
  const administrator = canBulkMutate(role);
  const [pages, scripts, logs] = await Promise.allSettled([
    pageService.listPages(),
    customCodeService.listSnippets({ pageSize: 100 }),
    administrator
      ? logsService.listLogs(viewerId, { page: 1, pageSize: 3 })
      : Promise.resolve(null),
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
    ...(administrator ? { recent: settledOrNull(logs)?.items ?? null } : {}),
  };
}
