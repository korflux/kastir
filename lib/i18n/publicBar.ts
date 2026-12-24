export const PUBLIC_BAR_LOCALES = ["en", "pt-BR"] as const;

export type PublicBarLocale = (typeof PUBLIC_BAR_LOCALES)[number];

export type PublicBarLabels = {
  panel: string;
  pages: string;
  media: string;
  scripts: string;
  splitTests: string;
  users: string;
  settings: string;
  tools: string;
  editPage: string;
  screenSize: string;
  chooseScreenSize: string;
  computer: string;
  tablet: string;
  phone: string;
  more: string;
  moveSide: string;
  collapse: string;
  expand: string;
  logout: string;
  notifications: string;
  notificationsEmpty: string;
  notificationsLoading: string;
  notificationsError: string;
  notificationsRetry: string;
  notificationsBack: string;
  roles: Record<"MASTER" | "ADMIN" | "EDITOR", string>;
};

/**
 * Canonical copy for the floating buttons on the published site.
 * `public-scripts/admin-bar.ts` keeps an identical inlined copy so the browser
 * bundle has zero runtime imports — `tests/admin-bar-render.test.ts` asserts parity.
 */
export const publicBarLabels: Record<PublicBarLocale, PublicBarLabels> = {
  en: {
    panel: "Panel",
    pages: "Pages",
    media: "Media",
    scripts: "Scripts",
    splitTests: "Split tests",
    users: "Users",
    settings: "Settings",
    tools: "Kastir tools",
    editPage: "Edit this page",
    screenSize: "Screen size",
    chooseScreenSize: "Choose screen size",
    computer: "Computer",
    tablet: "Tablet",
    phone: "Phone",
    more: "More",
    moveSide: "Move to the other side",
    collapse: "Collapse buttons",
    expand: "Show buttons",
    logout: "Log out",
    notifications: "Notifications",
    notificationsEmpty: "You have no notifications.",
    notificationsLoading: "Loading notifications…",
    notificationsError: "Unable to load notifications.",
    notificationsRetry: "Try again",
    notificationsBack: "Back",
    roles: {
      MASTER: "Master",
      ADMIN: "Administrator",
      EDITOR: "Editor",
    },
  },
  "pt-BR": {
    panel: "Painel",
    pages: "Páginas",
    media: "Mídia",
    scripts: "Scripts",
    splitTests: "Split tests",
    users: "Equipe",
    settings: "Configurações",
    tools: "Ferramentas do Kastir",
    editPage: "Editar esta página",
    screenSize: "Tamanho de tela",
    chooseScreenSize: "Escolher tamanho de tela",
    computer: "Computador",
    tablet: "Tablet",
    phone: "Celular",
    more: "Mais",
    moveSide: "Mover para o outro lado",
    collapse: "Recolher botões",
    expand: "Mostrar botões",
    logout: "Sair",
    notifications: "Notificações",
    notificationsEmpty: "Você não tem notificações.",
    notificationsLoading: "Carregando notificações…",
    notificationsError: "Não foi possível carregar as notificações.",
    notificationsRetry: "Tentar novamente",
    notificationsBack: "Voltar",
    roles: {
      MASTER: "Master",
      ADMIN: "Administrador",
      EDITOR: "Editor",
    },
  },
};

export function normalizePublicBarLocale(value: unknown): PublicBarLocale {
  return value === "pt-BR" ? "pt-BR" : "en";
}
