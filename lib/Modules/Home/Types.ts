import type { LogListItem } from "@/lib/Modules/Logs/Types";
import type { ListLastChange } from "@/lib/Modules/Revisions/listState";

/** Página ou script com rascunho salvo diferente do que está no ar. */
export type PendingItem = {
  kind: "page" | "script";
  id: string;
  title: string;
  live: boolean;
  lastChange: ListLastChange | null;
};

/**
 * O que a Home mostra. `null` significa "não foi possível ler" e a tela diz isso, em vez de "tudo
 * publicado"; `undefined` é o que o papel não pode ver.
 */
export type HomeFeed = {
  pending: PendingItem[] | null;
  recent?: LogListItem[] | null;
};
