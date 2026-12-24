import { listCopyEn, listCopyPtBr, type ListCopy } from "@/lib/i18n/listCopy";
import type { McpScope } from "@/lib/Modules/Mcp/Scopes";
import {
  NEW_POPUP_TEMPLATE_EN,
  NEW_POPUP_TEMPLATE_PT_BR,
  NEW_SCRIPT_TEMPLATE_EN,
  NEW_SCRIPT_TEMPLATE_PT_BR,
} from "@/lib/Modules/CustomCode/newScriptTemplate";
import {
  NEW_PAGE_TEMPLATE_EN,
  NEW_PAGE_TEMPLATE_PT_BR,
} from "@/lib/Modules/Pages/newPageTemplate";

export type ActivationPromptCopy = {
  title: string;
  description: string;
  keepDraft: string;
};

const ACTIVATION_PROMPT_EN: ActivationPromptCopy = {
  title: "Activate now?",
  description:
    "This item is saved as a draft and is not live yet. Activate it now, or continue editing as a draft.",
  keepDraft: "Continue as draft",
};

const ACTIVATION_PROMPT_PT_BR: ActivationPromptCopy = {
  title: "Ativar agora?",
  description:
    "Este item foi salvo como rascunho e ainda não está no ar. Ative agora ou continue editando como rascunho.",
  keepDraft: "Continuar rascunho",
};

/**
 * Textos do ciclo "no ar / fora do ar" de Pages e Scripts: switch, confirmação de tirar do
 * ar, avisos de resultado e cabeçalho do editor. Listagens e editores só recebem o
 * dicionário do próprio módulo, por isso o bloco mora em `pages.publishing` e
 * `customCode.publishing` (mesmas chaves, textos de módulo nos campos de
 * `PublishingModuleCopy`).
 *
 * Os campos `switch*`, `button*`, `menu*` e `reason*` são as chaves devolvidas por
 * `getEditorHeaderState` (revisionEditorState.ts): o componente lê `copy[state.campo]`.
 * Placeholders: `{date}` e `{author}` (formatados pelo componente).
 */
export type PublishingCopy = {
  /** Switch: estado no ar. */
  switchLive: string;
  /** Switch: fora do ar, com versão publicada guardada. */
  switchOff: string;
  /** Switch: fora do ar e nunca publicada (texto com gênero do módulo). */
  switchNeverPublished: string;
  /** Nome acessível do switch quando está fora do ar (a ação de ligar). */
  switchTurnOn: string;
  /** Nome acessível do switch quando está no ar (a ação de desligar). */
  switchTurnOff: string;
  /** Confirmação ao desligar: título, frase (texto do módulo) e botão destrutivo. */
  unpublishTitle: string;
  unpublishDescription: string;
  unpublishConfirm: string;
  /** Avisos de sucesso (toast): editor e listagem. */
  noticeSavedAndPublished: string;
  /**
   * "Salvar e publicar" em que o salvar iguala o rascunho ao que já está no ar: o servidor recusa
   * publicar ("sem alteração") e nada foi publicado, então o aviso não pode dizer "publicado".
   */
  noticeSavedAlreadyLive: string;
  noticePublished: string;
  noticeBackLive: string;
  noticeTakenOffline: string;
  noticeDraftSaved: string;
  noticeSavedNotPublished: string;
  /** Botão principal do cabeçalho e seus estados ocupados. */
  buttonSave: string;
  buttonSaveAndPublish: string;
  buttonCreate: string;
  buttonSaving: string;
  buttonPublishing: string;
  /** Indicador de edição não salva e faixa de alteração salva não publicada. */
  unsavedIndicator: string;
  pendingBanner: string;
  /** Nome acessível e tooltip do trigger do menu ⋯. */
  moreActions: string;
  /** Primeira linha do menu ⋯ (versão no ar, publicada fora do ar, nunca publicada). */
  menuLiveVersion: string;
  menuStoredVersion: string;
  menuNeverPublished: string;
  /** Ação "Salvar sem publicar" do menu ⋯ e sua linha de ajuda. */
  menuSaveWithoutPublishing: string;
  menuSaveWithoutPublishingHint: string;
  /** Motivos de um controle estar desabilitado (C4: nenhum bloqueio sem texto). */
  reasonInspecting: string;
  reasonNothingToSave: string;
  reasonNothingToPublish: string;
  reasonInvalidForm: string;
  reasonNewItem: string;
};

/** Campos de `PublishingCopy` cujo texto muda entre Pages e Scripts (gênero e vocabulário). */
type PublishingModuleCopy = Pick<
  PublishingCopy,
  | "switchNeverPublished"
  | "menuNeverPublished"
  | "unpublishDescription"
  | "reasonInvalidForm"
>;

/** Pages acrescenta Pré-visualizar ao menu ⋯; Scripts não tem página própria. */
export type PagesPublishingCopy = PublishingCopy & {
  menuPreview: string;
  menuPreviewHint: string;
};

const PUBLISHING_SHARED_EN: Omit<PublishingCopy, keyof PublishingModuleCopy> = {
  switchLive: "Live",
  switchOff: "Offline",
  switchTurnOn: "Put live",
  switchTurnOff: "Take offline",
  unpublishTitle: "Take offline?",
  unpublishConfirm: "Take offline",
  noticeSavedAndPublished: "Saved and published.",
  noticeSavedAlreadyLive: "Saved. The live version already matches this draft.",
  noticePublished: "Published.",
  noticeBackLive: "Back live.",
  noticeTakenOffline: "Taken offline.",
  noticeDraftSaved: "Draft saved. Still offline.",
  noticeSavedNotPublished:
    "Saved without publishing. The live version is unchanged.",
  buttonSave: "Save",
  buttonSaveAndPublish: "Save and publish",
  buttonCreate: "Create",
  buttonSaving: "Saving…",
  buttonPublishing: "Publishing…",
  unsavedIndicator: "Unsaved",
  pendingBanner: "There are saved changes that are not live yet.",
  moreActions: "More actions",
  menuLiveVersion: "Live version: {date} · {author}",
  menuStoredVersion: "Published version (offline): {date} · {author}",
  menuSaveWithoutPublishing: "Save without publishing",
  menuSaveWithoutPublishingHint:
    "Keeps your work; the live version only changes on the next Save and publish.",
  reasonInspecting: "Paused while comparing",
  reasonNothingToSave: "Nothing to save.",
  reasonNothingToPublish:
    "Nothing to publish: what is in the editor is already live.",
  reasonNewItem: "Available after you create it.",
};

const PUBLISHING_SHARED_PT_BR: Omit<
  PublishingCopy,
  keyof PublishingModuleCopy
> = {
  switchLive: "No ar",
  switchOff: "Fora do ar",
  switchTurnOn: "Colocar no ar",
  switchTurnOff: "Tirar do ar",
  unpublishTitle: "Tirar do ar?",
  unpublishConfirm: "Tirar do ar",
  noticeSavedAndPublished: "Salvo e publicado.",
  noticeSavedAlreadyLive: "Salvo. O ar já está com esta versão.",
  noticePublished: "Publicado.",
  noticeBackLive: "De volta ao ar.",
  noticeTakenOffline: "Fora do ar.",
  noticeDraftSaved: "Rascunho salvo. Continua fora do ar.",
  noticeSavedNotPublished:
    "Salvo sem publicar. O ar continua com a versão anterior.",
  buttonSave: "Salvar",
  buttonSaveAndPublish: "Salvar e publicar",
  buttonCreate: "Criar",
  buttonSaving: "Salvando…",
  buttonPublishing: "Publicando…",
  unsavedIndicator: "Não salvo",
  pendingBanner: "Há alterações salvas que ainda não estão no ar.",
  moreActions: "Mais ações",
  menuLiveVersion: "Versão no ar: {date} · {author}",
  menuStoredVersion: "Versão publicada (fora do ar): {date} · {author}",
  menuSaveWithoutPublishing: "Salvar sem publicar",
  menuSaveWithoutPublishingHint:
    "Guarda o trabalho; o ar só muda no próximo Salvar e publicar.",
  reasonInspecting: "Pausado durante a comparação",
  reasonNothingToSave: "Nada para salvar.",
  reasonNothingToPublish:
    "Nada para publicar: o que está no editor já está no ar.",
  reasonNewItem: "Disponível depois de criar.",
};

