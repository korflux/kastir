/**
 * Botões flutuantes do Kastir no site publicado, só para quem está logado: Editar, Tamanho de
 * tela, Painel e Mais. Arrastam para a esquerda ou a direita e lembram o lugar neste navegador.
 *
 * Fluxo: depois do `load` da página, `loadSession` pergunta quem está logado; sem sessão, nada é
 * desenhado. Com sessão, `mountAdminBar` monta tudo num Shadow DOM, para que o CSS da página (que
 * é da pessoa, não do Kastir) não alcance os botões e o deles não alcance a página.
 *
 * O arquivo vira um script sem módulos (`scripts/build-public-scripts.mjs`): não pode importar
 * nada. O nome "admin bar" continua em arquivo, rota e marcador porque páginas já publicadas
 * apontam para eles.
 */
type PublicBarLocale = "en" | "pt-BR";
type PublicBarRole = "MASTER" | "ADMIN" | "EDITOR";

export type PublicBarUser = {
  id: string;
  name: string;
  role: PublicBarRole;
};

type PublicBarLabels = {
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
  roles: Record<PublicBarRole, string>;
};

/**
 * Inlined copy of `lib/i18n/publicBar.ts` labels — keep identical.
 * The browser bundle must not import app modules; parity is asserted in tests.
 */
