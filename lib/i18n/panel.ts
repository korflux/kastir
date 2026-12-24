import {
  editorCopyEn,
  editorCopyPtBr,
  type EditorCopy,
} from "@/lib/i18n/editorCopy";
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

/**
 * Textos do ciclo "no ar / fora do ar" de Pages e Scripts: ações, confirmação de tirar do
 * ar, avisos de resultado e cabeçalho do editor. Listagens e editores só recebem o
 * dicionário do próprio módulo, por isso o bloco mora em `pages.publishing` e
 * `customCode.publishing` (mesmas chaves, textos de módulo nos campos de
 * `PublishingModuleCopy`).
 *
 * Os textos da barra do editor (Salvar, Publicar, menu) ficam em `editorCopy.ts`.
 */
export type PublishingCopy = {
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
  buttonSaving: string;
  buttonPublishing: string;
  /** Nome acessível e tooltip do trigger do menu ⋯. */
  moreActions: string;
  /** Motivos de um controle estar desabilitado (C4: nenhum bloqueio sem texto). */
  reasonInspecting: string;
  reasonNothingToPublish: string;
  reasonInvalidForm: string;
};

/** Campos de `PublishingCopy` cujo texto muda entre Pages e Scripts (gênero e vocabulário). */
type PublishingModuleCopy = Pick<
  PublishingCopy,
  "unpublishDescription" | "reasonInvalidForm"
>;

const PUBLISHING_SHARED_EN: Omit<PublishingCopy, keyof PublishingModuleCopy> = {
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
  buttonSaving: "Saving…",
  buttonPublishing: "Publishing…",
  moreActions: "More actions",
  reasonInspecting: "Paused while comparing",
  reasonNothingToPublish:
    "Nothing to publish: what is in the editor is already live.",
};

const PUBLISHING_SHARED_PT_BR: Omit<
  PublishingCopy,
  keyof PublishingModuleCopy
