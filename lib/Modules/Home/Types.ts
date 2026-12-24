import type { LogListItem } from "@/lib/Modules/Logs/Types";
import type { ListLastChange } from "@/lib/Modules/Revisions/listState";
import type { MediaOverview } from "@/lib/Modules/Media/Service";
import type { PagesOverview } from "@/lib/Modules/Pages/Service";
import type { ScriptsOverview } from "@/lib/Modules/CustomCode/Service";
import type { SplitTestsOverview } from "@/lib/Modules/SplitTests/Service";
import type { UsersOverview } from "@/lib/Modules/Users/Service";

/** Contagens da Home: um bloco por módulo dono. */
export type PanelOverview = {
  pages: PagesOverview;
  media: MediaOverview;
  scripts: ScriptsOverview;
  splitTests: SplitTestsOverview;
  users: UsersOverview;
};

/** Página ou script com rascunho salvo diferente do que está no ar. */
export type PendingItem = {
  kind: "page" | "script";
  id: string;
  title: string;
  live: boolean;
  lastChange: ListLastChange | null;
};

/**
 * O que a Home mostra além das contagens. `null` significa "não foi possível ler" e a tela diz isso,
 * em vez de mostrar zero ou "tudo publicado"; `undefined` é o que o papel não pode ver.
 */
export type HomeFeed = {
  pending: PendingItem[] | null;
  livePages: number | null;
  recent?: LogListItem[] | null;
  /** Data do último backup; `null` também quando ainda não há nenhum (`backupKnown`). */
  lastBackupAt?: string | null;
  backupKnown?: boolean;
  activeAgents: number | null;
};