export const publicScriptBarLabels: Record<PublicBarLocale, PublicBarLabels> = {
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

const labels = publicScriptBarLabels;

/** Lucide paths inlined — published bundle cannot import lucide-react. */
// No xmlns — avoids false positives in "no external http links" assertions.
function svgIcon(paths: string): string {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

const ICONS = {
  fileText: svgIcon(
    '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  ),
  image: svgIcon(
    '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  ),
  code2: svgIcon(
    '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
  ),
  gitBranch: svgIcon(
    '<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  ),
  users: svgIcon(
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  ),
  settings: svgIcon(
    '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  ),
  penLine: svgIcon(
    '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  ),
  bell: svgIcon(
    '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  ),
  more: svgIcon(
    '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  ),
  computer: svgIcon(
    '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>',
  ),
  tablet: svgIcon(
    '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M12 18h.01"/>',
  ),
  phone: svgIcon(
    '<rect width="12" height="20" x="6" y="2" rx="2"/><path d="M12 18h.01"/>',
  ),
  swap: svgIcon(
    '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  ),
  collapse: svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  back: svgIcon('<path d="m15 18-6-6 6-6"/>'),
  logout: svgIcon(
    '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  ),
};

/** Símbolo da marca, com a perna em verde (mesmos traços do logotipo em `public/admin-brand/`). */
const SYMBOL =
  '<svg class="symbol" viewBox="0 0 100 120" aria-hidden="true"><path fill="currentColor" d="M0 0H26V120H0Z M26 48 62 0H96L26 93.33Z"/><path fill="#2ce36b" d="M38.75 86.33 55.75 63.67 98 120H64Z"/></svg>';

type NavKey =
  "pages" | "media" | "scripts" | "splitTests" | "users" | "settings";

/** Atalhos do menu Mais. O servidor confere o papel de novo em cada tela. */
const NAV_ITEMS: Array<{
  key: NavKey;
  href: string;
  icon: string;
  roles?: readonly PublicBarRole[];
}> = [
  { key: "pages", href: "/admin/pages", icon: ICONS.fileText },
  { key: "media", href: "/admin/media", icon: ICONS.image },
  { key: "scripts", href: "/admin/custom-code", icon: ICONS.code2 },
  { key: "splitTests", href: "/admin/split-tests", icon: ICONS.gitBranch },
  {
    key: "users",
    href: "/admin/users",
    icon: ICONS.users,
    roles: ["MASTER", "ADMIN"],
  },
  { key: "settings", href: "/admin/settings", icon: ICONS.settings },
];

/** Larguras simuladas; as mesmas da prévia do painel. Computador é a própria página. */
const DEVICES = ["computer", "tablet", "phone"] as const;
type Device = (typeof DEVICES)[number];
const DEVICE_WIDTH: Record<Exclude<Device, "computer">, number> = {
  tablet: 768,
  phone: 390,
};

/**
 * Estilo dentro do Shadow DOM. As cores não seguem tema: escuro com borda clara se destaca sobre
 * qualquer página. Em telas estreitas o botão de tamanho some, porque não há largura a simular.
 */
const BAR_CSS = `
:host{all:initial}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
.dock,.menu,.stage{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;line-height:1.4;color:#f1f4f0}
button,a{font:inherit;color:inherit;text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
:focus-visible{outline:2px solid #2ce36b;outline-offset:2px}
.icon{display:block;width:16px;height:16px;flex:none}
.symbol{display:block;width:13px;height:16px}
.dock{position:fixed;z-index:2147483000;display:flex;flex-direction:column;align-items:center;gap:7px;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}
.dock[data-side=left]{left:16px}.dock[data-side=right]{right:16px}
.dock.dragging,.dock.dragging *{cursor:grabbing}
.slot{position:relative;display:grid;place-items:center}
.ball{position:relative;display:grid;place-items:center;width:34px;height:34px;padding:0;border-radius:50%;background:#111311;border:1px solid #4a524c;box-shadow:0 4px 12px #0005}
.ball:hover{border-color:#f1f4f0}
.ball.main{width:42px;height:42px;background:#f1f4f0;color:#0a0b0a;border-color:#0a0b0a33}
.ball.main .icon{width:19px;height:19px}
.tip{position:absolute;padding:4px 10px;border-radius:7px;background:#111311;border:1px solid #4a524c;font-size:13px;font-weight:500;white-space:nowrap;opacity:0;pointer-events:none}
[data-side=left] .tip{left:calc(100% + 8px)}[data-side=right] .tip{right:calc(100% + 8px)}
.dock:not(.dragging) .ball:not([aria-expanded=true]):hover~.tip,.ball:focus-visible~.tip{opacity:1}
/* O recuo é interno para o mouse não sair das opções no caminho até elas. */
.sizes{position:absolute;top:50%;transform:translateY(-50%);visibility:hidden}
[data-side=left] .sizes{left:100%;padding-left:8px}[data-side=right] .sizes{right:100%;padding-right:8px}
.dock:not(.dragging) .slot:hover .sizes,.slot:has(:focus-visible) .sizes{visibility:visible}
.sizes>div{display:flex;gap:2px;padding:3px;border-radius:99px;background:#111311;border:1px solid #4a524c;box-shadow:0 4px 12px #0005}
.sizes button{display:grid;place-items:center;width:34px;height:30px;padding:0;border:0;border-radius:99px;background:transparent;color:#b9c0ba}
.sizes button:hover{background:#232724;color:#f1f4f0}
.sizes button[aria-pressed=true]{background:#f1f4f0;color:#0a0b0a}
.menu{position:fixed;z-index:2147483001;width:236px;max-height:calc(100vh - 24px);overflow-y:auto;padding:5px;border-radius:12px;background:#111311;border:1px solid #4a524c;box-shadow:0 12px 32px #0007}
.who{padding:7px 9px;overflow-wrap:anywhere}.who strong{display:block;font-weight:600}.who span,.status{color:#b9c0ba;font-size:13px}
.item{display:flex;align-items:center;gap:10px;width:100%;min-height:34px;padding:6px 9px;border:0;border-radius:8px;background:transparent;text-align:left}
.item:hover{background:#232724}
.count{margin-left:auto;padding:0 7px;border-radius:99px;background:#2ce36b;color:#0a0b0a;font-size:12px;font-weight:600}
.line{height:1px;margin:5px 0;background:#2f3530}
.status{padding:14px 9px;text-align:center}
.notice{overflow-wrap:anywhere}.notice[data-unread=true]::after{content:"";width:8px;height:8px;margin-left:auto;border-radius:50%;background:#2ce36b;flex:none}
.stage{position:fixed;inset:0;z-index:2147482999;display:flex;justify-content:center;background:#1a1d1a}
.stage iframe{display:block;height:100%;max-width:100%;border:0;background:#fff}
@media(max-width:800px){.slot.device{display:none}}
@media(pointer:coarse){.ball{width:40px;height:40px}.ball.main{width:46px;height:46px}.sizes button{width:44px;height:38px}.item{min-height:44px}}
@media(prefers-reduced-motion:no-preference){.tip{transition:opacity .12s}}
@media print{.dock,.menu,.stage{display:none}}
`;

const STORAGE_KEY = "kastir:site-tools";

/** Onde os botões ficam: lado, altura (0 no topo, 1 embaixo) e se estão recolhidos. */
type Placement = { side: "left" | "right"; y: number; collapsed: boolean };

/** Lê o lugar salvo. A página divide o mesmo armazenamento, então cada campo é conferido. */
function readPlacement(windowRef: Window): Placement {
  let saved: Partial<Placement> = {};
  try {
    saved =
      (JSON.parse(
        windowRef.localStorage.getItem(STORAGE_KEY) ?? "{}",
      ) as Partial<Placement> | null) ?? {};
  } catch {
    // Armazenamento bloqueado ou valor corrompido: vale o lugar padrão.
  }
  return {
    side: saved.side === "right" ? "right" : "left",
    y:
      typeof saved.y === "number" && Number.isFinite(saved.y)
        ? Math.min(1, Math.max(0, saved.y))
        : 0.62,
    collapsed: saved.collapsed === true,
  };
}

function savePlacement(windowRef: Window, placement: Placement): void {
  try {
    windowRef.localStorage.setItem(STORAGE_KEY, JSON.stringify(placement));
  } catch {
    // Navegação privada: os botões funcionam, só não lembram o lugar.
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function localeFor(value: unknown): PublicBarLocale {
  return value === "pt-BR" ? "pt-BR" : "en";
}

function roleFor(value: unknown): value is PublicBarRole {
  return value === "MASTER" || value === "ADMIN" || value === "EDITOR";
}

function isPublicBarUser(value: unknown): value is PublicBarUser {
  if (!value || typeof value !== "object") return false;
  const user = value as Partial<PublicBarUser>;
  return (
    typeof user.id === "string" &&
    user.id.length > 0 &&
    typeof user.name === "string" &&
    typeof user.role === "string" &&
    roleFor(user.role)
  );
}

function internalEditPath(pageId: string): string {
  return `/admin/pages/${encodeURIComponent(pageId)}`;
}

/** Linha do menu: link quando leva a uma tela, botão quando age aqui. */
function menuItemHtml(
  icon: string,
  label: string,
  target: { href: string } | { action: string },
): string {
  const content = `${icon}<span>${escapeHtml(label)}</span>`;
  return "href" in target
    ? `<a class="item" href="${escapeHtml(target.href)}">${content}</a>`
    : `<button type="button" class="item" data-action="${target.action}">${content}</button>`;
}

/**
 * Marcação completa, com todo dado escapado. É a única fonte: `mountAdminBar` usa este mesmo
 * texto. Sem `pageId` (página de instalação) não há o que editar, e Painel vira o principal.
 */
export function renderBarHtml(
  user: PublicBarUser,
  pageId: string,
  locale: PublicBarLocale = "en",
): string {
  const copy = labels[localeFor(locale)];
  const ball = (tag: string, label: string, content: string, slot = "") =>
    `<div class="slot ${slot}"><${tag} aria-label="${escapeHtml(label)}">${content}</${tag.split(" ")[0]}><span class="tip" aria-hidden="true">${escapeHtml(label)}</span></div>`;
  const hasPage = pageId.trim().length > 0;
  const edit = hasPage
    ? ball(
        `a class="ball main" draggable="false" href="${escapeHtml(internalEditPath(pageId))}"`,
        copy.editPage,
        ICONS.penLine,
      )
    : "";
  const sizes = `<div class="slot device"><button type="button" class="ball" data-action="rotate">${ICONS.computer}</button><div class="sizes"><div role="group" aria-label="${escapeHtml(copy.chooseScreenSize)}">${DEVICES.map(
    (device) =>
      `<button type="button" data-device="${device}" aria-pressed="${device === "computer"}" aria-label="${escapeHtml(copy[device])}" title="${escapeHtml(copy[device])}">${ICONS[device]}</button>`,
  ).join("")}</div></div></div>`;
  const nav = NAV_ITEMS.filter(
    (item) =>
      !item.roles || item.roles.some((allowed) => allowed === user.role),
  )
    .map((item) => menuItemHtml(item.icon, copy[item.key], { href: item.href }))
    .join("");

  return `<style>${BAR_CSS}</style><div class="stage" hidden></div><div class="dock" data-side="left" role="toolbar" aria-orientation="vertical" aria-label="${escapeHtml(copy.tools)}"><div class="tools" style="display:contents">${edit}${sizes}${ball(
    `a class="ball${hasPage ? "" : " main"}" draggable="false" href="/admin"`,
    copy.panel,
    SYMBOL,
  )}${ball(
    'button type="button" class="ball" data-action="more" aria-expanded="false" aria-controls="menu"',
    copy.more,
    ICONS.more,
  )}</div><div class="collapsed" hidden>${ball(
    'button type="button" class="ball" data-action="expand"',
    copy.expand,
    SYMBOL,
  )}</div></div><div class="menu" id="menu" hidden><div class="main-view"><div class="who"><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(copy.roles[user.role])}</span></div><div class="line"></div>${menuItemHtml(ICONS.bell, copy.notifications, { action: "notifications" })}${nav}<div class="line"></div>${menuItemHtml(ICONS.swap, copy.moveSide, { action: "move" })}${menuItemHtml(ICONS.collapse, copy.collapse, { action: "collapse" })}<div class="line"></div>${menuItemHtml(ICONS.logout, copy.logout, { action: "logout" })}</div><div class="notifications-view" hidden>${menuItemHtml(ICONS.back, copy.notificationsBack, { action: "back" })}<div class="line"></div><div class="list" aria-live="polite"></div></div></div>`;
}

type NotifItem = {
  id: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

/**
 * Simula uma largura abrindo a própria página num quadro por cima dela: assim as regras de tela
 * da página valem de verdade. Voltar a computador remove o quadro. Dentro dele o script não
 * monta botões (ver o fim do arquivo).
 */
function showDevice(
  stage: HTMLElement,
  device: Device,
  title: string,
  documentRef: Document,
  windowRef: Window,
): void {
  stage.hidden = device === "computer";
  documentRef.documentElement.style.overflow =
    device === "computer" ? "" : "hidden";
  if (device === "computer") {
    stage.replaceChildren();
    return;
  }
  let frame = stage.querySelector("iframe");
  if (!frame) {
    frame = documentRef.createElement("iframe");
    frame.src = windowRef.location.href;
    stage.append(frame);
  }
  frame.title = title;
  frame.style.width = `${DEVICE_WIDTH[device]}px`;
}

/**
 * Arrastar o grupo. Só depois de 6 px conta como arrasto, para um clique tremido continuar clique;
 * soltar gruda no lado mais próximo. O clique que o navegador dispara ao soltar é descartado.
 */
function enableDrag(
  dock: HTMLElement,
  windowRef: Window,
  onDrop: (side: Placement["side"], y: number) => void,
  onStart: () => void,
): void {
  let start: { x: number; y: number; left: number; top: number } | null = null;
  let dragged = false;

  const move = (event: PointerEvent) => {
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!dragged) {
      if (Math.hypot(dx, dy) < 6) return;
      dragged = true;
      // Sem captura, o ponteiro se perde ao passar sobre o quadro de tamanho de tela.
      dock.setPointerCapture(event.pointerId);
      dock.classList.add("dragging");
      onStart();
    }
    dock.style.right = "auto";
    dock.style.left = `${start.left + dx}px`;
    dock.style.top = `${start.top + dy}px`;
  };
  const end = () => {
    windowRef.removeEventListener("pointermove", move);
    windowRef.removeEventListener("pointerup", end);
    windowRef.removeEventListener("pointercancel", end);
    start = null;
    if (!dragged) return;
    const box = dock.getBoundingClientRect();
    dock.classList.remove("dragging");
    dock.style.left = "";
    dock.style.right = "";
    onDrop(
      box.left + box.width / 2 < windowRef.innerWidth / 2 ? "left" : "right",
      Math.min(
        1,
        Math.max(0, box.top / Math.max(1, windowRef.innerHeight - box.height)),
      ),
    );
    // O clique vem logo depois do pointerup; passado ele, cliques voltam a valer.
    windowRef.setTimeout(() => (dragged = false), 0);
  };

  dock.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const box = dock.getBoundingClientRect();
    start = {
      x: event.clientX,
      y: event.clientY,
      left: box.left,
      top: box.top,
    };
    windowRef.addEventListener("pointermove", move);
    windowRef.addEventListener("pointerup", end);
    windowRef.addEventListener("pointercancel", end);
  });
  dock.addEventListener(
    "click",
    (event) => {
      if (!dragged) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
}

/** Monta os botões na página e liga as ações. Chamar de novo devolve os que já existem. */
export function mountAdminBar(
  user: PublicBarUser,
  pageId: string,
  locale: PublicBarLocale,
  documentRef: Document,
  windowRef: Window,
): HTMLElement {
  const existing = documentRef.getElementById("kastir-admin-bar");
  if (existing) return existing;

  const copy = labels[localeFor(locale)];
  const host = documentRef.createElement("div");
  host.id = "kastir-admin-bar";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = renderBarHtml(user, pageId, locale);
  // Em <html>, e não no <body>: um `transform` no body prenderia o `position:fixed` a ele.
  documentRef.documentElement.append(host);

  const find = <T extends HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!;
  const dock = find(".dock");
  const menu = find(".menu");
  const stage = find(".stage");
  const moreButton = find('[data-action="more"]');
  const deviceButton = find('[data-action="rotate"]');
  const list = find(".list");
  const placement = readPlacement(windowRef);
  let device: Device = "computer";

  /** Aplica lado, altura e recolhido, sempre dentro da janela. */
  const place = () => {
    dock.dataset.side = placement.side;
    find(".tools").hidden = placement.collapsed;
    find(".collapsed").hidden = !placement.collapsed;
    const room = windowRef.innerHeight - dock.offsetHeight;
    dock.style.top = `${Math.max(12, Math.min(room - 12, placement.y * room))}px`;
  };

  const setDevice = (next: Device) => {
    device = next;
    const label = `${copy.screenSize}: ${copy[next]}`;
    deviceButton.innerHTML = ICONS[next];
    deviceButton.setAttribute("aria-label", label);
    for (const option of root.querySelectorAll<HTMLElement>("[data-device]")) {
      option.setAttribute(
        "aria-pressed",
        String(option.dataset.device === next),
      );
    }
    showDevice(stage, next, label, documentRef, windowRef);
  };

  /** Troca entre o menu e a lista de notificações, no mesmo quadro. */
  const showNotifications = (visible: boolean) => {
    find(".main-view").hidden = visible;
    find(".notifications-view").hidden = !visible;
  };

  const closeMenu = (restoreFocus = false) => {
    if (menu.hidden) return;
    menu.hidden = true;
    moreButton.setAttribute("aria-expanded", "false");
    if (restoreFocus) moreButton.focus();
  };

  const openMenu = () => {
    showNotifications(false);
    menu.hidden = false;
    moreButton.setAttribute("aria-expanded", "true");
    const button = moreButton.getBoundingClientRect();
    const limitX = windowRef.innerWidth - menu.offsetWidth - 12;
    const limitY = windowRef.innerHeight - menu.offsetHeight - 12;
    const left =
      placement.side === "left"
        ? button.right + 10
        : button.left - 10 - menu.offsetWidth;
    menu.style.left = `${Math.max(12, Math.min(limitX, left))}px`;
    menu.style.top = `${Math.max(12, Math.min(limitY, button.bottom - menu.offsetHeight))}px`;
    void loadNotifications();
  };

  const setCount = (count: number) => {
    const item = find('[data-action="notifications"]');
    item.querySelector(".count")?.remove();
    if (count <= 0) return;
    const badge = documentRef.createElement("span");
    badge.className = "count";
    badge.textContent = count > 99 ? "99+" : String(count);
    item.append(badge);
  };

  const showStatus = (text: string, retry = false) => {
    const status = documentRef.createElement("div");
    status.className = "status";
    status.textContent = text;
    list.replaceChildren(status);
    if (!retry) return;
    const button = documentRef.createElement("button");
    button.type = "button";
    button.className = "item";
    button.dataset.action = "retry";
    button.textContent = copy.notificationsRetry;
    list.append(button);
  };

  /** Marca como lida e segue o link, só quando ele é interno. */
  const openNotification = async (item: NotifItem, row: HTMLElement) => {
    if (!item.readAt) {
      try {
        const response = await windowRef.fetch(
          `/api/admin/notifications/${encodeURIComponent(item.id)}/read`,
          { method: "POST", credentials: "include", cache: "no-store" },
        );
        if (response.ok) {
          const payload = (await response.json()) as { unreadCount?: number };
          item.readAt = new Date().toISOString();
          row.dataset.unread = "false";
          if (typeof payload.unreadCount === "number")
            setCount(payload.unreadCount);
        }
      } catch {
        // Falha ao marcar como lida não impede abrir o link.
      }
    }
    if (item.link && item.link.startsWith("/") && !/^\/[/\\]/.test(item.link)) {
      windowRef.location.assign(item.link);
    }
  };

  /** Busca só quando o menu abre, para não custar nada ao carregar a página. */
  async function loadNotifications(): Promise<void> {
    showStatus(copy.notificationsLoading);
    try {
      const response = await windowRef.fetch(
        "/api/admin/notifications?page=1&pageSize=20",
        { credentials: "include", cache: "no-store" },
      );
      if (!response.ok) throw new Error("fail");
      const payload = (await response.json()) as {
        items?: NotifItem[];
        unreadCount?: number;
      };
      if (typeof payload.unreadCount === "number")
        setCount(payload.unreadCount);
      const items = Array.isArray(payload.items) ? payload.items : [];
      if (items.length === 0) return showStatus(copy.notificationsEmpty);
      list.replaceChildren(
        ...items.map((item) => {
          const row = documentRef.createElement("button");
          row.type = "button";
          row.className = "item notice";
          row.dataset.unread = String(!item.readAt);
          row.textContent = item.message;
          row.addEventListener("click", () => void openNotification(item, row));
          return row;
        }),
      );
    } catch {
      showStatus(copy.notificationsError, true);
    }
  }

  const update = (change: Partial<Placement>) => {
    Object.assign(placement, change);
    savePlacement(windowRef, placement);
    place();
  };

  const actions: Record<string, (button: HTMLElement) => void> = {
    rotate: () =>
      setDevice(DEVICES[(DEVICES.indexOf(device) + 1) % DEVICES.length]),
    more: () => (menu.hidden ? openMenu() : closeMenu()),
    notifications: () => {
      showNotifications(true);
      find('[data-action="back"]').focus();
    },
    back: () => {
      showNotifications(false);
      find('[data-action="notifications"]').focus();
    },
    retry: () => void loadNotifications(),
    move: () => {
      closeMenu();
      update({ side: placement.side === "left" ? "right" : "left" });
      moreButton.focus();
    },
    collapse: () => {
      closeMenu();
      setDevice("computer");
      update({ collapsed: true });
      find('[data-action="expand"]').focus();
    },
    expand: () => {
      update({ collapsed: false });
      moreButton.focus();
    },
    logout: (button) => {
      (button as HTMLButtonElement).disabled = true;
      void signOutAndReload(windowRef);
    },
  };

  root.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLElement>(
      "[data-action],[data-device]",
    );
    if (!button) return;
    if (button.dataset.device) setDevice(button.dataset.device as Device);
    else actions[button.dataset.action ?? ""]?.(button);
  });
  root.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Escape") closeMenu(true);
  });
  // Clique fora: na página (o alvo não é o host) ou no quadro de tamanho, que tira o foco daqui.
  documentRef.addEventListener("pointerdown", (event) => {
    if (event.target !== host) closeMenu();
  });
  windowRef.addEventListener("blur", () => closeMenu());
  windowRef.addEventListener("resize", () => {
    closeMenu();
    if (windowRef.innerWidth <= 800 && device !== "computer")
      setDevice("computer");
    place();
  });

  enableDrag(
    dock,
    windowRef,
    (side, y) => update({ side, y }),
    () => closeMenu(),
  );
  setDevice("computer");
  place();
  return host;
}

async function signOutAndReload(windowRef: Window): Promise<void> {
  try {
    await windowRef.fetch("/api/auth/sign-out", {
      method: "POST",
      credentials: "include",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
      },
      body: "{}",
    });
  } catch {
    // Reload even if the network failed so the stale overlay cannot persist.
  } finally {
    windowRef.location.reload();
  }
}

async function loadSession(pageId: string): Promise<void> {
  try {
    const response = await window.fetch("/api/admin-bar/session", {
      credentials: "include",
      headers: { accept: "application/json" },
    });
    if (!response.ok) return;

    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object") return;
    const sessionPayload = payload as {
      user?: unknown;
      locale?: unknown;
    };
    if (!isPublicBarUser(sessionPayload.user)) return;

    mountAdminBar(
      sessionPayload.user,
      pageId,
      localeFor(sessionPayload.locale),
      document,
      window,
    );
  } catch {
    // Anonymous visitors and unavailable APIs must leave the page untouched.
  }
}

const scriptElement =
  typeof document === "undefined" ? null : document.currentScript;
const hasAdminBarMarker =
  scriptElement?.getAttribute("data-kastir-admin-bar") === "1" ||
  scriptElement?.hasAttribute("data-kastir-admin-bar") === true;
const compiledPageId = scriptElement?.getAttribute("data-page-id") ?? "";

// Dentro de um quadro (tamanho de tela, ou outro site emoldurando este) não há botões.
if (
  typeof window !== "undefined" &&
  window.self === window.top &&
  (hasAdminBarMarker || compiledPageId)
) {
  window.addEventListener("load", () => void loadSession(compiledPageId), {
    once: true,
  });
}
