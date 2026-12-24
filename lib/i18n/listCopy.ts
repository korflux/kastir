/**
 * Textos das listagens de Páginas, Scripts e Split tests (filtros, estado, linha, renomear).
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
    everywhere: string;
    some: string;
    trash: string;
  };
  states: {
    live: string;
    draft: string;
    active: string;
    paused: string;
  };
  clearFilter: string;
  /** Atalho para o filtro "Para publicar"; `{count}` itens. */
  pendingCount: string;
  sortAsc: string;
  sortDesc: string;
  /** Nome acessível do botão `⋯`; `{name}` é o item da linha. */
  actionsFor: string;
  /** `{name}` é a pessoa cuja conta autorizou o agente. */
  viaAgent: string;
  agent: string;
  /** Nome do ícone ao lado do título. */
  byAgent: string;
  changedBy: string;
  publish: string;
  pendingHint: string;
  publishChanges: string;
  moveToFolder: string;
  moved: string;
  trashed: string;
  linkCopied: string;
  undo: string;
  rename: {
    /** Item com endereço (páginas e testes). */
    title: string;
    /** Item só com nome (scripts). */
    titleName: string;
    name: string;
    address: string;
    liveWarning: string;
    publishWarning: string;
  };
  /** Vazio de uma aba de filtro com itens nas outras. */
  emptyFilter: string;
  noHits: string;
  /** `{count}` acessos em `{pages}` páginas de destino. */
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
    everywhere: "Whole site",
    some: "Some pages only",
    trash: "Trash",
  },
  states: {
    live: "Live",
    draft: "Draft",
    active: "Active",
    paused: "Paused",
  },
  sortAsc: "Sort by name, A to Z",
  sortDesc: "Sort by name, Z to A",
  clearFilter: "Clear filter",
  pendingCount: "{count} to publish",
  actionsFor: "Actions for {name}",
  viaAgent: "{name} via MCP",
  agent: "Agent via MCP",
  byAgent: "Edited by the agent",
  changedBy: "By {name}",
  publish: "Publish",
  pendingHint: "Has changes that are not on the site yet",
  publishChanges: "Publish changes",
  moveToFolder: "Move to folder",
  moved: "Moved to {folder}.",
  trashed: "Moved to trash.",
  linkCopied: "Link copied.",
  undo: "Undo",
  rename: {
    title: "Change name and address",
    titleName: "Change name",
    name: "Name",
    address: "Address",
    liveWarning: "This is live. The old link will stop working.",
    publishWarning:
      "The old link will stop working when you publish this change.",
  },
  emptyFilter: "Nothing here with this filter.",
  noHits: "No visits yet",
  traffic: "{count} visits across {pages} pages",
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
    everywhere: "No site todo",
    some: "Só em algumas páginas",
    trash: "Lixeira",
  },
  states: {
    live: "No ar",
    draft: "Rascunho",
    active: "Ativo",
    paused: "Pausado",
  },
  sortAsc: "Ordenar por nome, A a Z",
  sortDesc: "Ordenar por nome, Z a A",
  clearFilter: "Tirar o filtro",
  pendingCount: "{count} para publicar",
  actionsFor: "Ações de {name}",
  viaAgent: "{name} via MCP",
  agent: "Agente via MCP",
  byAgent: "Editado pelo agente",
  changedBy: "Por {name}",
  publish: "Publicar",
  pendingHint: "Tem mudança que ainda não está no site",
  publishChanges: "Publicar mudanças",
  moveToFolder: "Mover para pasta",
  moved: "Movido para {folder}.",
  trashed: "Movido para a lixeira.",
  linkCopied: "Link copiado.",
  undo: "Desfazer",
  rename: {
    title: "Mudar nome e endereço",
    titleName: "Mudar nome",
    name: "Nome",
    address: "Endereço",
    liveWarning: "Está no ar. O link antigo vai parar de funcionar.",
    publishWarning:
      "O link antigo vai parar de funcionar quando você publicar esta mudança.",
  },
  emptyFilter: "Nada aqui com este filtro.",
  noHits: "Nenhum acesso ainda",
  traffic: "{count} acessos em {pages} páginas",
};
