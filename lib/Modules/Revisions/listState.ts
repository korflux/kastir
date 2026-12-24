/**
 * Estado de publicação das listagens (Páginas e Scripts): se o rascunho salvo difere do publicado e
 * quem fez a última mudança de conteúdo, pelo painel ou por um agente (MCP).
 *
 * Fonte única para o painel, o Início e as tools MCP de listagem. Não usa coluna nova: a pendência
 * compara a impressão digital do rascunho com a da revisão no ar, e a origem vem do registro de
 * atividades. As duas leituras são em lote, uma consulta por lista.
 */

export type ListLastChange = {
  source: "PANEL" | "MCP";
  at: Date;
  /** Nome de quem mudou; null quando a conta não existe mais. */
  by: string | null;
};

/** O mesmo dado depois do JSON da API. */
export type ListLastChangeDto = Omit<ListLastChange, "at"> & { at: string };

export type ListState = {
  hasUnpublishedChanges: boolean;
  /** null quando o registro já expirou (180 dias) ou nunca existiu. */
  lastChange: ListLastChange | null;
};

/** Recorte do banco usado aqui; as leituras são opcionais para bancos parciais de teste. */
type ListStateStores = {
  revisions?: {
    findMany?(args: {
      where: { id: { in: string[] } };
      select: { id: true; fingerprint: true };
    }): Promise<Array<{ id: string; fingerprint: string }>>;
  };
  log?: {
    findMany?(args: {
      where: {
        action: { in: string[] };
        objectType: "PAGE" | "SCRIPT";
        objectId: { in: string[] };
      };
      orderBy: { createdAt: "desc" };
      distinct: ["objectId"];
      select: {
        objectId: true;
        userId: true;
        source: true;
        createdAt: true;
      };
    }): Promise<
      Array<{
        objectId: string | null;
        userId: string;
        source: "PANEL" | "MCP";
        createdAt: Date;
      }>
    >;
  };
  users?: {
    findMany(args: {
      where: { id: { in: string[] } };
      select: { id: true; name: true };
    }): Promise<Array<{ id: string; name: string }>>;
  };
};

/**
 * Adapta o banco do módulo às leituras daqui. Os contratos `PageDatabase` e `SnippetDatabase`
 * declaram só as consultas do ciclo de vida, e o cliente real é o mesmo Prisma, que aceita estas.
 */
export function listStateStores(
  database: object,
  revisions: "pageRevision" | "snippetRevision",
): ListStateStores {
  const source = database as Record<string, unknown>;
  return {
    revisions: source[revisions] as ListStateStores["revisions"],
    log: source.logEntry as ListStateStores["log"],
    users: source.user as ListStateStores["users"],
  };
}

/** Ações que mudam o conteúdo; publicar, mover para a lixeira e fixar versão não contam. */
const CONTENT_ACTIONS = [
  "CREATED",
  "UPDATED",
  "DUPLICATED",
  "REVISION_RESTORED",
];

/**
 * Calcula o estado de cada item, na ordem recebida.
 *
 * Sem revisão publicada o item está sempre pendente, a mesma regra de `attachRevisionLifecycle`.
 * ponytail: `distinct` do Prisma filtra em memória, então lê todo o histórico de edição dos itens da
 * lista; trocar por `DISTINCT ON` quando a listagem passar de ~100 ms com registro cheio.
 */
export async function readListStates(
  items: ReadonlyArray<{
    id: string;
    publishedRevisionId?: string | null;
    fingerprint: string;
  }>,
  objectType: "PAGE" | "SCRIPT",
  stores: ListStateStores,
): Promise<ListState[]> {
  if (items.length === 0) return [];
  const publishedIds = items.flatMap((item) =>
    item.publishedRevisionId ? [item.publishedRevisionId] : [],
  );
  const [revisions, changes] = await Promise.all([
    publishedIds.length && stores.revisions?.findMany
      ? stores.revisions.findMany({
          where: { id: { in: publishedIds } },
          select: { id: true, fingerprint: true },
        })
      : [],
    stores.log?.findMany
      ? stores.log.findMany({
          where: {
            action: {
              in: CONTENT_ACTIONS.map((action) => `${objectType}_${action}`),
            },
            objectType,
            objectId: { in: items.map((item) => item.id) },
          },
          orderBy: { createdAt: "desc" },
          distinct: ["objectId"],
          select: {
            objectId: true,
            userId: true,
            source: true,
            createdAt: true,
          },
        })
      : [],
  ]);
  const userIds = [...new Set(changes.map((change) => change.userId))];
  const users =
    userIds.length && stores.users
      ? await stores.users.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true },
        })
      : [];
  const nameById = new Map(users.map((user) => [user.id, user.name]));
  const fingerprintById = new Map(
    revisions.map((revision) => [revision.id, revision.fingerprint]),
  );
  const changeById = new Map(
    changes.map((change) => [change.objectId, change]),
  );

  return items.map((item) => {
    const change = changeById.get(item.id);
    return {
      hasUnpublishedChanges:
        !item.publishedRevisionId ||
        fingerprintById.get(item.publishedRevisionId) !== item.fingerprint,
      lastChange: change
        ? {
            source: change.source,
            at: change.createdAt,
            by: nameById.get(change.userId) ?? null,
          }
        : null,
    };
  });
}