> = {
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
  buttonSaving: "Salvando…",
  buttonPublishing: "Publicando…",
  moreActions: "Mais ações",
  reasonInspecting: "Pausado durante a comparação",
  reasonNothingToPublish:
    "Nada para publicar: o que está no editor já está no ar.",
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
    copyFailed: string;
    connect: string;
    connectTitle: string;
    done: string;
    viewPermissions: string;
    viewActivity: string;
    disconnect: string;
    title: string;
    endpoint: string;
    created: string;
    lastTokenIssued: string;
    active: string;
    inactive: string;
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
    by: string;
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
    success: string;
    partial: string;
    failed: string;
  };
  backup: {
    makeNow: string;
    more: string;
    change: string;
    autoTitle: string;
    autoOn: string;
    autoOff: string;
    downloadTitle: string;
    exportWorking: string;
    exportCredentialsWarning: string;
    importTitle: string;
    importDescription: string;
    importChooseFile: string;
    /** Botão "Select Archive" do mockup. */
    importStage: string;
    importConfirm: string;
    importWorking: string;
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
      upload: string;
      uploading: string;
      uploadError: string;
      swapHint: string;
      swapped: string;
      undo: string;
    };
    /** Editores de Páginas e Scripts (`lib/i18n/editorCopy.ts`). */
    editor: EditorCopy;
    /** Listagens de Páginas, Scripts e Split tests (`lib/i18n/listCopy.ts`). */
    list: ListCopy;
  };
  shell: {
    brand: string;
    panel: string;
    switchToLight: string;
    switchToDark: string;
    profile: string;
    more: string;
    closeMore: string;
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
    saved: string;
    invalidName: string;
    updateFailed: string;
    close: string;
    logout: string;
  };
  footer: {
    version: string;
  };
  home: {
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
    newPage: string;
    /** Pendências de publicação. */
    pendingTitle: string;
    pendingEmpty: string;
    /** `{count}` itens além dos mostrados. */
    pendingMore: string;
    kindPage: string;
    kindScript: string;
    review: string;
    recentTitle: string;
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
  };
  pages: {
    title: string;
    newPage: string;
    searchBy: string;

    /** Label do campo no editor (Figma: Name). */
    nameLabel: string;
    folderLabel: string;
    createdAtLabel: string;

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
      /** Edição por clique: convite, aviso do que não se troca ali e confirmação. */
      editHint: string;
      editLocked: string;
      textChanged: string;
      colors: {
        open: string;
        close: string;
        back: string;
        hint: string;
        atPoint: string;
        nothingAtPoint: string;
        inImage: string;
        swapImage: string;
        none: string;
        /** `{color}` é a cor em hexadecimal. */
        use: string;
        custom: string;
        /** `{count}` é o total de lugares do código com a mesma cor. */
        everywhere: string;
        lowContrast: string;
        changed: string;
        undo: string;
        names: Record<
          | "text"
          | "textButton"
          | "textTitle"
          | "background"
          | "backgroundButton"
          | "backgroundPage"
          | "veil"
          | "gradient"
          | "border"
          | "shadow"
          | "icon",
          string
        >;
      };
    };
    back: string;

    empty: string;
    loading: string;
    error: string;
    save: string;
    invalidForm: string;
    duplicate: string;
    moveToTrash: string;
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
    content: string;
    contentPlaceholder: string;
    newPageTemplate: string;
    selectFolder: string;
    /** Switch, confirmação, avisos e cabeçalho do editor (fase 2). */
    publishing: PublishingCopy;
  };
  media: {
    usedIn: string;
    usedNowhere: string;
    usedInError: string;
    moreDetails: string;
    viewAsGrid: string;
    viewAsList: string;
    title: string;
    upload: string;
    uploading: string;
    searchPlaceholder: string;
    empty: string;
    loading: string;
    error: string;
    retry: string;
    selected: string;
    delete: string;
    replace: string;
    convertToWebp: string;
    converting: string;
    copyLink: string;
    largeRaster: string;
    details: string;
    name: string;
    alt: string;
    descriptionLabel: string;
    saving: string;
    size: string;
    ready: string;
    processing: string;
    failed: string;
    date: string;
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
    moreOptions: string;
    dateFormats: string;
    change: string;
    done: string;
    versionsKept: string;
    versionsKeptValue: string;
    cloudflareOn: string;
    cloudflareOff: string;
    title: string;
    siteTitle: string;
    tagline: string;
    seoDescription: string;
    seoDescriptionHelp: string;
    favicon: string;
    faviconNone: string;
    selectMedia: string;
    clearMedia: string;
    url: string;
    urlHelp: string;
    siteLanguage: string;
    siteLanguageHelp: string;
    timezone: string;
    dateFormat: string;
    timeFormat: string;
    weekStartsOn: string;
    homePage: string;
    homePageNone: string;
    notFoundPage: string;
    /** Rótulo curto do mockup Settings ("404 Redirect"). */
    notFoundNone: string;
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
    indexableHelp: string;
    allowAiCrawlersHelp: string;
    noResults: string;
    unsavedOne: string;
    unsavedMany: string;
    unsavedLeave: string;
    discard: string;
  };
  splitTests: {
    title: string;
    newCampaign: string;
    defaultDestinationName: string;
    /** `{count}` acessos somados. */
    splitNote: string;
    publish: string;
    unpublish: string;
    destinationUrl: string;
    destinationLabel: string;
    destinationRequired: string;
    addDestination: string;
    editDestination: string;
    removeDestination: string;
    pauseDestination: string;
    pausedDestination: string;
    activateDestination: string;
    cannotPauseLastActive: string;
    moveUp: string;
    moveDown: string;
    copyUrl: string;
    save: string;
    saved: string;
    searchBy: string;
    empty: string;
    loading: string;
    error: string;
    retry: string;
    back: string;
    working: string;
    confirmDeleteDestinationTitle: string;
    confirmDeleteDestinationDescription: string;
    moveToTrash: string;
    confirmBulkTrashTitle: string;
    confirmBulkTrashDescription: string;
    confirmBulkPermanentTitle: string;
    confirmBulkPermanentDescription: string;
    confirmTrashTitle: string;
    confirmTrashDescription: string;
    restore: string;
    permanentlyDelete: string;
    confirmPermanentTitle: string;
    confirmPermanentDescription: string;
    cancel: string;
    close: string;
  };
  customCode: {
    onAllPages: string;
    onOnePage: string;
    onSomePages: string;
    title: string;
    newSnippet: string;
    /** Canonical HTML seed for a brand-new script (base variant). */
    newScriptTemplate: string;
    /** Canonical popup seed for MCP `{ popup: true }` — not shown in the panel. */
    popupTemplate: string;
    location: string;
    header: string;
    bodyStart: string;
    bodyEnd: string;
    content: string;
    scope: string;
    allPages: string;
    specificPages: string;
    selectPages: string;
    searchPages: string;
    save: string;
    duplicate: string;
    /** Soft delete (paridade Pages). */
    moveToTrash: string;
    confirmBulkTrashTitle: string;
    confirmBulkTrashDescription: string;
    confirmBulkPermanentTitle: string;
    confirmBulkPermanentDescription: string;
    confirmTrashTitle: string;
    confirmTrashDescription: string;
    restore: string;
    permanentlyDelete: string;
    confirmPermanentTitle: string;
    confirmPermanentDescription: string;
    created: string;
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
    back: string;
    cancel: string;
    /** Nome acessível do botão de fechar (X) dos diálogos deste módulo. */
    close: string;
    /** Seletor de imagem do editor de código (título e confirmar); o cancelar reusa `cancel`. */
    chooseImage: string;
    selectImage: string;
    working: string;
    trigger: string;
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
    displayResetDaysLabel: string;
    triggerValidationError: string;
    /** Switch, confirmação, avisos e cabeçalho do editor (fase 2). */
    publishing: PublishingCopy;
    /** Nome de uma página do escopo que não existe mais (excluída ou na lixeira). */
    pageUnavailable: string;
  };
  users: {
    title: string;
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
    createInvite: string;
    inviteCreated: string;
    copyLink: string;
    copied: string;
    edit: string;
    editUser: string;
    saveUser: string;
    userSaved: string;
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
    masterHelp: string;
    roleAdminHelp: string;
    roleEditorHelp: string;
    removed: string;
    roleChanged: string;
  };
  logs: {
    filter: string;
    filterTitle: string;
    removeFilter: string;
    done: string;
    close: string;
    title: string;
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
    title: string;
    all: string;
    more: string;
    createSub: string;
    options: string;
    inside: string;
    noParent: string;
    save: string;
    move: string;
    moveTitle: string;
    cancel: string;
    useColor: string;
    customColor: string;
    create: string;
    name: string;
    color: string;
    rename: string;
    delete: string;
    reassignTo: string;
    reassignHint: string;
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
      revokeHint: "You can revoke this at any time in Settings, Agents.",
    },
    mcpConnections: {
      copyFailed: "Could not copy. Select the address and copy it.",
      connect: "Connect",
      connectTitle: "Connect an agent",
      done: "Done",
      viewPermissions: "See permissions",
      viewActivity: "See in Activity",
      disconnect: "Disconnect",
      title: "Agents",
      endpoint: "Address for the agent",
      created: "Connected on",
      lastTokenIssued: "Last access issued",
      active: "Active",
      inactive: "Inactive",
      revoking: "Disconnecting…",
      empty: "No agent connected",
      loading: "Loading connections…",
      error: "Unable to load the agents.",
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
            "Add a custom connector with this address.",
            "Sign in to Kastir and authorize the access.",
          ],
        },
        {
          client: "Codex",
          steps: [
            "Open the MCP server settings in Codex.",
            "Add an HTTP server with this address.",
            "On the first connection, sign in to Kastir and authorize.",
          ],
        },
        {
          client: "Other client",
          steps: [
            "Look for the remote MCP server option.",
            "Use this address. Authorization uses OAuth.",
            "Sign in to Kastir and authorize the access.",
          ],
        },
      ],
      by: "by {name}",
      emptyDetail:
        "Connect Claude or another agent and it can create pages for you.",
      revokeTitle: "Disconnect {client}?",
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
      users: "Team",
      connections: "Agents",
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
      success: "{count} item(s) completed.",
      partial: "{ok} completed; {failed} failed.",
      failed: "No item was completed.",
    },
    backup: {
      makeNow: "Back up now",
      more: "More options",
      change: "Change",
      autoTitle: "Automatic backup",
      autoOn: "Every {days} days, at {time}",
      autoOff: "Off",
      downloadTitle: "Download backup",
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
      historyEmpty: "No backup yet.",
      download: "Download",
      restore: "Restore",
      restoreWorking: "Restoring…",
      delete: "Delete backup",
      confirmationLabel: "Type RESTAURAR to confirm",
      targetOrigin: "Destination URL",
      replacements: "URL replacements",
      jobStatus: "Job status",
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
      required: "required",
      mediaPicker: {
        folder: "Folder",
        allMedia: "All media",
        search: "Search media",
        empty: "No media found.",
        loading: "Loading…",
        current: "Current image",
        replacement: "New",
        upload: "Upload from this computer",
        uploading: "Uploading…",
        uploadError: "Unable to upload the image.",
        swapHint: "Click to swap (Alt+Enter)",
        swapped: "Image swapped.",
        undo: "Undo",
      },
      list: listCopyEn,
      editor: editorCopyEn,
    },
    shell: {
      brand: "Kastir",
      panel: "Panel",
      switchToLight: "Switch to light theme",
      switchToDark: "Switch to dark theme",
      profile: "Profile",
      more: "More",
      closeMore: "Close more menu",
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
      saved: "Name updated.",
      invalidName: "Enter a name between 1 and 120 characters.",
      updateFailed: "Unable to update your name.",
      close: "Close",
      logout: "Sign out",
    },
    footer: {
      version: "Version",
    },
    home: {
      greetingMorning: "Good morning, {name}.",
      greetingAfternoon: "Good afternoon, {name}.",
      greetingEvening: "Good evening, {name}.",
      newPage: "New page",
      pendingTitle: "To publish",
      pendingEmpty: "Everything is published",
      pendingMore: "Show {count} more",
      kindPage: "Page",
      kindScript: "Script",
      review: "Review",
      recentTitle: "What changed",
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
    },
    pages: {
      title: "Pages",
      newPage: "New page",
      searchBy: "Search by",

      nameLabel: "Name",
      folderLabel: "Folder",
      createdAtLabel: "Created At",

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
        editHint: "Click a text or an image to change it",
        editLocked:
          "This part cannot be changed here. Look in Code or in Scripts.",
        textChanged: "Text changed.",
        colors: {
          open: "Colors",
          close: "Close",
          back: "Back to the list",
          hint: "Click any spot to see its colors",
          atPoint: "Colors at this spot",
          nothingAtPoint: "No color from this page's code here.",
          inImage: "Colors inside the image are part of it.",
          swapImage: "Swap image",
          none: "This page has no colors that can be changed here. Look in Code.",
          use: "Use {color}",
          custom: "Another color",
          everywhere: "Change all {count} matches",
          lowContrast: "Hard to read on this background",
          changed: "Color changed",
          undo: "Undo",
          names: {
            text: "Text",
            textButton: "Button or link text",
            textTitle: "Heading text",
            background: "Background",
            backgroundButton: "Button background",
            backgroundPage: "Page background",
            veil: "See-through layer",
            gradient: "Gradient",
            border: "Border",
            shadow: "Shadow",
            icon: "Icon",
          },
        },
      },
      back: "Back to pages",

      empty: "No pages in this folder yet.",
      loading: "Loading pages…",
      error: "Unable to load pages.",
      save: "Save page",
      invalidForm: "Complete the title and folder fields.",
      duplicate: "Duplicate",
      moveToTrash: "Move to trash",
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
      content: "HTML, CSS and JavaScript",
      contentPlaceholder: "Paste or type HTML, CSS and JavaScript here…",
      // Canonical HTML lives in Pages/newPageTemplate — panel only reuses it.
      newPageTemplate: NEW_PAGE_TEMPLATE_EN,
      selectFolder: "Select a folder",
      publishing: {
        ...PUBLISHING_SHARED_EN,
        unpublishDescription:
          "The URL will return 404. The draft and versions are kept.",
        reasonInvalidForm:
          "Complete the name and folder, and keep the content under 2 MiB.",
      },
    },
    media: {
      usedIn: "Used in",
      usedNowhere: "No page uses this file.",
      usedInError: "Could not check where it is used.",
      moreDetails: "More details",
      viewAsGrid: "View as grid",
      viewAsList: "View as list",
      title: "Media",
      upload: "Upload Media",
      uploading: "Uploading…",
      searchPlaceholder: "Search by",
      empty: "No media files match this view.",
      loading: "Loading media…",
      error: "Unable to load media.",
      retry: "Retry",
      selected: "selected",
      delete: "Delete",
      replace: "Replace File",
      convertToWebp: "Convert WebP",
      converting: "Converting…",
      copyLink: "Copy link",
      largeRaster:
        "This raster image is larger than 1 MiB and will be optimized in the background.",
      details: "Details",
      name: "Name",
      alt: "Text for people who can't see the image",
      descriptionLabel: "Description",
      saving: "Saving…",
      size: "Size",
      ready: "Ready",
      processing: "Processing",
      failed: "Failed",
      date: "Date",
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
      moreOptions: "More options",
      dateFormats: "Dates in the panel",
      change: "Change",
      done: "Done",
      versionsKept: "Versions kept",
      versionsKeptValue: "{count} per item",
      cloudflareOn: "Token configured",
      cloudflareOff: "Not configured",
      title: "Settings",
      siteTitle: "Site name",
      tagline: "Tagline",
      seoDescription: "Default description",
      seoDescriptionHelp: "Used on pages without their own description.",
      favicon: "Site Icon",
      faviconNone: "No site icon",
      selectMedia: "Select media",
      clearMedia: "Clear selection",
      url: "Site address",
      urlHelp: "Changing it affects every full link. We ask you to confirm.",
      siteLanguage: "Site Language",
      siteLanguageHelp:
        "Tells browsers and search engines. It does not translate the content.",
      timezone: "Time zone",
      dateFormat: "Date format",
      timeFormat: "Time format",
      weekStartsOn: "Week starts on",
      homePage: "Home page",
      homePageNone: "None",
      notFoundPage: "404 error page",
      notFoundNone: "Default server 404",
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
      indexableHelp: "When off, the whole site asks not to be indexed.",
      allowAiCrawlersHelp:
        "Covers training crawlers such as GPTBot and ClaudeBot. It does not affect connected agents.",
      noResults: "No page found.",
      unsavedOne: "1 unsaved change",
      unsavedMany: "{count} unsaved changes",
      unsavedLeave: "Save or discard before leaving.",
      discard: "Discard",
    },
    splitTests: {
      title: "Split tests",
      newCampaign: "New test",
      defaultDestinationName: "Page 1",
      splitNote:
        "{count} visits, split evenly. Conversions are not measured here.",
      publish: "Activate test",
      unpublish: "Pause test",
      destinationUrl: "Address",
      destinationLabel: "Name",
      destinationRequired: "Fill in the name and the address.",
      addDestination: "Add page",
      editDestination: "Change page",
      removeDestination: "Remove from test",
      pauseDestination: "Pause",
      pausedDestination: "paused",
      activateDestination: "Activate",
      cannotPauseLastActive: "Keep at least one page active",
      moveUp: "Move up",
      moveDown: "Move down",
      copyUrl: "Copy link",
      save: "Save",
      saved: "Saved.",
      searchBy: "Search tests",
      empty: "No tests here yet.",
      loading: "Loading tests…",
      error: "Could not load the tests.",
      retry: "Try again",
      back: "Back to Split tests",
      working: "Working…",
      confirmDeleteDestinationTitle: "Remove this page from the test?",
      confirmDeleteDestinationDescription:
        "The visits it has received stop being counted here. The page itself is not deleted.",
      moveToTrash: "Move to trash",
      confirmBulkTrashTitle: "Move the selected tests to trash?",
      confirmBulkTrashDescription:
        "{count} test(s) leave the list and can be restored later.",
      confirmBulkPermanentTitle: "Permanently delete the selected tests?",
      confirmBulkPermanentDescription:
        "This cannot be undone. The tests and their visit counts are removed forever.",
      confirmTrashTitle: "Move this test to trash?",
      confirmTrashDescription:
        "The test link stops working. If you restore it, it comes back paused.",
      restore: "Restore",
      permanentlyDelete: "Delete permanently",
      confirmPermanentTitle: "Permanently delete this test?",
      confirmPermanentDescription:
        "This cannot be undone. The test and its visit counts are removed forever.",
      cancel: "Cancel",
      close: "Close",
    },
    customCode: {
      onAllPages: "Whole site",
      onOnePage: "On 1 page",
      onSomePages: "On {count} pages",
      title: "Scripts",
      newSnippet: "New script",
      // Canonical HTML lives in CustomCode/newScriptTemplate — panel only reuses it.
      newScriptTemplate: NEW_SCRIPT_TEMPLATE_EN,
      popupTemplate: NEW_POPUP_TEMPLATE_EN,
      location: "Place",
      header: editorCopyEn.zones.HEADER.title,
      bodyStart: editorCopyEn.zones.BODY_START.title,
      bodyEnd: editorCopyEn.zones.BODY_END.title,
      content: "Code",
      scope: "Pages",
      allPages: "Whole site",
      specificPages: "Only some pages",
      selectPages: "Select pages",
      searchPages: "Search pages",
      save: "Save script",
      duplicate: "Duplicate",
      moveToTrash: "Move to trash",
      confirmBulkTrashTitle: "Move selected scripts to trash?",
      confirmBulkTrashDescription:
        "{count} script(s) will leave the active list and can be restored later.",
      confirmBulkPermanentTitle: "Delete selected scripts permanently?",
      confirmBulkPermanentDescription:
        "This permanently removes the selected scripts from the trash.",
      confirmTrashTitle: "Move script to trash?",
      confirmTrashDescription:
        "The script will leave published pages. You can restore it later from Deleted Scripts.",
      restore: "Restore",
      permanentlyDelete: "Delete permanently",
      confirmPermanentTitle: "Permanently delete this script?",
      confirmPermanentDescription:
        "This cannot be undone. The script will be removed forever.",
      created: "Created",
      searchBy: "Search by",
      loadMorePages: "Load more pages",
      pagesLoading: "Loading pages…",
      pagesEmpty: "No pages match this search.",
      pagesError: "Unable to load pages.",
      empty: "No scripts match this view.",
      loading: "Loading scripts…",
      error: "Unable to load scripts.",
      retry: "Retry",
      back: "Back to scripts",
      cancel: "Cancel",
      close: "Close",
      chooseImage: "Choose image",
      selectImage: "Select",
      working: "Working…",
      trigger: "Show",
      triggerNone: "Always",
      triggerSelectorEvent: "When someone uses an element",
      triggerPageLoad: "When the page opens",
      triggerScroll: "When the page is scrolled",
      triggerReferrer: "When coming from an address",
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
      maxDisplaysLabel: "At most (times)",
      displayResetDaysLabel: "Start over after (days)",
      triggerValidationError:
        "Fill in when to show it: the element, or a scroll percentage between 1 and 100.",
      publishing: {
        ...PUBLISHING_SHARED_EN,
        unpublishDescription:
          "The script stops being injected into the site. The draft and versions are kept.",
        reasonInvalidForm: "Complete the name to continue.",
      },
      pageUnavailable: "Page unavailable (deleted or in the trash)",
    },
    users: {
      title: "Team",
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
      createInvite: "Create link",
      inviteCreated: "Invite created",
      copyLink: "Copy link",
      copied: "Copied",
      edit: "Edit person",
      editUser: "Edit person",
      saveUser: "Save changes",
      userSaved: "User updated.",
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
      filter: "Filter",
      filterTitle: "Filter activity",
      removeFilter: "Remove filter: {filter}",
      done: "Done",
      close: "Close",
      title: "Activity log",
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
      title: "Folders",
      all: "All",
      more: "{count} more",
      createSub: "New subfolder",
      options: "Options for folder {name}",
      inside: "Inside",
      noParent: "None, main folder",
      save: "Save",
      move: "Move",
      moveTitle: "Move to folder",
      cancel: "Cancel",
      useColor: "Use color {color}",
      customColor: "Custom color",
      create: "New folder",
      name: "Folder name",
      color: "Folder color",
      rename: "Edit folder",
      delete: "Delete folder",
      reassignTo: "Move contents to",
      reassignHint: "Choose where pages or files from this folder should go.",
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
        location: "Place",
        priority: "Order",
        scope: "Where it runs",
        scopedPages: "Pages",
        trigger: "Show",
        triggerConfig: "Show settings",
        maxDisplays: "At most (times)",
        displayResetDays: "Start over after (days)",
      },
      fieldEmpty: "(empty)",
      noDifference: "Content identical to the draft.",
      restoreAction: "Restore this version to the draft",
      backToEditing: "Back to editing",
      restoreBlockedDirty: "Save or discard your unsaved changes to restore.",
      restoreBlockedIdentical: "This version is identical to the draft.",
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
      revokeHint: "Você pode revogar quando quiser em Configurações, Agentes.",
    },
    mcpConnections: {
      copyFailed: "Não foi possível copiar. Selecione o endereço e copie.",
      connect: "Conectar",
      connectTitle: "Conectar agente",
      done: "Pronto",
      viewPermissions: "Ver permissões",
      viewActivity: "Ver no Registro",
      disconnect: "Desconectar",
      title: "Agentes",
      endpoint: "Endereço para o agente",
      created: "Conectado em",
      lastTokenIssued: "Último acesso emitido",
      active: "Ativo",
      inactive: "Inativo",
      revoking: "Desconectando…",
      empty: "Nenhum agente conectado",
      loading: "Carregando conexões…",
      error: "Não foi possível carregar os agentes.",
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
            "Adicione um conector personalizado com este endereço.",
            "Entre no Kastir e autorize o acesso.",
          ],
        },
        {
          client: "Codex",
          steps: [
            "Abra as configurações de servidores MCP do Codex.",
            "Adicione um servidor do tipo HTTP com este endereço.",
            "Na primeira conexão, entre no Kastir e autorize.",
          ],
        },
        {
          client: "Outro cliente",
          steps: [
            "Procure a opção de servidor MCP remoto.",
            "Use este endereço. A autorização é por OAuth.",
            "Entre no Kastir e autorize o acesso.",
          ],
        },
      ],
      by: "por {name}",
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
      connections: "Agentes",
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
      success: "{count} item(ns) concluído(s).",
      partial: "{ok} concluído(s); {failed} falhou(aram).",
      failed: "Nenhum item foi concluído.",
    },
    backup: {
      makeNow: "Fazer agora",
      more: "Mais opções",
      change: "Mudar",
      autoTitle: "Backup automático",
      autoOn: "A cada {days} dias, às {time}",
      autoOff: "Desligado",
      downloadTitle: "Baixar backup",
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
      historyEmpty: "Nenhum backup ainda.",
      download: "Baixar",
      restore: "Restaurar",
      restoreWorking: "Restaurando…",
      delete: "Excluir backup",
      confirmationLabel: "Digite RESTAURAR para confirmar",
      targetOrigin: "URL de destino",
      replacements: "Substituições de URL",
      jobStatus: "Status do job",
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
      required: "obrigatório",
      mediaPicker: {
        folder: "Pasta",
        allMedia: "Todas as mídias",
        search: "Buscar mídia",
        empty: "Nenhuma mídia encontrada.",
        loading: "Carregando…",
        current: "Imagem atual",
        replacement: "Nova",
        upload: "Enviar do computador",
        uploading: "Enviando…",
        uploadError: "Não foi possível enviar a imagem.",
        swapHint: "Clique para trocar (Alt+Enter)",
        swapped: "Imagem trocada.",
        undo: "Desfazer",
      },
      list: listCopyPtBr,
      editor: editorCopyPtBr,
    },
    shell: {
      brand: "Kastir",
      panel: "Painel",
      switchToLight: "Mudar para tema claro",
      switchToDark: "Mudar para tema escuro",
      profile: "Perfil",
      more: "Mais",
      closeMore: "Fechar menu Mais",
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
      saved: "Nome atualizado.",
      invalidName: "Informe um nome entre 1 e 120 caracteres.",
      updateFailed: "Não foi possível atualizar seu nome.",
      close: "Fechar",
      logout: "Sair",
    },
    footer: {
      version: "Versão",
    },
    home: {
      greetingMorning: "Bom dia, {name}.",
      greetingAfternoon: "Boa tarde, {name}.",
      greetingEvening: "Boa noite, {name}.",
      newPage: "Nova página",
      pendingTitle: "Falta publicar",
      pendingEmpty: "Tudo publicado",
      pendingMore: "Ver mais {count}",
      kindPage: "Página",
      kindScript: "Script",
      review: "Revisar",
      recentTitle: "O que mudou",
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
    },
    pages: {
      title: "Páginas",
      newPage: "Nova página",
      searchBy: "Buscar por",

      nameLabel: "Nome",
      folderLabel: "Pasta",
      createdAtLabel: "Criado em",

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
        editHint: "Clique num texto ou numa imagem para trocar",
        editLocked:
          "Esta parte não se troca por aqui. Procure no Código ou em Scripts.",
        textChanged: "Texto trocado.",
        colors: {
          open: "Cores",
          close: "Fechar",
          back: "Voltar para a lista",
          hint: "Clique em qualquer ponto para ver as cores dele",
          atPoint: "Cores deste ponto",
          nothingAtPoint: "Nenhuma cor do código da página neste ponto.",
          inImage: "As cores de dentro da imagem fazem parte dela.",
          swapImage: "Trocar imagem",
          none: "Esta página não tem cores que se trocam por aqui. Procure no Código.",
          use: "Usar {color}",
          custom: "Outra cor",
          everywhere: "Trocar nos {count} lugares iguais",
          lowContrast: "Texto difícil de ler neste fundo",
          changed: "Cor trocada",
          undo: "Desfazer",
          names: {
            text: "Texto",
            textButton: "Texto do botão ou link",
            textTitle: "Texto do título",
            background: "Fundo",
            backgroundButton: "Fundo do botão",
            backgroundPage: "Fundo da página",
            veil: "Película transparente",
            gradient: "Degradê",
            border: "Borda",
            shadow: "Sombra",
            icon: "Ícone",
          },
        },
      },
      back: "Voltar para páginas",

      empty: "Ainda não há páginas nesta pasta.",
      loading: "Carregando páginas…",
      error: "Não foi possível carregar as páginas.",
      save: "Salvar página",
      invalidForm: "Preencha os campos de título e pasta.",
      duplicate: "Duplicar",
      moveToTrash: "Mover para lixeira",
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
      content: "HTML, CSS e JavaScript",
      contentPlaceholder: "Cole ou digite HTML, CSS e JavaScript aqui…",
      // Canonical HTML lives in Pages/newPageTemplate — panel only reuses it.
      newPageTemplate: NEW_PAGE_TEMPLATE_PT_BR,
      selectFolder: "Selecione uma pasta",
      publishing: {
        ...PUBLISHING_SHARED_PT_BR,
        unpublishDescription:
          "A URL passa a dar 404. O rascunho e as versões ficam.",
        reasonInvalidForm:
          "Preencha o nome e a pasta e mantenha o conteúdo abaixo de 2 MiB.",
      },
    },
    media: {
      usedIn: "Aparece em",
      usedNowhere: "Nenhuma página usa este arquivo.",
      usedInError: "Não foi possível verificar onde é usado.",
      moreDetails: "Mais detalhes",
      viewAsGrid: "Ver em grade",
      viewAsList: "Ver em lista",
      title: "Mídia",
      upload: "Enviar mídia",
      uploading: "Enviando…",
      searchPlaceholder: "Buscar por",
      empty: "Nenhum arquivo de mídia corresponde a esta visão.",
      loading: "Carregando mídia…",
      error: "Não foi possível carregar a mídia.",
      retry: "Tentar novamente",
      selected: "selecionado(s)",
      delete: "Excluir",
      replace: "Substituir arquivo",
      convertToWebp: "Convert WebP",
      converting: "Convertendo…",
      copyLink: "Copiar link",
      largeRaster:
        "Esta imagem raster é maior que 1 MiB e será otimizada em segundo plano.",
      details: "Detalhes",
      name: "Nome",
      alt: "Texto para quem não vê a imagem",
      descriptionLabel: "Descrição",
      saving: "Salvando…",
      size: "Tamanho",
      ready: "Pronta",
      processing: "Processando",
      failed: "Falhou",
      date: "Data",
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
      moreOptions: "Mais opções",
      dateFormats: "Datas no painel",
      change: "Mudar",
      done: "Pronto",
      versionsKept: "Versões guardadas",
      versionsKeptValue: "{count} por item",
      cloudflareOn: "Token configurado",
      cloudflareOff: "Não configurado",
      title: "Configurações",
      siteTitle: "Nome do site",
      tagline: "Frase curta",
      seoDescription: "Descrição padrão",
      seoDescriptionHelp: "Usada nas páginas que não têm descrição própria.",
      favicon: "Ícone do site",
      faviconNone: "Sem ícone do site",
      selectMedia: "Selecionar mídia",
      clearMedia: "Limpar seleção",
      url: "Endereço do site",
      urlHelp: "Mudar afeta todos os links completos. Pedimos confirmação.",
      siteLanguage: "Idioma do site publicado",
      siteLanguageHelp:
        "Avisa navegadores e buscadores. Não traduz o conteúdo.",
      timezone: "Fuso horário",
      dateFormat: "Formato de data",
      timeFormat: "Formato de hora",
      weekStartsOn: "Semana começa em",
      homePage: "Página inicial",
      homePageNone: "Nenhuma",
      notFoundPage: 'Página de "não encontrado"',
      notFoundNone: "404 padrão do servidor",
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
      indexableHelp: "Desligado, o site inteiro pede para não ser indexado.",
      allowAiCrawlersHelp:
        "Vale para treinamento, como GPTBot e ClaudeBot. Não afeta os agentes conectados.",
      noResults: "Nenhuma página encontrada.",
      unsavedOne: "1 mudança não salva",
      unsavedMany: "{count} mudanças não salvas",
      unsavedLeave: "Salve ou descarte antes de sair.",
      discard: "Descartar",
    },
    splitTests: {
      title: "Split tests",
      newCampaign: "Novo teste",
      defaultDestinationName: "Página 1",
      splitNote:
        "{count} acessos, divididos por igual. Conversões não são medidas aqui.",
      publish: "Ativar teste",
      unpublish: "Pausar teste",
      destinationUrl: "Endereço",
      destinationLabel: "Nome",
      destinationRequired: "Preencha o nome e o endereço.",
      addDestination: "Adicionar página",
      editDestination: "Mudar página",
      removeDestination: "Remover do teste",
      pauseDestination: "Pausar",
      pausedDestination: "pausada",
      activateDestination: "Ativar",
      cannotPauseLastActive: "Deixe pelo menos uma página ativa",
      moveUp: "Mover para cima",
      moveDown: "Mover para baixo",
      copyUrl: "Copiar link",
      save: "Salvar",
      saved: "Salvo.",
      searchBy: "Buscar testes",
      empty: "Nenhum teste por aqui ainda.",
      loading: "Carregando testes…",
      error: "Não foi possível carregar os testes.",
      retry: "Tentar novamente",
      back: "Voltar para Split tests",
      working: "Processando…",
      confirmDeleteDestinationTitle: "Remover esta página do teste?",
      confirmDeleteDestinationDescription:
        "Os acessos que ela recebeu deixam de ser contados aqui. A página em si não é excluída.",
      moveToTrash: "Mover para lixeira",
      confirmBulkTrashTitle: "Mover os testes selecionados para a lixeira?",
      confirmBulkTrashDescription:
        "{count} teste(s) sairão da lista e poderão ser restaurados depois.",
      confirmBulkPermanentTitle:
        "Excluir os testes selecionados permanentemente?",
      confirmBulkPermanentDescription:
        "Isso não pode ser desfeito. Os testes e as contagens de acesso são removidos para sempre.",
      confirmTrashTitle: "Mover este teste para a lixeira?",
      confirmTrashDescription:
        "O link do teste para de funcionar. Se for restaurado, ele volta pausado.",
      restore: "Restaurar",
      permanentlyDelete: "Excluir permanentemente",
      confirmPermanentTitle: "Excluir este teste permanentemente?",
      confirmPermanentDescription:
        "Isso não pode ser desfeito. O teste e as contagens de acesso são removidos para sempre.",
      cancel: "Cancelar",
      close: "Fechar",
    },
    customCode: {
      onAllPages: "No site todo",
      onOnePage: "Em 1 página",
      onSomePages: "Em {count} páginas",
      title: "Scripts",
      newSnippet: "Novo script",
      // Canonical HTML lives in CustomCode/newScriptTemplate — panel only reuses it.
      newScriptTemplate: NEW_SCRIPT_TEMPLATE_PT_BR,
      popupTemplate: NEW_POPUP_TEMPLATE_PT_BR,
      location: "Lugar",
      header: editorCopyPtBr.zones.HEADER.title,
      bodyStart: editorCopyPtBr.zones.BODY_START.title,
      bodyEnd: editorCopyPtBr.zones.BODY_END.title,
      content: "Código",
      scope: "Páginas",
      allPages: "No site todo",
      specificPages: "Só em algumas páginas",
      selectPages: "Selecionar páginas",
      searchPages: "Buscar páginas",
      save: "Salvar script",
      duplicate: "Duplicar",
      moveToTrash: "Mover para lixeira",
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
      restore: "Restaurar",
      permanentlyDelete: "Excluir permanentemente",
      confirmPermanentTitle: "Excluir este script permanentemente?",
      confirmPermanentDescription:
        "Isso não pode ser desfeito. O script será removido para sempre.",
      created: "Criado",
      searchBy: "Buscar por",
      loadMorePages: "Carregar mais páginas",
      pagesLoading: "Carregando páginas…",
      pagesEmpty: "Nenhuma página corresponde a esta busca.",
      pagesError: "Não foi possível carregar as páginas.",
      empty: "Nenhum script corresponde a esta visão.",
      loading: "Carregando scripts…",
      error: "Não foi possível carregar os scripts.",
      retry: "Tentar novamente",
      back: "Voltar para scripts",
      cancel: "Cancelar",
      close: "Fechar",
      chooseImage: "Escolher imagem",
      selectImage: "Selecionar",
      working: "Processando…",
      // "/" e "MiB" valem nos dois idiomas; a chave existe para o texto acompanhar o dicionário.
      trigger: "Mostrar",
      triggerNone: "Sempre",
      triggerSelectorEvent: "Ao usar um elemento da página",
      triggerPageLoad: "Ao abrir a página",
      triggerScroll: "Ao rolar a página",
      triggerReferrer: "Ao vir de um endereço",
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
      maxDisplaysLabel: "No máximo (vezes)",
      displayResetDaysLabel: "Recomeçar após (dias)",
      triggerValidationError:
        "Preencha quando mostrar: o elemento, ou uma porcentagem de rolagem entre 1 e 100.",
      publishing: {
        ...PUBLISHING_SHARED_PT_BR,
        unpublishDescription:
          "O script deixa de ser injetado no site. O rascunho e as versões ficam.",
        reasonInvalidForm: "Preencha o nome para continuar.",
      },
      pageUnavailable: "Página indisponível (excluída ou na lixeira)",
    },
    users: {
      title: "Equipe",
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
      createInvite: "Criar link",
      inviteCreated: "Convite criado",
      copyLink: "Copiar link",
      copied: "Copiado",
      edit: "Editar pessoa",
      editUser: "Editar pessoa",
      saveUser: "Salvar alterações",
      userSaved: "Usuário atualizado.",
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
      masterHelp: "Dono da instalação. Só muda pelas variáveis do servidor.",
      roleAdminHelp:
        "Faz tudo, menos alterar o Master e outros administradores.",
      roleEditorHelp:
        "Cuida de páginas, mídia, scripts e testes. Não vê equipe, registro nem configurações.",
      removed: "Pessoa removida da equipe.",
      roleChanged: "Papel alterado.",
    },
    logs: {
      filter: "Filtrar",
      filterTitle: "Filtrar registro",
      removeFilter: "Remover filtro: {filter}",
      done: "Pronto",
      close: "Fechar",
      title: "Registro",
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
      title: "Pastas",
      all: "Todas",
      more: "Mais {count}",
      createSub: "Nova subpasta",
      options: "Opções da pasta {name}",
      inside: "Dentro de",
      noParent: "Nenhuma, pasta principal",
      save: "Salvar",
      move: "Mover",
      moveTitle: "Mover para pasta",
      cancel: "Cancelar",
      useColor: "Usar a cor {color}",
      customColor: "Outra cor",
      create: "Nova pasta",
      name: "Nome da pasta",
      color: "Cor da pasta",
      rename: "Editar pasta",
      delete: "Excluir pasta",
      reassignTo: "Mover conteúdo para",
      reassignHint: "Escolha para onde vão as páginas ou arquivos desta pasta.",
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
        location: "Lugar",
        priority: "Ordem",
        scope: "Onde roda",
        scopedPages: "Páginas",
        trigger: "Mostrar",
        triggerConfig: "Detalhes de quando mostrar",
        maxDisplays: "No máximo (vezes)",
        displayResetDays: "Recomeçar após (dias)",
      },
      fieldEmpty: "(vazio)",
      noDifference: "Conteúdo idêntico ao rascunho.",
      restoreAction: "Restaurar esta versão no rascunho",
      backToEditing: "Voltar a editar",
      restoreBlockedDirty:
        "Salve ou descarte as alterações não salvas para restaurar.",
      restoreBlockedIdentical: "Esta versão é idêntica ao rascunho.",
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
      undone: "Restauração desfeita.",
    },
  },
};

export function getPanelDictionary(language: string): PanelDictionary {
  return dictionaries[language] ?? dictionaries.en;
}
