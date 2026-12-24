/**
 * Textos das listagens de Páginas, Scripts e Split tests (abas, selos, menu da linha).
 *
 * Módulo próprio, e não só um trecho de `panel.ts`, porque `components/Shared/ContentList.tsx` usa o
 * bloco em inglês como padrão fora do layout do painel, sem levar o dicionário inteiro ao navegador.
 */
export type ListCopy = {
  filterLabel: string;
  tabs: {
    all: string;
    live: string;
    drafts: string;
    pending: string;
    agent: string;
    active: string;
    paused: string;
    trash: string;
  };
  states: {
    live: string;
    livePending: string;
    liveAgent: string;
    draft: string;
    draftAgent: string;
    active: string;
    paused: string;
  };
  sortAsc: string;
  sortDesc: string;
  sortName: string;
  /** Nome acessível do botão `⋯`; `{name}` é o item da linha. */
  actionsFor: string;
  /** `{name}` é a pessoa cuja conta autorizou o agente. */
  viaAgent: string;
  agent: string;
  publishChanges: string;
  /** Vazio de uma aba de filtro com itens nas outras. */
  emptyFilter: string;
  noHits: string;
  /** Divisão de tráfego: `{shares}` (ex.: "60% / 40%") e `{count}` acessos. */
  traffic: string;
};

export const listCopyEn: ListCopy = {
  filterLabel: "Filter the list",
  tabs: {
    all: "All",
    live: "Live",
    drafts: "Drafts",
    pending: "To publish",
    agent: "From agent",
    active: "Active",
    paused: "Paused",
    trash: "Trash",
  },
  states: {
    live: "Live",
    livePending: "Live, changes pending",
    liveAgent: "Live, edited by agent",
    draft: "Draft",
    draftAgent: "Agent draft",
    active: "Active",
    paused: "Paused",
  },
  sortAsc: "Sort by name, A to Z",
  sortDesc: "Sort by name, Z to A",
  sortName: "Name",
  actionsFor: "Actions for {name}",
  viaAgent: "{name} via MCP",
  agent: "Agent via MCP",
  publishChanges: "Publish changes",
  emptyFilter: "Nothing here with this filter.",
  noHits: "No visits yet",
  traffic: "{shares} of {count} visits",
};

export const listCopyPtBr: ListCopy = {
  filterLabel: "Filtrar a lista",
  tabs: {
    all: "Tudo",
    live: "No ar",
    drafts: "Rascunhos",
    pending: "Para publicar",
    agent: "Do agente",
    active: "Ativos",
    paused: "Pausados",
    trash: "Lixeira",
  },
  states: {
    live: "No ar",
    livePending: "No ar, com pendência",
    liveAgent: "No ar, agente editou",
    draft: "Rascunho",
    draftAgent: "Rascunho do agente",
    active: "Ativo",
    paused: "Pausado",
  },
  sortAsc: "Ordenar por nome, A a Z",
  sortDesc: "Ordenar por nome, Z a A",
  sortName: "Nome",
  actionsFor: "Ações de {name}",
  viaAgent: "{name} via MCP",
  agent: "Agente via MCP",
  publishChanges: "Publicar mudanças",
  emptyFilter: "Nada aqui com este filtro.",
  noHits: "Nenhum acesso ainda",
  traffic: "{shares} de {count} acessos",
};
