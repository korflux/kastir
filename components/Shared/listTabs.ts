/**
 * Regra dos filtros das listagens: quem entra em cada um e quantos são.
 * Sem React, para a contagem e a lista usarem o mesmo predicado.
 */
export type ListTab =
  | "all"
  | "live"
  | "drafts"
  | "pending"
  | "agent"
  | "active"
  | "paused"
  | "everywhere"
  | "some"
  | "trash";

/** O que uma linha precisa informar para ser filtrada. */
export type ListRowState = {
  live: boolean;
  /** Rascunho salvo diferente do que está no ar (ou nunca publicado). */
  pending?: boolean;
  /** Última mudança de conteúdo feita por um agente. */
  agent?: boolean;
  /** Só scripts: roda no site todo, e não em páginas escolhidas. */
  everywhere?: boolean;
};

export function matchesTab(row: ListRowState, tab: ListTab): boolean {
  switch (tab) {
    case "live":
    case "active":
      return row.live;
    case "drafts":
    case "paused":
      return !row.live;
    case "pending":
      return Boolean(row.pending);
    case "agent":
      return Boolean(row.agent);
    case "everywhere":
      return row.everywhere === true;
    case "some":
      return row.everywhere === false;
    // A lixeira é outra consulta: o que ela devolve já é o conteúdo da aba.
    default:
      return true;
  }
}

/** Lê o estado de um item de Páginas ou Scripts como a API o devolve. */
export function publishableRowState(item: {
  status: "DRAFT" | "PUBLISHED";
  hasUnpublishedChanges?: boolean;
  lastChange?: { source: "PANEL" | "MCP" } | null;
}): ListRowState {
  return {
    live: item.status === "PUBLISHED",
    pending: item.hasUnpublishedChanges,
    agent: item.lastChange?.source === "MCP",
  };
}

/**
 * Contagem por aba. Na lixeira só se conhece a dela; fora dela, todas menos a dela, porque cada uma
 * vem de uma consulta e a tela não faz as duas.
 */
export function countTabs(
  rows: readonly ListRowState[],
  tabs: readonly ListTab[],
  active: ListTab,
): Partial<Record<ListTab, number>> {
  if (active === "trash") return { trash: rows.length };
  return Object.fromEntries(
    tabs
      .filter((tab) => tab !== "trash")
      .map((tab) => [tab, rows.filter((row) => matchesTab(row, tab)).length]),
  );
}