export type PanelDictionary = {
  login: {
    title: string;
    description: string;
    email: string;
    password: string;
    submit: string;
    submitting: string;
    invalidCredentials: string;
    invalidForm: string;
    tooManyAttempts: string;
    unavailable: string;
    forgot: string;
  };
  mcpConsent: {
    title: string;
    description: string;
    client: string;
    unverifiedBadge: string;
    unverifiedWarning: string;
    redirectUri: string;
    resource: string;
    scopesTitle: string;
    scopes: Record<McpScope, string>;
    unknownScope: string;
    allow: string;
    deny: string;
    working: string;
    error: string;
    invalidRequest: string;
    invalidRole: string;
    deniedTitle: string;
    neverTitle: string;
    neverDelete: string;
    technicalDetails: string;
    revokeHint: string;
  };
  mcpConnections: {
    title: string;
    description: string;
    endpoint: string;
    created: string;
    lastTokenIssued: string;
    active: string;
    inactive: string;
    revoke: string;
    revoking: string;
    empty: string;
    loading: string;
    error: string;
    retry: string;
    noTokenIssued: string;
    /** Cancelar do diálogo de revogação (ConfirmDialog). */
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    copy: string;
    copied: string;
    howTitle: string;
    how: Array<{ client: string; steps: string[] }>;
    connected: string;
    by: string;
    permissionsCount: string;
    emptyDetail: string;
    revokeTitle: string;
    revokeDescription: string;
  };
  menu: {
    home: string;
    panel: string;
    pages: string;
    media: string;
    scripts: string;
    splitTests: string;
    users: string;
    connections: string;
    logs: string;
    settings: string;
  };
  bulk: {
    selected: string;
    selectItem: string;
    selectAll: string;
    selectionLimit: string;
    clear: string;
    moveFolder: string;
    moveToTrash: string;
    convertWebp: string;
    delete: string;
    save: string;
    cancel: string;
    working: string;
    success: string;
    partial: string;
    failed: string;
    noPermission: string;
  };
  backup: {
    exportDescription: string;
    /** CTA do mockup ("Create a Snapshot"). */
    createSnapshot: string;
    exportWorking: string;
    exportCredentialsWarning: string;
    importTitle: string;
    importDescription: string;
    importChooseFile: string;
    /** Botão "Select Archive" do mockup. */
    importStage: string;
    importConfirm: string;
    importWorking: string;
    historyTitle: string;
    historyEmpty: string;
    download: string;
    restore: string;
    restoreWorking: string;
    delete: string;
    confirmationLabel: string;
    /** Dica ao lado de cada snapshot; `{phrase}` é a frase de confirmação. */
    targetOrigin: string;
    replacements: string;
    jobStatus: string;
    refresh: string;
    error: string;
    successExport: string;
    successRestore: string;
    successImport: string;
    recoveryBadge: string;
    recoveryHint: string;
    downloadExport: string;
    restoreConfirmPlaceholder: string;
    sessionExpired: string;
    sessionEndedTitle: string;
    sessionEndedRestoreDescription: string;
    sessionEndedImportDescription: string;
    goToLogin: string;
    /** Seção de agendamento de snapshot automático (fase 33). */
    autoDescription: string;
    autoEnabled: string;
    autoIntervalDays: string;
    autoTime: string;
    autoTimezone: string;
    autoSave: string;
    autoSaving: string;
    autoSaved: string;
    autoSavedSchedulerDeferred: string;
    autoInvalidInterval: string;
    /** Cancelar do diálogo de restauração (ConfirmDialog). */
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    restoreTitle: string;
    restoreDescription: string;
    deleteTitle: string;
    deleteDescription: string;
    deleting: string;
  };
  /** Textos de componentes compartilhados entre módulos (ver `PanelCommonCopyProvider`). */
  common: {
    /** Título da coluna Details dos editores. */
    details: string;
    /** Anunciado ao leitor de tela pela marca de campo obrigatório. */
    required: string;
    mediaPicker: {
      folder: string;
      allMedia: string;
      search: string;
      empty: string;
      loading: string;
      /** Troca de imagem no código: comparação, dica da miniatura e aviso com Desfazer. */
      current: string;
      replacement: string;
      chooseBelow: string;
      swapHint: string;
      swapped: string;
      undo: string;
    };
    /** Listagens de Páginas, Scripts e Split tests (`lib/i18n/listCopy.ts`). */
    list: ListCopy;
  };
  shell: {
    brand: string;
    panel: string;
    openMenu: string;
    theme: string;
    switchToLight: string;
    switchToDark: string;
    notifications: string;
    profile: string;
    accessSite: string;
    setup: string;
    more: string;
    closeMore: string;
    /** Título do grupo de telas de sistema do menu lateral. */
    system: string;
    /** Busca do painel (Ctrl K). */
    search: string;
    searchPlaceholder: string;
    searchEmpty: string;
    /** Preferência local de quais abas do menu ficam visíveis. */
    customizeMenu: string;
    customizeMenuDescription: string;
  };
  notifications: {
    title: string;
    description: string;
    buttonLabel: string;
    unreadCount: string;
    unread: string;
    read: string;
    markAsRead: string;
    relatedLink: string;
    loading: string;
    empty: string;
    error: string;
    retry: string;
    close: string;
  };
  profile: {
    title: string;
    description: string;
    name: string;
    role: string;
    roles: {
      MASTER: string;
      ADMIN: string;
      EDITOR: string;
    };
    save: string;
    saving: string;
    saved: string;
    invalidName: string;
    updateFailed: string;
    close: string;
    logout: string;
  };
  footer: {
    version: string;
    releases: string;
  };
  home: {
    greeting: string;
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
    newPage: string;
    /** Pendências de publicação. */
    pendingTitle: string;
    pendingEmpty: string;
    pendingEmptyDetail: string;
    /** `{count}` itens além dos mostrados. */
    pendingMore: string;
    kindPage: string;
    kindScript: string;
    review: string;
    recentTitle: string;
    recentEmpty: string;
    viewAll: string;
    siteTitle: string;
    livePages: string;
    activeScripts: string;
    activeTests: string;
    mediaFiles: string;
    /** `{count}` arquivos e `{size}` em MB. */
    mediaDetail: string;
    people: string;
    lastBackup: string;
    noBackup: string;
    agents: string;
    unavailable: string;
  };
  tour: {
    title: string;
    description: string;
    progress: string;
    previous: string;
    next: string;
    finish: string;
    skip: string;
    close: string;
    pagesTitle: string;
    pagesDescription: string;
    mediaTitle: string;
    mediaDescription: string;
    customCodeTitle: string;
    customCodeDescription: string;
    usersTitle: string;
    usersDescription: string;
    logsTitle: string;
    logsDescription: string;
  };
  pages: {
    title: string;
    description: string;
    newPage: string;
    searchBy: string;
    allPages: string;
    /** Filtro de pasta da lista, sem pasta escolhida. */
    allFolders: string;
    folderDescription: string;

    trashDescription: string;
    titleLabel: string;
    /** Label do campo no editor (Figma: Name). */
    nameLabel: string;
    pageColumn: string;
    author: string;
    /** Coluna na lixeira: quem moveu a página pro trash. */
    deletedBy: string;
    folderLabel: string;
    createdAtLabel: string;
    publishedAtLabel: string;
    delete: string;

    status: string;
    activeSnippets: string;
    published: string;
    draft: string;
    created: string;
    deleted: string;
    actions: string;
    edit: string;
    /** Prévia dentro do painel: modo Página do editor e botão "Ver" da lista. */
    viewer: {
      modeLabel: string;
      code: string;
      page: string;
      deviceLabel: string;
      computer: string;
      tablet: string;
      phone: string;
      view: string;
      edit: string;
      openLive: string;
      openDraft: string;
      loading: string;
      error: string;
      tooMany: string;
      retry: string;
      externalAssets: string;
    };
    publicUrl: string;
    copyUrl: string;
    back: string;
    create: string;
    folders: string;
    trash: string;
    deletedPages: string;
    active: string;

    empty: string;
    loading: string;
    error: string;
    save: string;
    invalidForm: string;
    duplicate: string;
    moveToTrash: string;
    quickEdit: string;
    moveToFolder: string;
    confirmBulkTrashTitle: string;
    confirmBulkTrashDescription: string;
    confirmBulkPermanentTitle: string;
    confirmBulkPermanentDescription: string;
    restore: string;
    permanentlyDelete: string;
    confirmPermanentTitle: string;
    confirmPermanentDescription: string;
    slugConflict: string;
    contentTooLarge: string;
    retry: string;
    working: string;
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    /** Seletor de imagem do editor de código (título e confirmar); o cancelar reusa `cancel`. */
    chooseImage: string;
    selectImage: string;
    confirmTrashTitle: string;
    confirmTrashDescription: string;
    confirmFolderDeleteTitle: string;
    confirmFolderDeleteDescription: string;
    editorDescription: string;
    content: string;
    contentPlaceholder: string;
    contentBytes: string;
    newPageTemplate: string;
    selectFolder: string;
    seo: string;
    seoTitle: string;
    seoDescription: string;
    seoKeyword: string;
    /** Switch, confirmação, avisos e cabeçalho do editor (fase 2). */
    publishing: PagesPublishingCopy;
  };
  media: {
    title: string;
    description: string;
    allMedia: string;
    allFolders: string;
    folders: string;
    folderDescription: string;
    upload: string;
    uploading: string;
    chooseFiles: string;
    searchPlaceholder: string;
    empty: string;
    loading: string;
    error: string;
    retry: string;
    selected: string;
    deleteSelected: string;
    delete: string;
    replace: string;
    convertToWebp: string;
    convertAllToWebp: string;
    converting: string;
    copyLink: string;
    largeRaster: string;
    details: string;
    name: string;
    alt: string;
    descriptionLabel: string;
    save: string;
    saving: string;
    saved: string;
    type: string;
    size: string;
    status: string;
    ready: string;
    processing: string;
    failed: string;
    date: string;
    viewGrid: string;
    viewList: string;
    confirmDeleteTitle: string;
    confirmDeleteDescription: string;
    /** Frase exata exigida no delete em lote (2+). */
    confirmBulkDeletePhrase: string;
    confirmBulkDeletePhraseLabel: string;
    confirmFolderDeleteTitle: string;
    confirmFolderDeleteDescription: string;
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    working: string;
    uploadHint: string;
    moveToFolder: string;
  };
  settings: {
    title: string;
    siteTitle: string;
    tagline: string;
    taglineHelp: string;
    seoDescription: string;
    seoDescriptionHelp: string;
    favicon: string;
    faviconHelp: string;
    faviconNone: string;
    selectMedia: string;
    clearMedia: string;
    url: string;
    urlHelp: string;
    localization: string;
    siteLanguage: string;
    siteLanguageHelp: string;
    timezone: string;
    dateFormat: string;
    timeFormat: string;
    weekStartsOn: string;
    homePage: string;
    homePageNone: string;
    homePageHelp: string;
    notFoundPage: string;
    /** Rótulo curto do mockup Settings ("404 Redirect"). */
    notFoundNone: string;
    notFoundHelp: string;
    redirect404: string;
    /** Rótulo curto do mockup ("Redirect to Home Page"). */
    indexable: string;
    allowAiCrawlers: string;
    sitemapEnabled: string;
    cache: string;
    cacheHelp: string;
    cloudflareToken: string;
    tokenConfigured: string;
    tokenPlaceholder: string;
    removeToken: string;
    cloudflareZoneId: string;
    webpConversion: string;
    webpHelp: string;
    revisionRetentionLimit: string;
    revisionRetentionHelp: string;
    verifyPublished: string;
    save: string;
    saving: string;
    saved: string;
    error: string;
    confirmUrlTitle: string;
    confirmUrlDescription: string;
    confirm: string;
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    queueFailed: string;
    invalidTitle: string;
    formats: {
      en: string;
      ptBR: string;
      dateDMY: string;
      dateMDY: string;
      dateISO: string;
      time24: string;
      time12: string;
      sunday: string;
      monday: string;
      tuesday: string;
      wednesday: string;
      thursday: string;
      friday: string;
      saturday: string;
    };
    sections: {
      site: string;
      search: string;
      language: string;
      publishing: string;
      backup: string;
    };
    sectionsLabel: string;
    redirect404Help: string;
    indexableHelp: string;
    sitemapHelp: string;
    allowAiCrawlersHelp: string;
    noResults: string;
    unsavedOne: string;
    unsavedMany: string;
    unsavedLeave: string;
    discard: string;
  };
  splitTests: {
    title: string;
    description: string;
    newCampaign: string;
    name: string;
    /** Coluna da lista (Figma: Tests). */
    testsColumn: string;
    /** Coluna do editor de destinos (Figma: Page). */
    pageColumn: string;
    /** Coluna do editor de destinos (Figma: URL). */
    urlColumn: string;
    slug: string;
    status: string;
    /** ACTIVE no banco; UI/Figma: Published. */
    published: string;
    /** PAUSED no banco; UI/Figma: Draft — /s/slug → 404. */
    draft: string;
    publish: string;
    unpublish: string;
    active: string;
    paused: string;
    activateCampaign: string;
    pauseCampaign: string;
    destinations: string;
    /** Contagem na lista — ex.: "2 Urls". */
    destinationsCount: string;
    destinationUrl: string;
    destinationLabel: string;
    /** Seed do 1º destino ao criar campanha. */
    defaultDestinationName: string;
    /** Name + URL obrigatórios no form de destino. */
    destinationRequired: string;
    newDestination: string;
    addDestination: string;
    removeDestination: string;
    pauseDestination: string;
    activateDestination: string;
    editDestination: string;
    saveDestination: string;
    cannotPauseLastActive: string;
    moveUp: string;
    moveDown: string;
    theoretical: string;
    real: string;
    hits: string;
    totalHits: string;
    publicUrl: string;
    copyUrl: string;
    copied: string;
    save: string;
    saved: string;
    create: string;
    edit: string;
    quickEdit: string;
    quickEditValidationError: string;
    delete: string;
    actions: string;
    author: string;
    created: string;
    createdAtLabel: string;
    updatedAtLabel: string;
    search: string;
    searchBy: string;
    empty: string;
    loading: string;
    error: string;
    retry: string;
    back: string;
    working: string;
    confirmDeleteTitle: string;
    confirmDeleteDescription: string;
    confirmDeleteDestinationTitle: string;
    confirmDeleteDestinationDescription: string;
    /** Soft delete (paridade Pages). */
    moveToTrash: string;
    confirmBulkTrashTitle: string;
    confirmBulkTrashDescription: string;
    confirmBulkPermanentTitle: string;
    confirmBulkPermanentDescription: string;
    confirmTrashTitle: string;
    confirmTrashDescription: string;
    deletedCampaigns: string;
    restore: string;
    permanentlyDelete: string;
    confirmPermanentTitle: string;
    confirmPermanentDescription: string;
    deleted: string;
    deletedBy: string;
    confirm: string;
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    atLeastOneDestination: string;
    activationPrompt: ActivationPromptCopy;
  };
  customCode: {
    title: string;
    description: string;
    newSnippet: string;
    /** Canonical HTML seed for a brand-new script (base variant). */
    newScriptTemplate: string;
    /** Canonical popup seed for MCP `{ popup: true }` — not shown in the panel. */
    popupTemplate: string;
    name: string;
    /** Coluna da lista (Figma: Script). */
    scriptColumn: string;
    location: string;
    header: string;
    bodyStart: string;
    bodyEnd: string;
    content: string;
    priority: string;
    scope: string;
    status: string;
    allPages: string;
    specificPages: string;
    pages: string;
    selectPages: string;
    searchPages: string;
    save: string;
    published: string;
    draft: string;
    duplicate: string;
    delete: string;
    confirmDeleteTitle: string;
    confirmDeleteDescription: string;
    /** Soft delete (paridade Pages). */
    moveToTrash: string;
    quickEdit: string;
    confirmBulkTrashTitle: string;
    confirmBulkTrashDescription: string;
    confirmBulkPermanentTitle: string;
    confirmBulkPermanentDescription: string;
    confirmTrashTitle: string;
    confirmTrashDescription: string;
    deletedScripts: string;
    restore: string;
    permanentlyDelete: string;
    confirmPermanentTitle: string;
    confirmPermanentDescription: string;
    deleted: string;
    deletedBy: string;
    actions: string;
    author: string;
    created: string;
    updated: string;
    searchSnippets: string;
    searchBy: string;
    loadMorePages: string;
    /** Estados do seletor de páginas do escopo (não reusam `empty`/`loading`/`error`, que falam de scripts). */
    pagesLoading: string;
    pagesEmpty: string;
    pagesError: string;
    empty: string;
    loading: string;
    error: string;
    retry: string;
    edit: string;
    create: string;
    back: string;
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    /** Seletor de imagem do editor de código (título e confirmar); o cancelar reusa `cancel`. */
    chooseImage: string;
    selectImage: string;
    working: string;
    quickEditValidationError: string;
    contentHelp: string;
    /** Sufixo do contador de bytes no rodapé do código do editor: `<bytes> <sufixo>` (limite de 2 MiB). */
    contentLimit: string;
    priorityHelp: string;
    scopeHelp: string;
    trigger: string;
    triggerHelp: string;
    triggerNone: string;
    triggerSelectorEvent: string;
    triggerPageLoad: string;
    triggerScroll: string;
    triggerReferrer: string;
    triggerSelectorLabel: string;
    triggerSelectorPlaceholder: string;
    chooseSelector: string;
    searchSelectors: string;
    loadingSelectors: string;
    noSelectorsFound: string;
    triggerEventLabel: string;
    triggerEventClick: string;
    triggerEventSubmit: string;
    triggerDelayLabel: string;
    triggerPercentageLabel: string;
    triggerReferrerLabel: string;
    triggerReferrerPlaceholder: string;
    maxDisplaysLabel: string;
    maxDisplaysHelp: string;
    displayResetDaysLabel: string;
    triggerValidationError: string;
    /** Switch, confirmação, avisos e cabeçalho do editor (fase 2). */
    publishing: PublishingCopy;
    /** Nome de uma página do escopo que não existe mais (excluída ou na lixeira). */
    pageUnavailable: string;
  };
  users: {
    title: string;
    description: string;
    inviteTitle: string;
    inviteDescription: string;
    /** CTA ListHeader (Figma: + New User). */
    newUser: string;
    name: string;
    email: string;
    role: string;
    roleAdmin: string;
    roleEditor: string;
    master: string;
    search: string;
    searchBy: string;
    createInvite: string;
    inviteCreated: string;
    copyLink: string;
    copied: string;
    edit: string;
    editUser: string;
    saveUser: string;
    userSaved: string;
    changeRole: string;
    resetPassword: string;
    resetLinkCreated: string;
    remove: string;
    empty: string;
    loading: string;
    error: string;
    retry: string;
    working: string;
    cancel: string;
    confirmRoleTitle: string;
    confirmRoleDescription: string;
    confirmResetTitle: string;
    confirmResetDescription: string;
    confirmRemoveTitle: string;
    confirmRemoveDescription: string;
    confirm: string;
    linkExpires: string;
    totalCount: string;
    previous: string;
    next: string;
    /** Nome acessível do botão de fechar (X) dos diálogos de convite e edição. */
    close: string;
    linkHelp: string;
    done: string;
    you: string;
    since: string;
    masterHelp: string;
    roleAdminHelp: string;
    roleEditorHelp: string;
    removed: string;
    roleChanged: string;
  };
  logs: {
    title: string;
    description: string;
    user: string;
    object: string;
    allUsers: string;
    allObjects: string;
    objectLabels: Record<string, string>;
    actionLabels: Record<string, string>;
    roles: Record<string, string>;
    from: string;
    to: string;
    clear: string;
    previous: string;
    next: string;
    pageSummary: string;
    totalCount: string;
    loading: string;
    empty: string;
    error: string;
    retry: string;
    removedUser: string;
    source: string;
    sources: { all: string; panel: string; mcp: string };
    period: string;
    periods: {
      all: string;
      day: string;
      week: string;
      month: string;
      custom: string;
    };
    today: string;
    yesterday: string;
  };
  folders: {
    create: string;
    createRoot: string;
    name: string;
    color: string;
    rename: string;
    moveToRoot: string;
    delete: string;
    reassignTo: string;
    reassignHint: string;
    baseProtected: string;
    /** Nome acessível do botão de fechar (X) do diálogo de pasta. */
    close: string;
  };
  stubs: {
    pages: { title: string; description: string };
    media: { title: string; description: string };
    customCode: { title: string; description: string };
    users: { title: string; description: string };
    logs: { title: string; description: string };
    settings: { title: string; description: string };
  };
  forbidden: {
    eyebrow: string;
    title: string;
    description: string;
    backToPanel: string;
  };
  /**
   * Versões, comparação, restaurar e desfazer, compartilhados pelos editores de Pages e
   * Scripts. Placeholders: `{date}` (data e hora), `{author}`, `{code}` (código curto da
   * versão), `{total}`, `{limit}`, `{pinned}`, `{added}`, `{removed}`, `{count}`.
   */
  revisions: {
    /** Cabeçalho do bloco Versões e nome acessível da seção. */
    title: string;
    /** Linha Rascunho e o selo `draft*` que a acompanha (ver `draftRowState`). */
    draft: string;
    draftUnsaved: string;
    draftUnpublished: string;
    draftSameAsLive: string;
    /** Rascunho salvo igual à versão publicada guardada, com o item fora do ar. */
    draftSameAsPublished: string;
    /** Selo da versão no ar. */
    live: string;
    /** Selo da versão publicada quando o item está fora do ar. */
    publishedOffline: string;
    loading: string;
    error: string;
    retry: string;
    /** "{total} de {limit} · {pinned}/3 fixadas" e o rodapé de política de retenção. */
    versionsCounter: string;
    versionsPolicy: string;
    /**
     * Nome acessível da linha de versão. O `aria-label` substitui o texto visível da linha, então
     * o marcador do Badge precisa estar no nome: "no ar" (`Live`) ou "publicada" (`Published`,
     * item fora do ar). Os três textos usam os mesmos placeholders `{date}` e `{author}`.
     */
    versionRowLabel: string;
    versionRowLabelLive: string;
    versionRowLabelPublished: string;
    /** Alfinete: nome acessível e tooltip, e a mensagem do quarto pin. */
    pinVersion: string;
    unpinVersion: string;
    pinLimit: string;
    conflict: string;
    /** Barra de comparação: direção, contagem, legenda e expansão das linhas iguais. */
    compareTitle: string;
    compareDraftBadge: string;
    compareStats: string;
    legendRemoved: string;
    legendAdded: string;
    expandAll: string;
    foldedLines: string;
    /** Campos fora do código que o restaurar troca, e o estado "só o código muda". */
    otherFieldsTitle: string;
    otherFieldsNone: string;
    /** Rótulos dos campos comparados (valores de enum vêm de `pages` e `customCode`). */
    fields: {
      name: string;
      slug: string;
      folder: string;
      seoTitle: string;
      seoDescription: string;
      seoKeyword: string;
      location: string;
      priority: string;
      scope: string;
      scopedPages: string;
      trigger: string;
      triggerConfig: string;
      maxDisplays: string;
      displayResetDays: string;
    };
    /** Valor de campo vazio na comparação e na confirmação. */
    fieldEmpty: string;
    /** Conteúdo idêntico (substitui o código na comparação sem diferença). */
    noDifference: string;
    /** Ações da barra e os dois motivos de "Restaurar" indisponível. */
    restoreAction: string;
    backToEditing: string;
    restoreBlockedDirty: string;
    restoreBlockedIdentical: string;
    /** Nota no topo do Details e rodapé do painel durante a comparação. */
    formPausedNote: string;
    readOnlyFooter: string;
    /** Nome acessível da área de código somente leitura da comparação (distinto de `title`). */
    versionCode: string;
    /** Confirmação de restaurar: título, frase, linha de código, aviso, botões. */
    restore: string;
    confirmRestoreTitle: string;
    confirmRestoreDescription: string;
    restoreConfirmCode: string;
    restoreConfirmUnpublishedWarning: string;
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    working: string;
    /** Avisos após restaurar e desfazer (ação "Desfazer" no aviso). */
    restored: string;
    undo: string;
    undoing: string;
    undone: string;
  };
};

const dictionaries: Record<string, PanelDictionary> = {
  en: {
    login: {
      title: "Sign in to the panel",
      description: "Use your account for this installation.",
      email: "Email",
      password: "Password",
      submit: "Sign in",
      submitting: "Signing in…",
      invalidCredentials: "Unable to sign in with these credentials.",
      invalidForm:
        "Enter a valid email and a password with at least 8 characters.",
      tooManyAttempts: "Too many authentication attempts. Try again later.",
      unavailable: "The authentication service is unavailable. Try again.",
      forgot: "Forgot your password? Ask an administrator for a new link.",
    },
    mcpConsent: {
      title: "Allow {client} to work on this site?",
      description: "Access follows your role: {role}.",
      client: "Client",
      unverifiedBadge: "Unverified",
      unverifiedWarning:
        "This unknown client may be impersonating another tool. Check the client ID and redirect URL before allowing access.",
      redirectUri: "Redirect URL",
      resource: "Resource",
      scopesTitle: "Will be able to",
      scopes: {
        "cms:read": "Read CMS content",
        "cms:pages:write": "Create and edit pages",
        "cms:pages:publish": "Publish pages and put them live",
        "cms:pages:unpublish": "Take pages offline",
        "cms:media:write": "Edit media metadata and folders",
        "cms:scripts:write": "Create and edit scripts",
        "cms:scripts:publish": "Publish scripts and put them live",
        "cms:scripts:unpublish": "Take scripts offline",
        "cms:split-tests:write": "Create and edit split tests",
        "cms:settings:write": "Edit non-sensitive site settings",
        "cms:logs:read": "Read the audit log",
      },
      unknownScope: "Unknown permission",
      allow: "Allow",
      deny: "Deny",
      working: "Processing…",
      error: "We could not complete this consent request.",
      invalidRequest: "This consent request is invalid or has expired.",
      invalidRole: "Your current role cannot approve this request.",
      deniedTitle: "Your role does not allow",
      neverTitle: "Will never be able to",
      neverDelete: "Delete pages, scripts, tests, folders or media forever",
      technicalDetails: "Connection details",
      revokeHint: "You can revoke this at any time in MCP connections.",
    },
    mcpConnections: {
      title: "MCP connections",
      description: "AI agents that can work on this site.",
      endpoint: "Address for the agent",
      created: "Connected on",
      lastTokenIssued: "Last access issued",
      active: "Active",
      inactive: "Inactive",
      revoke: "Revoke",
      revoking: "Revoking…",
      empty: "No agent connected",
      loading: "Loading connections…",
      error: "Unable to load MCP connections.",
      retry: "Try again",
      noTokenIssued: "No access issued yet",
      cancel: "Cancel",
      close: "Close",
      copy: "Copy",
      copied: "Copied",
      howTitle: "How to connect",
      how: [
        {
          client: "Claude",
          steps: [
            "Open the Claude settings and go to Connectors.",
            "Add a custom connector with the address above.",
            "Sign in to Kastir and authorize the access.",
          ],
        },
        {
          client: "Codex",
          steps: [
            "Open the MCP server settings in Codex.",
            "Add an HTTP server with the address above.",
            "On the first connection, sign in to Kastir and authorize.",
          ],
        },
        {
          client: "Other client",
          steps: [
            "Look for the remote MCP server option.",
            "Use the address above. Authorization uses OAuth.",
            "Sign in to Kastir and authorize the access.",
          ],
        },
      ],
      connected: "Connected",
      by: "by {name}",
      permissionsCount: "{count} permissions",
      emptyDetail: "Follow the steps above to connect the first one.",
      revokeTitle: "Revoke {client}?",
      revokeDescription:
        "Its tokens are removed right away and the agent loses access.",
    },
    menu: {
      home: "View site",
      panel: "Home",
      pages: "Pages",
      media: "Media",
      scripts: "Scripts",
      splitTests: "Split tests",
      users: "Users",
      connections: "MCP connections",
      logs: "Activity log",
      settings: "Settings",
    },
    bulk: {
      selected: "selected",
      selectItem: "Select item",
      selectAll: "Select all visible",
      selectionLimit: "Select up to {count} items",
      clear: "Clear",
      moveFolder: "Move to folder",
      moveToTrash: "Move to trash",
      convertWebp: "Convert WebP",
      delete: "Delete",
      save: "Save",
      cancel: "Cancel",
      working: "Working…",
      success: "{count} item(s) completed.",
      partial: "{ok} completed; {failed} failed.",
      failed: "No item was completed.",
      noPermission:
        "Your role can view this list but cannot change these items.",
    },
    backup: {
      exportDescription: "We keep the 5 most recent ones on this server.",
      createSnapshot: "Back up now",
      exportWorking: "Backing up…",
      exportCredentialsWarning:
        "The file contains the users and their encrypted passwords. Keep it as a secret.",
      importTitle: "Bring from another installation",
      importDescription:
        "Replaces all the content and the users of this site. Everyone has to sign in again.",
      importChooseFile: "Backup file (.kastir or .zip)",
      importStage: "Check file",
      importConfirm: "Import and Replace",
      importWorking: "Importing…",
      historyTitle: "History",
      historyEmpty: "No backup yet.",
      download: "Download",
      restore: "Restore",
      restoreWorking: "Restoring…",
      delete: "Delete backup",
      confirmationLabel: "Type RESTAURAR to confirm",
      targetOrigin: "Destination URL",
      replacements: "URL replacements",
      jobStatus: "Job status",
      refresh: "Refresh",
      error: "Backup operation failed.",
      successExport: "Export ready.",
      successRestore: "Restore complete.",
      successImport: "Import complete.",
      recoveryBadge: "Recovery",
      recoveryHint:
        "Created before a failed restore/import. Download or restore to recover the previous state.",
      downloadExport: "Download export",
      restoreConfirmPlaceholder: "RESTAURAR",
      sessionExpired: "Your session expired. Sign in again to continue.",
      sessionEndedTitle: "Your session ended",
      sessionEndedRestoreDescription:
        "The restore replaced this installation's users, which signs everyone out on purpose — including you. This almost always means the restore finished successfully. Sign in again and check the history to confirm.",
      sessionEndedImportDescription:
        "The import replaced this installation's users, which signs everyone out on purpose — including you. This almost always means the import finished successfully. Sign in again and check the history to confirm.",
      goToLogin: "Go to login",
      autoDescription: "Uses the same 5 places as the manual backups.",
      autoEnabled: "Back up on its own",
      autoIntervalDays: "Every (days)",
      autoTime: "Time of day",
      autoTimezone: "Uses site timezone: {timezone}",
      autoSave: "Save schedule",
      autoSaving: "Saving…",
      autoSaved: "Schedule saved.",
      // Retry acessível: reenviar o form já re-registra na hora (Service.updateAutoSchedule
      // chama registerBackupAutoSnapshotScheduler sempre) — restart é só o fallback, não o único caminho.
      autoSavedSchedulerDeferred:
        'Schedule saved, but the background scheduler could not be updated right now (queue unavailable). Click "Save schedule" again once the issue clears — it reapplies immediately, no server restart needed.',
      autoInvalidInterval: "Interval must be between 1 and 3650 days.",
      cancel: "Cancel",
      close: "Close",
      restoreTitle: "Restore this backup?",
      restoreDescription:
        "Everything that exists now is replaced, including the users, and everyone is signed out.",
      deleteTitle: "Delete this backup?",
      deleteDescription:
        "The file is removed from this server and cannot be recovered.",
      deleting: "Deleting…",
    },
    common: {
      details: "Details",
      required: "required",
      mediaPicker: {
        folder: "Folder",
        allMedia: "All media",
        search: "Search media",
        empty: "No media found.",
        loading: "Loading…",
        current: "Current",
        replacement: "New",
        chooseBelow: "Choose below",
        swapHint: "Click to swap (Alt+Enter)",
        swapped: "Image swapped.",
        undo: "Undo",
      },
      list: listCopyEn,
    },
    shell: {
      brand: "Kastir",
      panel: "Panel",
      openMenu: "Open panel menu",
      theme: "Theme",
      switchToLight: "Switch to light theme",
      switchToDark: "Switch to dark theme",
      notifications: "Notifications",
      profile: "Profile",
      accessSite: "Access Site",
      setup: "Setup",
      more: "More",
      closeMore: "Close more menu",
      system: "System",
      search: "Search",
      searchPlaceholder: "Go to a screen or page",
      searchEmpty: "Nothing found.",
      customizeMenu: "Customize menu",
      customizeMenuDescription:
        "Choose which menu items appear in the panel. Hidden items stay reachable by URL.",
    },
    notifications: {
      title: "Notifications",
      description:
        "System notices for the workspaces and content you can access.",
      buttonLabel: "Open notifications",
      unreadCount: "{count} unread notifications",
      unread: "Unread",
      read: "Read",
      markAsRead: "Mark as read",
      relatedLink: "Open related item",
      loading: "Loading notifications…",
      empty: "You have no notifications.",
      error: "Unable to load notifications.",
      retry: "Try again",
      close: "Close notifications",
    },
    profile: {
      title: "Profile",
      description: "Update the name shown in your panel.",
      name: "Name",
      role: "Role",
      roles: {
        MASTER: "Master",
        ADMIN: "Administrator",
        EDITOR: "Editor",
      },
      save: "Save name",
      saving: "Saving…",
      saved: "Name updated.",
      invalidName: "Enter a name between 1 and 120 characters.",
      updateFailed: "Unable to update your name.",
      close: "Close",
      logout: "Sign out",
    },
    footer: {
      version: "Version",
      releases: "View releases",
    },
    home: {
      greeting: "Hi, {name}! What are we creating today?",
      greetingMorning: "Good morning, {name}.",
      greetingAfternoon: "Good afternoon, {name}.",
      greetingEvening: "Good evening, {name}.",
      newPage: "New page",
      pendingTitle: "Waiting for you to publish",
      pendingEmpty: "Everything is published",
      pendingEmptyDetail: "The site matches what you last edited.",
      pendingMore: "And {count} more",
      kindPage: "Page",
      kindScript: "Script",
      review: "Review",
      recentTitle: "Latest changes",
      recentEmpty: "No changes recorded yet.",
      viewAll: "View all",
      siteTitle: "Site",
      livePages: "Live pages",
      activeScripts: "Active scripts",
      activeTests: "Active tests",
      mediaFiles: "Media",
      mediaDetail: "{count} files, {size} MB",
      people: "People",
      lastBackup: "Last backup",
      noBackup: "None yet",
      agents: "Connected agents",
      unavailable: "Could not load",
    },
    tour: {
      title: "A quick tour of Kastir",
      description:
        "You can skip this tour at any time and keep using the panel.",
      progress: "Step {current} of {total}",
      previous: "Previous",
      next: "Next",
      finish: "Finish",
      skip: "Skip tour",
      close: "Close tour",
      pagesTitle: "Pages",
      pagesDescription:
        "Create, organize, preview, publish, and restore static pages here.",
      mediaTitle: "Media",
      mediaDescription:
        "Upload and organize the files used by your published pages.",
      customCodeTitle: "Scripts",
      customCodeDescription:
        "Manage snippets that are injected into published pages.",
      usersTitle: "Users",
      usersDescription: "Invite teammates and manage their panel roles.",
      logsTitle: "Logs",
      logsDescription: "Review the audit trail of changes made in the panel.",
    },
    pages: {
      title: "Pages",
      description:
        "Create static pages and publish them directly from the panel.",
      newPage: "New page",
      searchBy: "Search by",
      allPages: "All pages",
      allFolders: "All folders",
      folderDescription: "Organize pages into nested folders.",

      trashDescription: "Restore or permanently remove deleted pages.",
      titleLabel: "Title",
      nameLabel: "Name",
      pageColumn: "Page",
      author: "Author",
      deletedBy: "Deleted by",
      folderLabel: "Folder",
      createdAtLabel: "Created At",
      publishedAtLabel: "Published At",
      delete: "Delete",

      status: "Status",
      activeSnippets: "Active scripts",
      published: "Published",
      draft: "Draft",
      created: "Created",
      deleted: "Deleted",
      actions: "Actions",
      edit: "Edit",
      viewer: {
        modeLabel: "Editor view",
        code: "Code",
        page: "Page",
        deviceLabel: "Screen size",
        computer: "Computer",
        tablet: "Tablet",
        phone: "Phone",
        view: "View",
        edit: "Edit",
        openLive: "Open live page",
        openDraft: "Open in a new tab",
        loading: "Loading page…",
        error: "Unable to show the page.",
        tooMany: "Too many previews in a row. Try again in a minute.",
        retry: "Try again",
        externalAssets:
          "Fonts, styles and scripts from other sites do not load in the preview. They work on the live page.",
      },
      publicUrl: "Public URL",
      copyUrl: "Copy URL",
      back: "Back to pages",
      create: "Create page",
      folders: "Folders",
      trash: "Trash",
      deletedPages: "Deleted Pages",
      active: "Active pages",

      empty: "No pages in this folder yet.",
      loading: "Loading pages…",
      error: "Unable to load pages.",
      save: "Save page",
      invalidForm: "Complete the title and folder fields.",
      duplicate: "Duplicate",
      moveToTrash: "Move to trash",
      quickEdit: "Quick edit",
      moveToFolder: "Move to folder",
      confirmBulkTrashTitle: "Move selected pages to trash?",
      confirmBulkTrashDescription:
        "{count} page(s) will leave the active list and can be restored later.",
      confirmBulkPermanentTitle: "Delete selected pages permanently?",
      confirmBulkPermanentDescription:
        "This permanently removes the selected pages and releases their slugs.",
      restore: "Restore",
      permanentlyDelete: "Delete permanently",
      confirmPermanentTitle: "Delete page permanently?",
      confirmPermanentDescription:
        "This removes the page and releases its slug immediately.",
      slugConflict: "This slug is already in use.",
      contentTooLarge: "Content must be at most 2 MiB.",
      retry: "Retry",
      working: "Working…",
      cancel: "Cancel",
      close: "Close",
      chooseImage: "Choose image",
      selectImage: "Select",
      confirmTrashTitle: "Move page to trash?",
      confirmTrashDescription:
        "The published file will be removed and the page can be restored later.",
      confirmFolderDeleteTitle: "Delete folder?",
      confirmFolderDeleteDescription:
        "Pages and nested folders will be moved to Base.",
      editorDescription:
        "Edit the source that will be written to the public static file.",
      content: "HTML, CSS and JavaScript",
      contentPlaceholder: "Paste or type HTML, CSS and JavaScript here…",
      contentBytes: "{count} bytes of 2 MiB",
      // Canonical HTML lives in Pages/newPageTemplate — panel only reuses it.
      newPageTemplate: NEW_PAGE_TEMPLATE_EN,
      selectFolder: "Select a folder",
      seo: "SEO metadata",
      seoTitle: "SEO title",
      seoDescription: "SEO description",
      seoKeyword: "SEO keyword",
      publishing: {
        ...PUBLISHING_SHARED_EN,
        switchNeverPublished: "Offline · never published",
        unpublishDescription:
          "The URL will return 404. The draft and versions are kept.",
        menuNeverPublished: "Not published yet",
        reasonInvalidForm:
          "Complete the name and folder, and keep the content under 2 MiB.",
        menuPreview: "Preview",
        menuPreviewHint:
          "Opens the draft in a new tab without publishing. Saves first if there are unsaved edits.",
      },
    },
    media: {
      title: "Media",
      description: "Drag files here or use the button.",
      allMedia: "All media",
      allFolders: "All folders",
      folders: "Folders",
      folderDescription:
        "Folders organize the library without changing public URLs.",
      upload: "Upload Media",
      uploading: "Uploading…",
      chooseFiles: "Choose files",
      searchPlaceholder: "Search by",
      empty: "No media files match this view.",
      loading: "Loading media…",
      error: "Unable to load media.",
      retry: "Retry",
      selected: "selected",
      deleteSelected: "Delete selected",
      delete: "Delete",
      replace: "Replace File",
      convertToWebp: "Convert WebP",
      convertAllToWebp: "Convert All to WebP",
      converting: "Converting…",
      copyLink: "Copy link",
      largeRaster:
        "This raster image is larger than 1 MiB and will be optimized in the background.",
      details: "Details",
      name: "Name",
      alt: "Alt Text",
      descriptionLabel: "Description",
      save: "Save",
      saving: "Saving…",
      saved: "Details saved.",
      type: "Type",
      size: "Size",
      status: "Status",
      ready: "Ready",
      processing: "Processing",
      failed: "Failed",
      date: "Date",
      viewGrid: "Grid view",
      viewList: "List view",
      confirmDeleteTitle: "Delete media?",
      confirmDeleteDescription:
        "This file may be referenced in published pages. Deleting it can break those links. This cannot be undone.",
      confirmBulkDeletePhrase: "DELETE ALL",
      confirmBulkDeletePhraseLabel: "Type DELETE ALL to confirm",
      confirmFolderDeleteTitle: "Delete folder?",
      confirmFolderDeleteDescription:
        "Files in this folder and its subfolders will be moved to Base. The folders will be removed.",
      cancel: "Cancel",
      close: "Close",
      working: "Working…",
      uploadHint:
        "Images are converted to WebP in the background. SVG files are sanitized before publication.",
      moveToFolder: "Move to folder",
    },
    settings: {
      title: "Settings",
      siteTitle: "Site name",
      tagline: "Tagline",
      taglineHelp: "Goes with the name in the home page title.",
      seoDescription: "Default description",
      seoDescriptionHelp: "Used on pages without their own description.",
      favicon: "Site Icon",
      faviconHelp:
        "Recommended: a 512×512 px WebP image. This recommendation is informational.",
      faviconNone: "No site icon",
      selectMedia: "Select media",
      clearMedia: "Clear selection",
      url: "Site address",
      urlHelp: "Changing it affects every full link. We ask you to confirm.",
      localization: "Only in the panel",
      siteLanguage: "Site Language",
      siteLanguageHelp:
        "Tells browsers and search engines. It does not translate the content.",
      timezone: "Time zone",
      dateFormat: "Date format",
      timeFormat: "Time format",
      weekStartsOn: "Week starts on",
      homePage: "Home page",
      homePageNone: "None",
      homePageHelp: "Shown at the main address of the site.",
      notFoundPage: "404 error page",
      notFoundNone: "Default server 404",
      notFoundHelp: "Shown when the address does not exist.",
      redirect404: "Send missing addresses to the home page",
      indexable: "Show up on Google and other search engines",
      allowAiCrawlers: "Allow AI crawlers",
      sitemapEnabled: "Publish the sitemap",
      cache: "Cloudflare cache",
      cacheHelp:
        "Optional. Clears the cache on every publication. If it fails, the publication still stands.",
      cloudflareToken: "API Token",
      tokenConfigured: "A token is configured and will not be shown.",
      tokenPlaceholder: "Enter a new token to replace it",
      removeToken: "Remove the configured token",
      cloudflareZoneId: "Zone ID",
      webpConversion: "Convert new images to WebP",
      webpHelp: "Existing files do not change.",
      revisionRetentionLimit: "Versions kept per item",
      revisionRetentionHelp:
        "From 5 to 30, for pages and scripts. Pinned versions, up to 3 per item, do not count. The new limit applies at the next automatic cleanup.",
      verifyPublished: "Check it live",
      save: "Save",
      saving: "Saving…",
      saved: "Settings saved.",
      error: "Unable to save site settings.",
      confirmUrlTitle: "Save a different public URL?",
      confirmUrlDescription:
        "This changes the origin used by absolute links and cache purges. Confirm that this URL is intentional.",
      confirm: "Confirm URL",
      cancel: "Cancel",
      close: "Close",
      queueFailed:
        "Settings were saved, but the background rebuild could not be queued.",
      invalidTitle: "Enter a site title.",
      formats: {
        en: "English",
        ptBR: "Portuguese (Brazil)",
        dateDMY: "DD/MM/YYYY",
        dateMDY: "MM/DD/YYYY",
        dateISO: "YYYY-MM-DD",
        time24: "24-hour",
        time12: "12-hour (AM/PM)",
        sunday: "Sunday",
        monday: "Monday",
        tuesday: "Tuesday",
        wednesday: "Wednesday",
        thursday: "Thursday",
        friday: "Friday",
        saturday: "Saturday",
      },
      sections: {
        site: "Site",
        search: "Search and AI",
        language: "Language and time",
        publishing: "Publishing",
        backup: "Backup",
      },
      sectionsLabel: "Sections",
      redirect404Help: "Used in place of the error page.",
      indexableHelp: "When off, the whole site asks not to be indexed.",
      sitemapHelp: "Helps search engines find new pages.",
      allowAiCrawlersHelp:
        "Covers training crawlers such as GPTBot and ClaudeBot. It does not affect MCP connections.",
      noResults: "No page found.",
      unsavedOne: "1 unsaved change",
      unsavedMany: "{count} unsaved changes",
      unsavedLeave: "Save or discard before leaving.",
      discard: "Discard",
    },
    splitTests: {
      title: "Split tests",
      description:
        "Route ad traffic across destination URLs with balanced split campaigns.",
      newCampaign: "New test",
      name: "Name",
      testsColumn: "Tests",
      pageColumn: "Page",
      urlColumn: "URL",
      slug: "Slug",
      status: "Status",
      published: "Published",
      draft: "Draft",
      publish: "Publish campaign",
      unpublish: "Unpublish campaign",
      active: "Active",
      paused: "Paused",
      activateCampaign: "Activate campaign",
      pauseCampaign: "Pause campaign",
      destinations: "Destinations",
      destinationsCount: "{count} Urls",
      destinationUrl: "URL",
      destinationLabel: "Name",
      defaultDestinationName: "Destination 1",
      destinationRequired: "Name and URL are required for each destination.",
      newDestination: "New Destination",
      addDestination: "Insert destinations",
      removeDestination: "Remove",
      pauseDestination: "Pause",
      activateDestination: "Activate",
      editDestination: "Edit",
      saveDestination: "Save destination",
      cannotPauseLastActive: "Keep at least one active destination.",
      moveUp: "Move up",
      moveDown: "Move down",
      theoretical: "Theoretical %",
      real: "Real %",
      hits: "Hits",
      totalHits: "Total hits",
      publicUrl: "Public URL",
      copyUrl: "Copy URL",
      copied: "Copied",
      save: "Save campaign",
      saved: "Campaign saved.",
      create: "Create campaign",
      edit: "Edit",
      quickEdit: "Quick edit",
      quickEditValidationError: "Complete the campaign name and slug.",
      delete: "Delete",
      actions: "Actions",
      author: "Author",
      created: "Created",
      createdAtLabel: "Created At",
      updatedAtLabel: "Updated At",
      search: "Search campaigns",
      searchBy: "Search by",
      empty: "No campaigns match this view.",
      loading: "Loading campaigns…",
      error: "Unable to load campaigns.",
      retry: "Retry",
      back: "Back to Split tests",
      working: "Working…",
      confirmDeleteTitle: "Delete this campaign?",
      confirmDeleteDescription:
        "The public /s/ URL and all destinations will be removed.",
      confirmDeleteDestinationTitle: "Remove this destination?",
      confirmDeleteDestinationDescription:
        "Hit history for this destination will be deleted.",
      moveToTrash: "Move to trash",
      confirmBulkTrashTitle: "Move selected campaigns to trash?",
      confirmBulkTrashDescription:
        "{count} campaign(s) will leave the active list and can be restored later.",
      confirmBulkPermanentTitle: "Permanently delete selected campaigns?",
      confirmBulkPermanentDescription:
        "This cannot be undone. The selected campaigns and their destinations will be removed forever.",
      confirmTrashTitle: "Move campaign to trash?",
      confirmTrashDescription:
        "The public /s/ URL stops working. You can restore it later from Deleted Split tests.",
      deletedCampaigns: "Deleted Split tests",
      restore: "Restore",
      permanentlyDelete: "Delete permanently",
      confirmPermanentTitle: "Permanently delete this campaign?",
      confirmPermanentDescription:
        "This cannot be undone. The campaign and its destinations will be removed forever.",
      deleted: "Deleted",
      deletedBy: "Deleted by",
      confirm: "Confirm",
      cancel: "Cancel",
      close: "Close",
      atLeastOneDestination: "Add at least one destination URL.",
      activationPrompt: {
        ...ACTIVATION_PROMPT_EN,
        title: "Activate campaign now?",
        description:
          "This campaign is a draft. Activating it makes /s/{slug} respond with a 307 redirect; continue as a draft if you still need to edit it.",
      },
    },
    customCode: {
      title: "Custom scripts",
      description:
        "Manage small HTML, CSS and JavaScript snippets injected into published pages.",
      newSnippet: "New script",
      // Canonical HTML lives in CustomCode/newScriptTemplate — panel only reuses it.
      newScriptTemplate: NEW_SCRIPT_TEMPLATE_EN,
      popupTemplate: NEW_POPUP_TEMPLATE_EN,
      name: "Name",
      scriptColumn: "Script",
      location: "Injection",
      header: "Header",
      bodyStart: "Body start",
      bodyEnd: "Body end",
      content: "Code",
      priority: "Priority",
      scope: "Scope",
      status: "Status",
      allPages: "All published pages",
      specificPages: "Selected pages",
      pages: "Pages",
      selectPages: "Select pages",
      searchPages: "Search pages",
      save: "Save script",
      published: "Published",
      draft: "Draft",
      duplicate: "Duplicate",
      delete: "Delete",
      confirmDeleteTitle: "Delete this script?",
      confirmDeleteDescription:
        "The script will be removed and affected published pages will be rebuilt.",
      moveToTrash: "Move to trash",
      quickEdit: "Quick edit",
      confirmBulkTrashTitle: "Move selected scripts to trash?",
      confirmBulkTrashDescription:
        "{count} script(s) will leave the active list and can be restored later.",
      confirmBulkPermanentTitle: "Delete selected scripts permanently?",
      confirmBulkPermanentDescription:
        "This permanently removes the selected scripts from the trash.",
      confirmTrashTitle: "Move script to trash?",
      confirmTrashDescription:
        "The script will leave published pages. You can restore it later from Deleted Scripts.",
      deletedScripts: "Deleted Scripts",
      restore: "Restore",
      permanentlyDelete: "Delete permanently",
      confirmPermanentTitle: "Permanently delete this script?",
      confirmPermanentDescription:
        "This cannot be undone. The script will be removed forever.",
      deleted: "Deleted",
      deletedBy: "Deleted by",
      actions: "Actions",
      author: "Author",
      created: "Created",
      updated: "Last updated",
      searchSnippets: "Search scripts",
      searchBy: "Search by",
      loadMorePages: "Load more pages",
      pagesLoading: "Loading pages…",
      pagesEmpty: "No pages match this search.",
      pagesError: "Unable to load pages.",
      empty: "No scripts match this view.",
      loading: "Loading scripts…",
      error: "Unable to load scripts.",
      retry: "Retry",
      edit: "Edit",
      create: "Create script",
      back: "Back to scripts",
      cancel: "Cancel",
      close: "Close",
      chooseImage: "Choose image",
      selectImage: "Select",
      working: "Working…",
      quickEditValidationError:
        "Complete the script name and use a valid priority.",
      contentHelp:
        "HTML tags, CSS and JavaScript are stored exactly as entered. Maximum 2 MiB.",
      contentLimit: "/ 2 MiB",
      priorityHelp:
        "Lower numbers run first. Equal priorities use creation time.",
      scopeHelp:
        "Changing scope rebuilds the union of old and new published pages.",
      trigger: "Trigger",
      triggerHelp:
        "Optional: choose when the popup runtime should show this script.",
      triggerNone: "None (always visible, current behavior)",
      triggerSelectorEvent: "On selector interaction",
      triggerPageLoad: "On page load",
      triggerScroll: "On scroll",
      triggerReferrer: "Coming from a specific URL",
      triggerSelectorLabel: "CSS selector",
      triggerSelectorPlaceholder: "#my-button",
      chooseSelector: "Choose selector",
      searchSelectors: "Search selectors",
      loadingSelectors: "Loading selectors…",
      noSelectorsFound: "No selectors found in the scope pages.",
      triggerEventLabel: "Event",
      triggerEventClick: "Click",
      triggerEventSubmit: "Form submit",
      triggerDelayLabel: "Delay (seconds)",
      triggerPercentageLabel: "Scroll (%)",
      triggerReferrerLabel: "Referrer URL contains",
      triggerReferrerPlaceholder: "instagram.com",
      maxDisplaysLabel: "Show X times",
      maxDisplaysHelp:
        "Counted per browser (localStorage), leave empty for no limit.",
      displayResetDaysLabel: "Reset every X days",
      triggerValidationError:
        "Fill in the required trigger field (selector, or a scroll percentage between 1 and 100).",
      publishing: {
        ...PUBLISHING_SHARED_EN,
        switchNeverPublished: "Offline · never published",
        unpublishDescription:
          "The script stops being injected into the site. The draft and versions are kept.",
        menuNeverPublished: "Not published yet",
        reasonInvalidForm: "Complete the name to continue.",
      },
      pageUnavailable: "Page unavailable (deleted or in the trash)",
    },
    users: {
      title: "Team",
      description: "Who can enter the panel, and what each person does.",
      inviteTitle: "Invite to the team",
      inviteDescription: "Kastir creates a link and you send it to the person.",
      newUser: "Invite",
      name: "Name",
      email: "Email",
      role: "Role",
      roleAdmin: "Administrator",
      roleEditor: "Editor",
      master: "Master",
      search: "Search the team",
      searchBy: "Name or email",
      createInvite: "Create link",
      inviteCreated: "Invite created",
      copyLink: "Copy link",
      copied: "Copied",
      edit: "Edit person",
      editUser: "Edit person",
      saveUser: "Save changes",
      userSaved: "User updated.",
      changeRole: "Change role",
      resetPassword: "Create new password link",
      resetLinkCreated: "New password for {name}",
      remove: "Remove from the team",
      empty: "Nobody matches this search.",
      loading: "Loading users…",
      error: "Unable to load users.",
      retry: "Try again",
      working: "Working…",
      cancel: "Cancel",
      confirmRoleTitle: "Change this role?",
      confirmRoleDescription:
        "Active sessions are revoked so the new role applies immediately.",
      confirmResetTitle: "Create a reset link?",
      confirmResetDescription:
        "The link expires in 24 hours and can be used once.",
      confirmRemoveTitle: "Remove {name}?",
      confirmRemoveDescription:
        "Their pages move to you and access ends right away.",
      confirm: "Confirm",
      linkExpires: "Expires {date}",
      totalCount: "{count} in the team",
      previous: "Previous",
      next: "Next",
      close: "Close",
      linkHelp:
        "Send this link to the person. It is shown only now and works once.",
      done: "Done",
      you: "You",
      since: "Since {date}",
      masterHelp:
        "Owns the installation. Changes only through the server variables.",
      roleAdminHelp:
        "Does everything, except changing the Master and other administrators.",
      roleEditorHelp:
        "Handles pages, media, scripts and tests. Does not see the team, the log or the settings.",
      removed: "Person removed from the team.",
      roleChanged: "Role changed.",
    },
    logs: {
      title: "Activity log",
      description: "Who changed what, and when.",
      user: "User",
      object: "Object",
      allUsers: "Anyone",
      allObjects: "Any item",
      objectLabels: {
        PAGE: "Page",
        FOLDER: "Folder",
        MEDIA: "Media",
        SCRIPT: "Script",
        USER: "User",
        SETTINGS: "Settings",
        SPLIT_TEST: "Split Test",
      },
      actionLabels: {
        PAGE_CREATED: "Created page",
        PAGE_UPDATED: "Updated page",
        PAGE_PUBLISHED: "Published page",
        PAGE_UNPUBLISHED: "Unpublished page",
        PAGE_TRASHED: "Moved page to trash",
        PAGE_RESTORED: "Restored page",
        PAGE_REVISION_RESTORED: "Restored page revision",
        PAGE_REVISION_PINNED: "Pinned page revision",
        PAGE_REVISION_UNPINNED: "Unpinned page revision",
        PAGE_REVISION_PURGED: "Purged page revisions",
        PAGE_PERMANENTLY_DELETED: "Deleted page permanently",
        PAGE_DUPLICATED: "Duplicated page",
        FOLDER_CREATED: "Created folder",
        FOLDER_RENAMED: "Renamed folder",
        FOLDER_RECOLORED: "Changed folder color",
        FOLDER_MOVED: "Moved folder",
        FOLDER_DELETED: "Deleted folder",
        MEDIA_FOLDER_CREATED: "Created media folder",
        MEDIA_FOLDER_RENAMED: "Renamed media folder",
        MEDIA_FOLDER_RECOLORED: "Changed media folder color",
        MEDIA_FOLDER_MOVED: "Moved media folder",
        MEDIA_FOLDER_DELETED: "Deleted media folder",

        MEDIA_CREATED: "Uploaded media",
        MEDIA_UPDATED: "Updated media",
        MEDIA_REPLACED: "Replaced media",
        MEDIA_DELETED: "Deleted media",
        MEDIA_PROCESSING_FAILED: "Media processing failed",
        SCRIPT_CREATED: "Created script",
        SCRIPT_UPDATED: "Updated script",
        SCRIPT_PUBLISHED: "Published script",
        SCRIPT_UNPUBLISHED: "Unpublished script",
        SCRIPT_DUPLICATED: "Duplicated script",
        SCRIPT_TRASHED: "Moved script to trash",
        SCRIPT_RESTORED: "Restored script",
        SCRIPT_REVISION_RESTORED: "Restored script revision",
        SCRIPT_REVISION_PINNED: "Pinned script revision",
        SCRIPT_REVISION_UNPINNED: "Unpinned script revision",
        SCRIPT_REVISION_PURGED: "Purged script revisions",
        SCRIPT_PERMANENTLY_DELETED: "Deleted script permanently",
        SCRIPT_DELETED: "Deleted script",
        SNIPPET_AUTO_DISABLED: "Automatically disabled script",
        USER_INVITE_CREATED: "Created user invite",
        USER_INVITE_ACCEPTED: "Accepted user invite",
        USER_UPDATED: "Updated user profile",
        USER_ROLE_CHANGED: "Changed user role",
        USER_REMOVED: "Removed user",
        USER_PASSWORD_RESET_CREATED: "Created password reset link",
        USER_PASSWORD_RESET_COMPLETED: "Completed password reset",
        SETTINGS_UPDATED: "Updated site settings",
        HOME_POINTER_RESET: "Cleared home page",
        SPLIT_CAMPAIGN_CREATED: "Created split campaign",
        SPLIT_CAMPAIGN_UPDATED: "Updated split campaign",
        SPLIT_CAMPAIGN_TRASHED: "Moved split campaign to trash",
        SPLIT_CAMPAIGN_RESTORED: "Restored split campaign",
        SPLIT_CAMPAIGN_PERMANENTLY_DELETED:
          "Deleted split campaign permanently",
        SPLIT_CAMPAIGN_DELETED: "Deleted split campaign",
        SPLIT_DESTINATION_CREATED: "Added split destination",
        SPLIT_DESTINATION_UPDATED: "Updated split destination",
        SPLIT_DESTINATION_DELETED: "Removed split destination",
      },
      roles: {
        MASTER: "Master",
        ADMIN: "Administrator",
        EDITOR: "Editor",
      },
      from: "From",
      to: "To",
      clear: "Clear filters",
      previous: "Previous",
      next: "Next",
      pageSummary: "Page {page} of {pages}",
      totalCount: "{total} events",
      loading: "Loading logs…",
      empty: "Nothing in this filter",
      error: "Unable to load audit logs.",
      retry: "Try again",
      removedUser: "Removed user",
      source: "Origin",
      sources: { all: "All", panel: "Panel", mcp: "Agents" },
      period: "Period",
      periods: {
        all: "All time",
        day: "Last 24 hours",
        week: "Last 7 days",
        month: "Last 30 days",
        custom: "Choose dates",
      },
      today: "Today",
      yesterday: "Yesterday",
    },
    folders: {
      create: "Create folder",
      createRoot: "New root folder",
      name: "Folder name",
      color: "Folder color",
      rename: "Rename folder",
      moveToRoot: "Move to root",
      delete: "Delete folder",
      reassignTo: "Move contents to",
      reassignHint: "Choose where pages or files from this folder should go.",
      baseProtected: "Base cannot be deleted.",
      close: "Close",
    },
    stubs: {
      pages: {
        title: "Pages",
        description: "Page management will arrive in a future phase.",
      },
      media: {
        title: "Media",
        description: "The media library will arrive in a future phase.",
      },
      customCode: {
        title: "Scripts",
        description: "Custom code management will arrive in a future phase.",
      },
      users: {
        title: "Users",
        description: "User management will arrive in a future phase.",
      },
      logs: {
        title: "Logs",
        description: "Audit logs will arrive in a future phase.",
      },
      settings: {
        title: "Settings",
        description: "Site settings will arrive in a future phase.",
      },
    },
    forbidden: {
      eyebrow: "Access denied",
      title: "You do not have access to this area",
      description: "Your current role cannot open this panel destination.",
      backToPanel: "Back to panel",
    },
    revisions: {
      title: "Versions",
      draft: "Draft",
      draftUnsaved: "unsaved",
      draftUnpublished: "not published",
      draftSameAsLive: "same as live",
      draftSameAsPublished: "same as published",
      live: "Live",
      publishedOffline: "Published",
      loading: "Loading versions…",
      error: "Unable to load versions.",
      retry: "Retry",
      versionsCounter: "{total} of {limit} · {pinned}/3 pinned",
      versionsPolicy:
        "Every publication creates a version. We keep the {limit} most recent; the published one and pinned ones are never removed.",
      versionRowLabel: "Version from {date} by {author}",
      versionRowLabelLive: "Version from {date} by {author}, live",
      versionRowLabelPublished: "Version from {date} by {author}, published",
      pinVersion: "Pin version from {date}",
      unpinVersion: "Unpin version from {date}",
      pinLimit:
        "There are already 3 pinned versions. Unpin one to pin this one.",
      conflict: "This draft changed in another session. Reload and try again.",
      compareTitle: "Comparing",
      compareDraftBadge: "Current draft",
      compareStats: "+{added} −{removed} lines",
      legendRemoved: "leaves the draft if you restore",
      legendAdded: "comes back with this version",
      expandAll: "Expand all",
      foldedLines: "{count} unchanged lines",
      otherFieldsTitle: "Other fields that change",
      otherFieldsNone: "None. Only the code changes.",
      fields: {
        name: "Name",
        slug: "Slug",
        folder: "Folder",
        seoTitle: "SEO title",
        seoDescription: "SEO description",
        seoKeyword: "SEO keyword",
        location: "Injection",
        priority: "Priority",
        scope: "Scope",
        scopedPages: "Pages in scope",
        trigger: "Trigger",
        triggerConfig: "Trigger settings",
        maxDisplays: "Show X times",
        displayResetDays: "Reset every X days",
      },
      fieldEmpty: "(empty)",
      noDifference: "Content identical to the draft.",
      restoreAction: "Restore this version to the draft",
      backToEditing: "Back to editing",
      restoreBlockedDirty: "Save or discard your unsaved changes to restore.",
      restoreBlockedIdentical: "This version is identical to the draft.",
      formPausedNote: "Editing is paused while you compare.",
      readOnlyFooter: "Read-only · {code} · {author}",
      versionCode: "Version code",
      restore: "Restore",
      confirmRestoreTitle: "Restore the version from {date} ({author})?",
      confirmRestoreDescription:
        "The draft takes on the content of this version. Nothing is published.",
      restoreConfirmCode: "Code: +{added} / −{removed} lines",
      restoreConfirmUnpublishedWarning:
        "The draft has saved changes that are not live yet. They will be replaced, and you can undo right after.",
      cancel: "Cancel",
      close: "Close",
      working: "Working…",
      restored:
        "Version from {date} restored to the draft. Nothing was published.",
      undo: "Undo",
      undoing: "Undoing…",
      undone: "Restore undone.",
    },
  },
  "pt-BR": {
    login: {
      title: "Entre no painel",
      description: "Use a conta desta instalação.",
      email: "E-mail",
      password: "Senha",
      submit: "Entrar",
      submitting: "Entrando…",
      invalidCredentials: "Não foi possível entrar com essas credenciais.",
      invalidForm:
        "Informe um e-mail válido e uma senha com pelo menos 8 caracteres.",
      tooManyAttempts:
        "Muitas tentativas de autenticação. Tente novamente mais tarde.",
      unavailable:
        "Não foi possível acessar o serviço de autenticação. Tente novamente.",
      forgot: "Esqueceu a senha? Peça um link novo a um administrador.",
    },
    mcpConsent: {
      title: "Permitir que {client} trabalhe neste site?",
      description: "O acesso segue o seu papel: {role}.",
      client: "Cliente",
      unverifiedBadge: "Não verificado",
      unverifiedWarning:
        "Este cliente desconhecido pode estar se passando por outra ferramenta. Confira o ID do cliente e a URL de redirecionamento antes de permitir o acesso.",
      redirectUri: "URL de redirecionamento",
      resource: "Recurso",
      scopesTitle: "Vai poder",
      scopes: {
        "cms:read": "Ler conteúdo do CMS",
        "cms:pages:write": "Criar e editar páginas",
        "cms:pages:publish": "Publicar páginas e colocá-las no ar",
        "cms:pages:unpublish": "Tirar páginas do ar",
        "cms:media:write": "Editar metadados e pastas de mídia",
        "cms:scripts:write": "Criar e editar scripts",
        "cms:scripts:publish": "Publicar scripts e colocá-los no ar",
        "cms:scripts:unpublish": "Tirar scripts do ar",
        "cms:split-tests:write": "Criar e editar testes A/B",
        "cms:settings:write": "Editar configurações não sensíveis do site",
        "cms:logs:read": "Ler o log de auditoria",
      },
      unknownScope: "Permissão desconhecida",
      allow: "Permitir",
      deny: "Recusar",
      working: "Processando…",
      error: "Não foi possível concluir este consentimento.",
      invalidRequest: "Este pedido de consentimento é inválido ou expirou.",
      invalidRole: "Seu papel atual não pode aprovar este pedido.",
      deniedTitle: "O seu papel não permite",
      neverTitle: "Nunca vai poder",
      neverDelete:
        "Excluir para sempre páginas, scripts, testes, pastas ou mídias",
      technicalDetails: "Dados da conexão",
      revokeHint: "Você pode revogar quando quiser em Conexões MCP.",
    },
    mcpConnections: {
      title: "Conexões MCP",
      description: "Agentes de IA que podem trabalhar neste site.",
      endpoint: "Endereço para o agente",
      created: "Conectado em",
      lastTokenIssued: "Último acesso emitido",
      active: "Ativo",
      inactive: "Inativo",
      revoke: "Revogar",
      revoking: "Revogando…",
      empty: "Nenhum agente conectado",
      loading: "Carregando conexões…",
      error: "Não foi possível carregar as conexões MCP.",
      retry: "Tentar novamente",
      noTokenIssued: "Nenhum acesso emitido ainda",
      cancel: "Cancelar",
      close: "Fechar",
      copy: "Copiar",
      copied: "Copiado",
      howTitle: "Como conectar",
      how: [
        {
          client: "Claude",
          steps: [
            "Abra as configurações do Claude e vá em Conectores.",
            "Adicione um conector personalizado com o endereço acima.",
            "Entre no Kastir e autorize o acesso.",
          ],
        },
        {
          client: "Codex",
          steps: [
            "Abra as configurações de servidores MCP do Codex.",
            "Adicione um servidor do tipo HTTP com o endereço acima.",
            "Na primeira conexão, entre no Kastir e autorize.",
          ],
        },
        {
          client: "Outro cliente",
          steps: [
            "Procure a opção de servidor MCP remoto.",
            "Use o endereço acima. A autorização é por OAuth.",
            "Entre no Kastir e autorize o acesso.",
          ],
        },
      ],
      connected: "Conectados",
      by: "por {name}",
      permissionsCount: "{count} permissões",
      emptyDetail: "Siga os passos acima para conectar o primeiro.",
      revokeTitle: "Revogar {client}?",
      revokeDescription:
        "Os tokens são removidos na hora e o agente perde o acesso.",
    },
    menu: {
      home: "Ver site",
      panel: "Início",
      pages: "Páginas",
      media: "Mídia",
      scripts: "Scripts",
      splitTests: "Split tests",
      users: "Equipe",
      connections: "Conexões MCP",
      logs: "Registro",
      settings: "Configurações",
    },
    bulk: {
      selected: "selecionado(s)",
      selectItem: "Selecionar item",
      selectAll: "Selecionar todos visíveis",
      selectionLimit: "Selecione até {count} itens",
      clear: "Limpar",
      moveFolder: "Mover para pasta",
      moveToTrash: "Mover para lixeira",
      convertWebp: "Converter WebP",
      delete: "Excluir",
      save: "Salvar",
      cancel: "Cancelar",
      working: "Processando…",
      success: "{count} item(ns) concluído(s).",
      partial: "{ok} concluído(s); {failed} falhou(aram).",
      failed: "Nenhum item foi concluído.",
      noPermission:
        "Seu papel pode consultar esta lista, mas não pode alterar estes itens.",
    },
    backup: {
      exportDescription: "Guardamos os 5 mais recentes neste servidor.",
      createSnapshot: "Fazer backup agora",
      exportWorking: "Fazendo backup…",
      exportCredentialsWarning:
        "O arquivo contém os usuários e as senhas criptografadas. Guarde como um segredo.",
      importTitle: "Trazer de outra instalação",
      importDescription:
        "Substitui todo o conteúdo e os usuários deste site. Todos precisam entrar de novo.",
      importChooseFile: "Arquivo de backup (.kastir ou .zip)",
      importStage: "Conferir arquivo",
      importConfirm: "Importar e substituir",
      importWorking: "Importando…",
      historyTitle: "Histórico",
      historyEmpty: "Nenhum backup ainda.",
      download: "Baixar",
      restore: "Restaurar",
      restoreWorking: "Restaurando…",
      delete: "Excluir backup",
      confirmationLabel: "Digite RESTAURAR para confirmar",
      targetOrigin: "URL de destino",
      replacements: "Substituições de URL",
      jobStatus: "Status do job",
      refresh: "Atualizar",
      error: "Falha na operação de backup.",
      successExport: "Exportação pronta.",
      successRestore: "Restauração concluída.",
      successImport: "Importação concluída.",
      recoveryBadge: "Recuperação",
      recoveryHint:
        "Criado antes de um restore/import com falha. Baixe ou restaure para recuperar o estado anterior.",
      downloadExport: "Baixar exportação",
      restoreConfirmPlaceholder: "RESTAURAR",
      sessionExpired:
        "Sua sessão expirou. Faça login novamente para continuar.",
      sessionEndedTitle: "Sua sessão foi encerrada",
      sessionEndedRestoreDescription:
        "A restauração substituiu os usuários desta instalação, o que encerra todas as sessões de propósito — inclusive a sua. Isso normalmente significa que a restauração foi concluída com sucesso. Faça login novamente e confira o histórico para confirmar.",
      sessionEndedImportDescription:
        "A importação substituiu os usuários desta instalação, o que encerra todas as sessões de propósito — inclusive a sua. Isso normalmente significa que a importação foi concluída com sucesso. Faça login novamente e confira o histórico para confirmar.",
      goToLogin: "Ir para o login",
      autoDescription: "Usa os mesmos 5 lugares dos backups manuais.",
      autoEnabled: "Fazer backup sozinho",
      autoIntervalDays: "A cada (dias)",
      autoTime: "Horário",
      autoTimezone: "Usa o fuso do site: {timezone}",
      autoSave: "Salvar agendamento",
      autoSaving: "Salvando…",
      autoSaved: "Agendamento salvo.",
      autoSavedSchedulerDeferred:
        'Agendamento salvo, mas o scheduler em background não pôde ser atualizado agora (fila indisponível). Clique em "Salvar agendamento" de novo quando a fila voltar — reaplica na hora, sem precisar reiniciar o servidor.',
      autoInvalidInterval: "O intervalo deve ser entre 1 e 3650 dias.",
      cancel: "Cancelar",
      close: "Fechar",
      restoreTitle: "Restaurar este backup?",
      restoreDescription:
        "Tudo o que existe agora é substituído, inclusive os usuários, e todas as pessoas são desconectadas.",
      deleteTitle: "Excluir este backup?",
      deleteDescription:
        "O arquivo sai deste servidor e não pode ser recuperado.",
      deleting: "Excluindo…",
    },
    common: {
      details: "Detalhes",
      required: "obrigatório",
      mediaPicker: {
        folder: "Pasta",
        allMedia: "Todas as mídias",
        search: "Buscar mídia",
        empty: "Nenhuma mídia encontrada.",
        loading: "Carregando…",
        current: "Atual",
        replacement: "Nova",
        chooseBelow: "Escolha abaixo",
        swapHint: "Clique para trocar (Alt+Enter)",
        swapped: "Imagem trocada.",
        undo: "Desfazer",
      },
      list: listCopyPtBr,
    },
    shell: {
      brand: "Kastir",
      panel: "Painel",
      openMenu: "Abrir menu do painel",
      theme: "Tema",
      switchToLight: "Mudar para tema claro",
      switchToDark: "Mudar para tema escuro",
      notifications: "Notificações",
      profile: "Perfil",
      accessSite: "Acessar Site",
      setup: "Setup",
      more: "Mais",
      closeMore: "Fechar menu Mais",
      system: "Sistema",
      search: "Buscar",
      searchPlaceholder: "Ir para uma tela ou página",
      searchEmpty: "Nada encontrado.",
      customizeMenu: "Personalizar menu",
      customizeMenuDescription:
        "Escolha quais itens do menu aparecem no painel. Itens ocultos continuam acessíveis pela URL.",
    },
    notifications: {
      title: "Notificações",
      description:
        "Avisos do sistema sobre os espaços e conteúdos que você pode acessar.",
      buttonLabel: "Abrir notificações",
      unreadCount: "{count} notificações não lidas",
      unread: "Não lida",
      read: "Lida",
      markAsRead: "Marcar como lida",
      relatedLink: "Abrir item relacionado",
      loading: "Carregando notificações…",
      empty: "Você não tem notificações.",
      error: "Não foi possível carregar as notificações.",
      retry: "Tentar novamente",
      close: "Fechar notificações",
    },
    profile: {
      title: "Perfil",
      description: "Atualize o nome exibido no seu painel.",
      name: "Nome",
      role: "Papel",
      roles: {
        MASTER: "Master",
        ADMIN: "Administrador",
        EDITOR: "Editor",
      },
      save: "Salvar nome",
      saving: "Salvando…",
      saved: "Nome atualizado.",
      invalidName: "Informe um nome entre 1 e 120 caracteres.",
      updateFailed: "Não foi possível atualizar seu nome.",
      close: "Fechar",
      logout: "Sair",
    },
    footer: {
      version: "Versão",
      releases: "Ver releases",
    },
    home: {
      greeting: "Olá, {name}! O que vamos criar hoje?",
      greetingMorning: "Bom dia, {name}.",
      greetingAfternoon: "Boa tarde, {name}.",
      greetingEvening: "Boa noite, {name}.",
      newPage: "Nova página",
      pendingTitle: "Esperando você publicar",
      pendingEmpty: "Tudo publicado",
      pendingEmptyDetail: "O site está igual ao que você editou por último.",
      pendingMore: "E mais {count}",
      kindPage: "Página",
      kindScript: "Script",
      review: "Revisar",
      recentTitle: "Últimas mudanças",
      recentEmpty: "Nenhuma mudança registrada ainda.",
      viewAll: "Ver todas",
      siteTitle: "Site",
      livePages: "Páginas no ar",
      activeScripts: "Scripts ativos",
      activeTests: "Testes ativos",
      mediaFiles: "Mídia",
      mediaDetail: "{count} arquivos, {size} MB",
      people: "Pessoas",
      lastBackup: "Último backup",
      noBackup: "Nenhum ainda",
      agents: "Agentes conectados",
      unavailable: "Não foi possível ler",
    },
    tour: {
      title: "Um tour rápido pelo Kastir",
      description:
        "Você pode pular este tour a qualquer momento e continuar usando o painel.",
      progress: "Etapa {current} de {total}",
      previous: "Anterior",
      next: "Próxima",
      finish: "Concluir",
      skip: "Pular tour",
      close: "Fechar tour",
      pagesTitle: "Páginas",
      pagesDescription:
        "Crie, organize, pré-visualize, publique e restaure páginas estáticas aqui.",
      mediaTitle: "Mídia",
      mediaDescription:
        "Envie e organize os arquivos usados pelas suas páginas publicadas.",
      customCodeTitle: "Scripts",
      customCodeDescription:
        "Gerencie snippets que são injetados nas páginas publicadas.",
      usersTitle: "Equipe",
      usersDescription:
        "Convide pessoas do time e gerencie os papéis do painel.",
      logsTitle: "Logs",
      logsDescription:
        "Consulte o histórico de auditoria das alterações feitas no painel.",
    },
    pages: {
      title: "Páginas",
      description:
        "Crie páginas estáticas e publique-as diretamente pelo painel.",
      newPage: "Nova página",
      searchBy: "Buscar por",
      allPages: "Todas as páginas",
      allFolders: "Todas as pastas",
      folderDescription: "Organize páginas em pastas aninhadas.",

      trashDescription: "Restaure ou remova permanentemente páginas excluídas.",
      titleLabel: "Título",
      nameLabel: "Nome",
      pageColumn: "Página",
      author: "Autor",
      deletedBy: "Excluída por",
      folderLabel: "Pasta",
      createdAtLabel: "Criado em",
      publishedAtLabel: "Publicado em",
      delete: "Excluir",

      status: "Status",
      activeSnippets: "Scripts ativos",
      published: "Publicada",
      draft: "Rascunho",
      created: "Criada em",
      deleted: "Excluída em",
      actions: "Ações",
      edit: "Editar",
      viewer: {
        modeLabel: "Modo do editor",
        code: "Código",
        page: "Página",
        deviceLabel: "Tamanho da tela",
        computer: "Computador",
        tablet: "Tablet",
        phone: "Celular",
        view: "Ver",
        edit: "Editar",
        openLive: "Abrir no ar",
        openDraft: "Abrir em outra aba",
        loading: "Carregando a página…",
        error: "Não foi possível mostrar a página.",
        tooMany: "Muitas prévias seguidas. Tente de novo em um minuto.",
        retry: "Tentar de novo",
        externalAssets:
          "Fontes, estilos e scripts de outros sites não carregam na prévia. Na página no ar eles funcionam.",
      },
      publicUrl: "URL pública",
      copyUrl: "Copiar URL",
      back: "Voltar para páginas",
      create: "Criar página",
      folders: "Pastas",
      trash: "Lixeira",
      deletedPages: "Páginas excluídas",
      active: "Páginas ativas",

      empty: "Ainda não há páginas nesta pasta.",
      loading: "Carregando páginas…",
      error: "Não foi possível carregar as páginas.",
      save: "Salvar página",
      invalidForm: "Preencha os campos de título e pasta.",
      duplicate: "Duplicar",
      moveToTrash: "Mover para lixeira",
      quickEdit: "Edição rápida",
      moveToFolder: "Mover para pasta",
      confirmBulkTrashTitle: "Mover as páginas selecionadas para a lixeira?",
      confirmBulkTrashDescription:
        "{count} página(s) sairão da lista ativa e poderão ser restaurada(s) depois.",
      confirmBulkPermanentTitle:
        "Excluir as páginas selecionadas permanentemente?",
      confirmBulkPermanentDescription:
        "As páginas selecionadas serão removidas para sempre e seus slugs serão liberados.",
      restore: "Restaurar",
      permanentlyDelete: "Excluir permanentemente",
      confirmPermanentTitle: "Excluir página permanentemente?",
      confirmPermanentDescription:
        "A página será removida e o slug liberado imediatamente.",
      slugConflict: "Este slug já está em uso.",
      contentTooLarge: "O conteúdo deve ter no máximo 2 MiB.",
      retry: "Tentar novamente",
      working: "Processando…",
      cancel: "Cancelar",
      close: "Fechar",
      chooseImage: "Escolher imagem",
      selectImage: "Selecionar",
      confirmTrashTitle: "Mover página para a lixeira?",
      confirmTrashDescription:
        "O arquivo publicado será removido e a página poderá ser restaurada depois.",
      confirmFolderDeleteTitle: "Excluir pasta?",
      confirmFolderDeleteDescription:
        "As páginas e pastas aninhadas serão movidas para a Base.",
      editorDescription:
        "Edite a fonte que será gravada no arquivo estático público.",
      content: "HTML, CSS e JavaScript",
      contentPlaceholder: "Cole ou digite HTML, CSS e JavaScript aqui…",
      contentBytes: "{count} bytes de 2 MiB",
      // Canonical HTML lives in Pages/newPageTemplate — panel only reuses it.
      newPageTemplate: NEW_PAGE_TEMPLATE_PT_BR,
      selectFolder: "Selecione uma pasta",
      seo: "Metadados de SEO",
      seoTitle: "Título de SEO",
      seoDescription: "Descrição de SEO",
      seoKeyword: "Palavra-chave de SEO",
      publishing: {
        ...PUBLISHING_SHARED_PT_BR,
        switchNeverPublished: "Fora do ar · nunca publicada",
        unpublishDescription:
          "A URL passa a dar 404. O rascunho e as versões ficam.",
        menuNeverPublished: "Ainda não publicada",
        reasonInvalidForm:
          "Preencha o nome e a pasta e mantenha o conteúdo abaixo de 2 MiB.",
        menuPreview: "Pré-visualizar",
        menuPreviewHint:
          "Abre o rascunho em outra aba, sem publicar. Salva antes se houver edição não salva.",
      },
    },
    media: {
      title: "Mídia",
      description: "Arraste arquivos para cá ou use o botão.",
      allMedia: "Todas as mídias",
      allFolders: "Todas as pastas",
      folders: "Pastas",
      folderDescription:
        "As pastas organizam a biblioteca sem alterar as URLs públicas.",
      upload: "Enviar mídia",
      uploading: "Enviando…",
      chooseFiles: "Escolher arquivos",
      searchPlaceholder: "Buscar por",
      empty: "Nenhum arquivo de mídia corresponde a esta visão.",
      loading: "Carregando mídia…",
      error: "Não foi possível carregar a mídia.",
      retry: "Tentar novamente",
      selected: "selecionado(s)",
      deleteSelected: "Excluir selecionados",
      delete: "Excluir",
      replace: "Substituir arquivo",
      convertToWebp: "Convert WebP",
      convertAllToWebp: "Converter tudo para WebP",
      converting: "Convertendo…",
      copyLink: "Copiar link",
      largeRaster:
        "Esta imagem raster é maior que 1 MiB e será otimizada em segundo plano.",
      details: "Detalhes",
      name: "Nome",
      alt: "Texto alternativo",
      descriptionLabel: "Descrição",
      save: "Salvar",
      saving: "Salvando…",
      saved: "Detalhes salvos.",
      type: "Tipo",
      size: "Tamanho",
      status: "Status",
      ready: "Pronta",
      processing: "Processando",
      failed: "Falhou",
      date: "Data",
      viewGrid: "Visualização em grade",
      viewList: "Visualização em lista",
      confirmDeleteTitle: "Excluir mídia?",
      confirmDeleteDescription:
        "Este arquivo pode estar em uso em páginas publicadas. Excluí-lo pode quebrar esses links. Esta ação não pode ser desfeita.",
      confirmBulkDeletePhrase: "DELETAR TODAS",
      confirmBulkDeletePhraseLabel: "Digite DELETAR TODAS para confirmar",
      confirmFolderDeleteTitle: "Excluir pasta?",
      confirmFolderDeleteDescription:
        "Arquivos desta pasta e das subpastas serão movidos para a Base. As pastas serão removidas.",
      cancel: "Cancelar",
      close: "Fechar",
      working: "Processando…",
      uploadHint:
        "Imagens são convertidas para WebP em segundo plano. SVGs são sanitizados antes da publicação.",
      moveToFolder: "Mover para pasta",
    },
    settings: {
      title: "Configurações",
      siteTitle: "Nome do site",
      tagline: "Frase curta",
      taglineHelp: "Acompanha o nome no título da página inicial.",
      seoDescription: "Descrição padrão",
      seoDescriptionHelp: "Usada nas páginas que não têm descrição própria.",
      favicon: "Ícone do site",
      faviconHelp:
        "Recomendação: imagem WebP de 512×512 px. Esta recomendação é apenas informativa.",
      faviconNone: "Sem ícone do site",
      selectMedia: "Selecionar mídia",
      clearMedia: "Limpar seleção",
      url: "Endereço do site",
      urlHelp: "Mudar afeta todos os links completos. Pedimos confirmação.",
      localization: "Só no painel",
      siteLanguage: "Idioma do site publicado",
      siteLanguageHelp:
        "Avisa navegadores e buscadores. Não traduz o conteúdo.",
      timezone: "Fuso horário",
      dateFormat: "Formato de data",
      timeFormat: "Formato de hora",
      weekStartsOn: "Semana começa em",
      homePage: "Página inicial",
      homePageNone: "Nenhuma",
      homePageHelp: "Aparece no endereço principal do site.",
      notFoundPage: "Página de erro 404",
      notFoundNone: "404 padrão do servidor",
      notFoundHelp: "Aparece quando o endereço não existe.",
      redirect404: "Levar endereços inexistentes para a página inicial",
      indexable: "Aparecer no Google e em outros buscadores",
      allowAiCrawlers: "Permitir leitura por robôs de IA",
      sitemapEnabled: "Publicar o mapa do site",
      cache: "Cache Cloudflare",
      cacheHelp:
        "Opcional. Limpa o cache a cada publicação. Se falhar, a publicação continua valendo.",
      cloudflareToken: "Token da API",
      tokenConfigured: "Um token está configurado e nunca será exibido.",
      tokenPlaceholder: "Digite um novo token para substituí-lo",
      removeToken: "Remover o token configurado",
      cloudflareZoneId: "ID da zona",
      webpConversion: "Converter imagens novas para WebP",
      webpHelp: "Arquivos antigos não mudam.",
      revisionRetentionLimit: "Versões guardadas por item",
      revisionRetentionHelp:
        "De 5 a 30, em páginas e scripts. As fixadas, até 3 por item, não contam. O novo limite vale na próxima limpeza automática.",
      verifyPublished: "Conferir no ar",
      save: "Salvar",
      saving: "Salvando…",
      saved: "Configurações salvas.",
      error: "Não foi possível salvar as configurações do site.",
      confirmUrlTitle: "Salvar outra URL pública?",
      confirmUrlDescription:
        "Isso altera a origem usada por links absolutos e purges de cache. Confirme que a URL é intencional.",
      confirm: "Confirmar URL",
      cancel: "Cancelar",
      close: "Fechar",
      queueFailed:
        "As configurações foram salvas, mas o rebuild em segundo plano não entrou na fila.",
      invalidTitle: "Informe um título para o site.",
      formats: {
        en: "Inglês",
        ptBR: "Português (Brasil)",
        dateDMY: "DD/MM/AAAA",
        dateMDY: "MM/DD/AAAA",
        dateISO: "AAAA-MM-DD",
        time24: "24 horas",
        time12: "12 horas (AM/PM)",
        sunday: "Domingo",
        monday: "Segunda-feira",
        tuesday: "Terça-feira",
        wednesday: "Quarta-feira",
        thursday: "Quinta-feira",
        friday: "Sexta-feira",
        saturday: "Sábado",
      },
      sections: {
        site: "Site",
        search: "Buscadores e IA",
        language: "Idioma e horário",
        publishing: "Publicação",
        backup: "Backup",
      },
      sectionsLabel: "Seções",
      redirect404Help: "Vale no lugar da página de erro.",
      indexableHelp: "Desligado, o site inteiro pede para não ser indexado.",
      sitemapHelp: "Ajuda buscadores a achar páginas novas.",
      allowAiCrawlersHelp:
        "Vale para treinamento, como GPTBot e ClaudeBot. Não afeta as conexões MCP.",
      noResults: "Nenhuma página encontrada.",
      unsavedOne: "1 mudança não salva",
      unsavedMany: "{count} mudanças não salvas",
      unsavedLeave: "Salve ou descarte antes de sair.",
      discard: "Descartar",
    },
    splitTests: {
      title: "Split tests",
      description:
        "Distribua o tráfego de campanhas entre URLs de destino com balanceamento automático.",
      newCampaign: "Novo teste",
      name: "Nome",
      testsColumn: "Testes",
      pageColumn: "Página",
      urlColumn: "URL",
      slug: "Slug",
      status: "Status",
      published: "Publicado",
      draft: "Rascunho",
      publish: "Publicar campanha",
      unpublish: "Despublicar campanha",
      active: "Ativa",
      paused: "Pausada",
      activateCampaign: "Ativar campanha",
      pauseCampaign: "Pausar campanha",
      destinations: "Destinos",
      destinationsCount: "{count} Urls",
      destinationUrl: "URL",
      destinationLabel: "Nome",
      defaultDestinationName: "Destino 1",
      destinationRequired: "Nome e URL são obrigatórios em cada destino.",
      newDestination: "Novo destino",
      addDestination: "Inserir destinos",
      removeDestination: "Remover",
      pauseDestination: "Pausar",
      activateDestination: "Ativar",
      editDestination: "Editar",
      saveDestination: "Salvar destino",
      cannotPauseLastActive: "Mantenha pelo menos um destino ativo.",
      moveUp: "Mover para cima",
      moveDown: "Mover para baixo",
      theoretical: "% teórica",
      real: "% real",
      hits: "Hits",
      totalHits: "Hits totais",
      publicUrl: "URL pública",
      copyUrl: "Copiar URL",
      copied: "Copiado",
      save: "Salvar campanha",
      saved: "Campanha salva.",
      create: "Criar campanha",
      edit: "Editar",
      quickEdit: "Edição rápida",
      quickEditValidationError: "Preencha o nome e o slug da campanha.",
      delete: "Excluir",
      actions: "Ações",
      author: "Autor",
      created: "Criado",
      createdAtLabel: "Criado em",
      updatedAtLabel: "Atualizado em",
      search: "Buscar campanhas",
      searchBy: "Buscar por",
      empty: "Nenhuma campanha corresponde a esta visão.",
      loading: "Carregando campanhas…",
      error: "Não foi possível carregar as campanhas.",
      retry: "Tentar novamente",
      back: "Voltar para Split tests",
      working: "Processando…",
      confirmDeleteTitle: "Excluir esta campanha?",
      confirmDeleteDescription:
        "A URL pública /s/ e todos os destinos serão removidos.",
      confirmDeleteDestinationTitle: "Remover este destino?",
      confirmDeleteDestinationDescription:
        "O histórico de hits deste destino será excluído.",
      moveToTrash: "Mover para lixeira",
      confirmBulkTrashTitle: "Mover as campanhas selecionadas para a lixeira?",
      confirmBulkTrashDescription:
        "{count} campanha(s) sairão da lista ativa e poderão ser restaurada(s) depois.",
      confirmBulkPermanentTitle:
        "Excluir as campanhas selecionadas permanentemente?",
      confirmBulkPermanentDescription:
        "Isso não pode ser desfeito. As campanhas selecionadas e seus destinos serão removidos para sempre.",
      confirmTrashTitle: "Mover campanha para a lixeira?",
      confirmTrashDescription:
        "A URL pública /s/ para de funcionar. Você pode restaurar depois em Split tests excluídos.",
      deletedCampaigns: "Split tests excluídos",
      restore: "Restaurar",
      permanentlyDelete: "Excluir permanentemente",
      confirmPermanentTitle: "Excluir esta campanha permanentemente?",
      confirmPermanentDescription:
        "Isso não pode ser desfeito. A campanha e os destinos serão removidos para sempre.",
      deleted: "Excluída em",
      deletedBy: "Excluída por",
      confirm: "Confirmar",
      cancel: "Cancelar",
      close: "Fechar",
      atLeastOneDestination: "Adicione pelo menos uma URL de destino.",
      activationPrompt: {
        ...ACTIVATION_PROMPT_PT_BR,
        title: "Ativar campanha agora?",
        description:
          "Esta campanha está em rascunho. Ativá-la fará /s/{slug} responder com um redirecionamento 307; continue como rascunho se ainda precisar editá-la.",
      },
    },
    customCode: {
      title: "Scripts personalizados",
      description:
        "Gerencie pequenos trechos de HTML, CSS e JavaScript injetados nas páginas publicadas.",
      newSnippet: "Novo script",
      // Canonical HTML lives in CustomCode/newScriptTemplate — panel only reuses it.
      newScriptTemplate: NEW_SCRIPT_TEMPLATE_PT_BR,
      popupTemplate: NEW_POPUP_TEMPLATE_PT_BR,
      name: "Nome",
      scriptColumn: "Script",
      location: "Injeção",
      header: "Cabeçalho",
      bodyStart: "Início do body",
      bodyEnd: "Fim do body",
      content: "Código",
      priority: "Prioridade",
      scope: "Escopo",
      status: "Status",
      allPages: "Todas as páginas publicadas",
      specificPages: "Páginas selecionadas",
      pages: "Páginas",
      selectPages: "Selecionar páginas",
      searchPages: "Buscar páginas",
      save: "Salvar script",
      published: "Publicado",
      draft: "Rascunho",
      duplicate: "Duplicar",
      delete: "Excluir",
      confirmDeleteTitle: "Excluir este script?",
      confirmDeleteDescription:
        "O script será removido e as páginas publicadas afetadas serão recompiladas.",
      moveToTrash: "Mover para lixeira",
      quickEdit: "Edição rápida",
      confirmBulkTrashTitle: "Mover os scripts selecionados para a lixeira?",
      confirmBulkTrashDescription:
        "{count} script(s) sairão da lista ativa e poderão ser restaurado(s) depois.",
      confirmBulkPermanentTitle:
        "Excluir os scripts selecionados permanentemente?",
      confirmBulkPermanentDescription:
        "Os scripts selecionados serão removidos para sempre da lixeira.",
      confirmTrashTitle: "Mover script para a lixeira?",
      confirmTrashDescription:
        "O script sai das páginas publicadas. Você pode restaurar depois em Scripts excluídos.",
      deletedScripts: "Scripts excluídos",
      restore: "Restaurar",
      permanentlyDelete: "Excluir permanentemente",
      confirmPermanentTitle: "Excluir este script permanentemente?",
      confirmPermanentDescription:
        "Isso não pode ser desfeito. O script será removido para sempre.",
      deleted: "Excluído em",
      deletedBy: "Excluído por",
      actions: "Ações",
      author: "Autor",
      created: "Criado",
      updated: "Última atualização",
      searchSnippets: "Buscar scripts",
      searchBy: "Buscar por",
      loadMorePages: "Carregar mais páginas",
      pagesLoading: "Carregando páginas…",
      pagesEmpty: "Nenhuma página corresponde a esta busca.",
      pagesError: "Não foi possível carregar as páginas.",
      empty: "Nenhum script corresponde a esta visão.",
      loading: "Carregando scripts…",
      error: "Não foi possível carregar os scripts.",
      retry: "Tentar novamente",
      edit: "Editar",
      create: "Criar script",
      back: "Voltar para scripts",
      cancel: "Cancelar",
      close: "Fechar",
      chooseImage: "Escolher imagem",
      selectImage: "Selecionar",
      working: "Processando…",
      quickEditValidationError:
        "Preencha o nome do script e informe uma prioridade válida.",
      contentHelp:
        "Tags HTML, CSS e JavaScript são armazenados exatamente como informados. Máximo de 2 MiB.",
      // "/" e "MiB" valem nos dois idiomas; a chave existe para o texto acompanhar o dicionário.
      contentLimit: "/ 2 MiB",
      priorityHelp:
        "Números menores executam primeiro. Empates usam a data de criação.",
      scopeHelp:
        "Ao mudar o escopo, a união das páginas antiga e nova será recompilada.",
      trigger: "Gatilho",
      triggerHelp:
        "Opcional: escolha quando o runtime de popup deve mostrar este script.",
      triggerNone: "Nenhum (sempre visível, comportamento atual)",
      triggerSelectorEvent: "Ao interagir com um seletor",
      triggerPageLoad: "Ao carregar a página",
      triggerScroll: "Ao rolar a página",
      triggerReferrer: "Ao vir de uma URL específica",
      triggerSelectorLabel: "Seletor CSS",
      triggerSelectorPlaceholder: "#meu-botao",
      chooseSelector: "Escolher seletor",
      searchSelectors: "Buscar seletores",
      loadingSelectors: "Carregando seletores…",
      noSelectorsFound: "Nenhum seletor encontrado nas páginas de escopo.",
      triggerEventLabel: "Evento",
      triggerEventClick: "Clique",
      triggerEventSubmit: "Envio do formulário",
      triggerDelayLabel: "Atraso (segundos)",
      triggerPercentageLabel: "Rolagem (%)",
      triggerReferrerLabel: "URL de origem contém",
      triggerReferrerPlaceholder: "instagram.com",
      maxDisplaysLabel: "Mostrar X vezes",
      maxDisplaysHelp:
        "Contado por navegador (localStorage); deixe em branco para sem limite.",
      displayResetDaysLabel: "Reset a cada X dias",
      triggerValidationError:
        "Preencha o campo obrigatório do gatilho (seletor, ou uma porcentagem de scroll entre 1 e 100).",
      publishing: {
        ...PUBLISHING_SHARED_PT_BR,
        switchNeverPublished: "Fora do ar · nunca publicado",
        unpublishDescription:
          "O script deixa de ser injetado no site. O rascunho e as versões ficam.",
        menuNeverPublished: "Ainda não publicado",
        reasonInvalidForm: "Preencha o nome para continuar.",
      },
      pageUnavailable: "Página indisponível (excluída ou na lixeira)",
    },
    users: {
      title: "Equipe",
      description: "Quem entra no painel e o que cada pessoa faz.",
      inviteTitle: "Convidar para a equipe",
      inviteDescription: "O Kastir cria um link e você envia para a pessoa.",
      newUser: "Convidar",
      name: "Nome",
      email: "E-mail",
      role: "Papel",
      roleAdmin: "Administrador",
      roleEditor: "Editor",
      master: "Master",
      search: "Buscar na equipe",
      searchBy: "Nome ou e-mail",
      createInvite: "Criar link",
      inviteCreated: "Convite criado",
      copyLink: "Copiar link",
      copied: "Copiado",
      edit: "Editar pessoa",
      editUser: "Editar pessoa",
      saveUser: "Salvar alterações",
      userSaved: "Usuário atualizado.",
      changeRole: "Alterar papel",
      resetPassword: "Criar link de nova senha",
      resetLinkCreated: "Nova senha para {name}",
      remove: "Remover da equipe",
      empty: "Ninguém corresponde à busca.",
      loading: "Carregando usuários…",
      error: "Não foi possível carregar os usuários.",
      retry: "Tentar novamente",
      working: "Processando…",
      cancel: "Cancelar",
      confirmRoleTitle: "Alterar este papel?",
      confirmRoleDescription:
        "As sessões ativas são revogadas para o novo papel valer na hora.",
      confirmResetTitle: "Criar um link de reset?",
      confirmResetDescription:
        "O link expira em 24 horas e pode ser usado uma vez.",
      confirmRemoveTitle: "Remover {name}?",
      confirmRemoveDescription:
        "As páginas passam para você e o acesso acaba na hora.",
      confirm: "Confirmar",
      linkExpires: "Expira em {date}",
      totalCount: "{count} na equipe",
      previous: "Anterior",
      next: "Próxima",
      close: "Fechar",
      linkHelp:
        "Envie este link para a pessoa. Ele aparece só agora e vale uma vez.",
      done: "Pronto",
      you: "Você",
      since: "Desde {date}",
      masterHelp: "Dono da instalação. Só muda pelas variáveis do servidor.",
      roleAdminHelp:
        "Faz tudo, menos alterar o Master e outros administradores.",
      roleEditorHelp:
        "Cuida de páginas, mídia, scripts e testes. Não vê equipe, registro nem configurações.",
      removed: "Pessoa removida da equipe.",
      roleChanged: "Papel alterado.",
    },
    logs: {
      title: "Registro",
      description: "Quem mudou o quê, e quando.",
      user: "Usuário",
      object: "Objeto",
      allUsers: "Qualquer pessoa",
      allObjects: "Qualquer item",
      objectLabels: {
        PAGE: "Página",
        FOLDER: "Pasta",
        MEDIA: "Mídia",
        SCRIPT: "Script",
        USER: "Usuário",
        SETTINGS: "Configurações",
        SPLIT_TEST: "Split Test",
      },
      actionLabels: {
        PAGE_CREATED: "Criou página",
        PAGE_UPDATED: "Editou página",
        PAGE_PUBLISHED: "Publicou página",
        PAGE_UNPUBLISHED: "Despublicou página",
        PAGE_TRASHED: "Moveu página para a lixeira",
        PAGE_RESTORED: "Restaurou página",
        PAGE_REVISION_RESTORED: "Restaurou revisão da página",
        PAGE_REVISION_PINNED: "Fixou revisão da página",
        PAGE_REVISION_UNPINNED: "Desafixou revisão da página",
        PAGE_REVISION_PURGED: "Purgou revisões da página",
        PAGE_PERMANENTLY_DELETED: "Excluiu página permanentemente",
        PAGE_DUPLICATED: "Duplicou página",
        FOLDER_CREATED: "Criou pasta",
        FOLDER_RENAMED: "Renomeou pasta",
        FOLDER_RECOLORED: "Alterou cor da pasta",
        FOLDER_MOVED: "Moveu pasta",
        FOLDER_DELETED: "Excluiu pasta",
        MEDIA_FOLDER_CREATED: "Criou pasta de mídia",
        MEDIA_FOLDER_RENAMED: "Renomeou pasta de mídia",
        MEDIA_FOLDER_RECOLORED: "Alterou cor da pasta de mídia",
        MEDIA_FOLDER_MOVED: "Moveu pasta de mídia",
        MEDIA_FOLDER_DELETED: "Excluiu pasta de mídia",

        MEDIA_CREATED: "Enviou mídia",
        MEDIA_UPDATED: "Editou mídia",
        MEDIA_REPLACED: "Substituiu mídia",
        MEDIA_DELETED: "Excluiu mídia",
        MEDIA_PROCESSING_FAILED: "Falha ao processar mídia",
        SCRIPT_CREATED: "Criou script",
        SCRIPT_UPDATED: "Editou script",
        SCRIPT_PUBLISHED: "Publicou script",
        SCRIPT_UNPUBLISHED: "Despublicou script",
        SCRIPT_DUPLICATED: "Duplicou script",
        SCRIPT_TRASHED: "Moveu script para a lixeira",
        SCRIPT_RESTORED: "Restaurou script",
        SCRIPT_REVISION_RESTORED: "Restaurou revisão do script",
        SCRIPT_REVISION_PINNED: "Fixou revisão do script",
        SCRIPT_REVISION_UNPINNED: "Desafixou revisão do script",
        SCRIPT_REVISION_PURGED: "Purgou revisões do script",
        SCRIPT_PERMANENTLY_DELETED: "Excluiu script permanentemente",
        SCRIPT_DELETED: "Excluiu script",
        SNIPPET_AUTO_DISABLED: "Desativou script automaticamente",
        USER_INVITE_CREATED: "Criou convite de usuário",
        USER_INVITE_ACCEPTED: "Aceitou convite de usuário",
        USER_UPDATED: "Atualizou perfil de usuário",
        USER_ROLE_CHANGED: "Alterou papel de usuário",
        USER_REMOVED: "Removeu usuário",
        USER_PASSWORD_RESET_CREATED: "Criou link de redefinição",
        USER_PASSWORD_RESET_COMPLETED: "Concluiu redefinição de senha",
        SETTINGS_UPDATED: "Atualizou as configurações do site",
        HOME_POINTER_RESET: "Removeu a página inicial",
        SPLIT_CAMPAIGN_CREATED: "Criou campanha de split",
        SPLIT_CAMPAIGN_UPDATED: "Atualizou campanha de split",
        SPLIT_CAMPAIGN_TRASHED: "Moveu campanha de split para a lixeira",
        SPLIT_CAMPAIGN_RESTORED: "Restaurou campanha de split",
        SPLIT_CAMPAIGN_PERMANENTLY_DELETED:
          "Excluiu campanha de split permanentemente",
        SPLIT_CAMPAIGN_DELETED: "Excluiu campanha de split",
        SPLIT_DESTINATION_CREATED: "Adicionou destino de split",
        SPLIT_DESTINATION_UPDATED: "Atualizou destino de split",
        SPLIT_DESTINATION_DELETED: "Removeu destino de split",
      },
      roles: {
        MASTER: "Master",
        ADMIN: "Administrador",
        EDITOR: "Editor",
      },
      from: "De",
      to: "Até",
      clear: "Limpar filtros",
      previous: "Anterior",
      next: "Próxima",
      pageSummary: "Página {page} de {pages}",
      totalCount: "{total} eventos",
      loading: "Carregando logs…",
      empty: "Nada neste filtro",
      error: "Não foi possível carregar os logs.",
      retry: "Tentar novamente",
      removedUser: "Usuário removido",
      source: "Origem",
      sources: { all: "Tudo", panel: "Painel", mcp: "Agentes" },
      period: "Período",
      periods: {
        all: "Todo o período",
        day: "Últimas 24 horas",
        week: "Últimos 7 dias",
        month: "Últimos 30 dias",
        custom: "Escolher datas",
      },
      today: "Hoje",
      yesterday: "Ontem",
    },
    folders: {
      create: "Criar pasta",
      createRoot: "Nova pasta raiz",
      name: "Nome da pasta",
      color: "Cor da pasta",
      rename: "Renomear pasta",
      moveToRoot: "Mover para a raiz",
      delete: "Excluir pasta",
      reassignTo: "Mover conteúdo para",
      reassignHint: "Escolha para onde vão as páginas ou arquivos desta pasta.",
      baseProtected: "A Base não pode ser excluída.",
      close: "Fechar",
    },
    stubs: {
      pages: {
        title: "Páginas",
        description: "A gestão de páginas chegará em uma fase futura.",
      },
      media: {
        title: "Mídia",
        description: "A biblioteca de mídia chegará em uma fase futura.",
      },
      customCode: {
        title: "Scripts",
        description: "A gestão de código chegará em uma fase futura.",
      },
      users: {
        title: "Usuários",
        description: "A gestão de usuários chegará em uma fase futura.",
      },
      logs: {
        title: "Logs",
        description: "Os logs de auditoria chegarão em uma fase futura.",
      },
      settings: {
        title: "Configurações",
        description: "As configurações do site chegarão em uma fase futura.",
      },
    },
    forbidden: {
      eyebrow: "Acesso negado",
      title: "Você não tem acesso a esta área",
      description: "Seu papel atual não pode abrir este destino do painel.",
      backToPanel: "Voltar ao painel",
    },
    revisions: {
      title: "Versões",
      draft: "Rascunho",
      draftUnsaved: "não salvo",
      draftUnpublished: "não publicado",
      draftSameAsLive: "igual ao ar",
      draftSameAsPublished: "igual à publicada",
      live: "No ar",
      publishedOffline: "Publicada",
      loading: "Carregando versões…",
      error: "Não foi possível carregar as versões.",
      retry: "Tentar de novo",
      versionsCounter: "{total} de {limit} · {pinned}/3 fixadas",
      versionsPolicy:
        "Cada publicação cria uma versão. Guardamos as {limit} mais recentes; a publicada e as fixadas nunca saem.",
      versionRowLabel: "Versão de {date} por {author}",
      versionRowLabelLive: "Versão de {date} por {author}, no ar",
      versionRowLabelPublished: "Versão de {date} por {author}, publicada",
      pinVersion: "Fixar versão de {date}",
      unpinVersion: "Desafixar versão de {date}",
      pinLimit: "Já há 3 versões fixadas. Desafixe uma para fixar esta.",
      conflict:
        "Este rascunho mudou em outra sessão. Recarregue e tente de novo.",
      compareTitle: "Comparando",
      compareDraftBadge: "Rascunho atual",
      compareStats: "+{added} −{removed} linhas",
      legendRemoved: "sai do rascunho se restaurar",
      legendAdded: "volta com esta versão",
      expandAll: "Expandir tudo",
      foldedLines: "{count} linhas iguais",
      otherFieldsTitle: "Outros campos que mudam",
      otherFieldsNone: "Nenhum. Só o código muda.",
      fields: {
        name: "Nome",
        slug: "Slug",
        folder: "Pasta",
        seoTitle: "Título de SEO",
        seoDescription: "Descrição de SEO",
        seoKeyword: "Palavra-chave de SEO",
        location: "Injeção",
        priority: "Prioridade",
        scope: "Escopo",
        scopedPages: "Páginas do escopo",
        trigger: "Gatilho",
        triggerConfig: "Configuração do gatilho",
        maxDisplays: "Mostrar X vezes",
        displayResetDays: "Reset a cada X dias",
      },
      fieldEmpty: "(vazio)",
      noDifference: "Conteúdo idêntico ao rascunho.",
      restoreAction: "Restaurar esta versão no rascunho",
      backToEditing: "Voltar a editar",
      restoreBlockedDirty:
        "Salve ou descarte as alterações não salvas para restaurar.",
      restoreBlockedIdentical: "Esta versão é idêntica ao rascunho.",
      formPausedNote: "Edição pausada enquanto você compara.",
      readOnlyFooter: "Somente leitura · {code} · {author}",
      versionCode: "Código da versão",
      restore: "Restaurar",
      confirmRestoreTitle: "Restaurar a versão de {date} ({author})?",
      confirmRestoreDescription:
        "O rascunho passa a ter o conteúdo desta versão. Nada é publicado.",
      restoreConfirmCode: "Código: +{added} / −{removed} linhas",
      restoreConfirmUnpublishedWarning:
        "O rascunho tem alterações salvas que ainda não estão no ar. Elas serão substituídas e você poderá desfazer em seguida.",
      cancel: "Cancelar",
      close: "Fechar",
      working: "Trabalhando…",
      restored: "Versão de {date} restaurada no rascunho. Nada foi publicado.",
      undo: "Desfazer",
      undoing: "Desfazendo…",
      undone: "Restauração desfeita.",
    },
  },
};

export function getPanelDictionary(language: string): PanelDictionary {
  return dictionaries[language] ?? dictionaries.en;
}
