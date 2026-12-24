/**
 * Regras de estado dos editores de Páginas e Scripts. Tudo aqui é puro (sem React, sem rede) e é a
 * fonte única de PageEditorScreen, CustomCodeEditor e das listagens.
 *
 * Seções deste arquivo:
 *   1. Barra: `getEditorHeaderState` ("Salvar" guarda, "Publicar" salva e põe no ar).
 *   2. Linha Rascunho das Versões: `draftRowState`.
 *   3. Pôr no ar: `turnOn` (salvar, publicar, ativar só na recusa) e seus apoios.
 *   4. Salvar com versão otimista: `attachExpectedUpdatedAt`, `isOptimisticSaveConflict`.
 *
 * `draftRowState` e `turnOnNoticeKey` devolvem a CHAVE do dicionário, para o componente fazer
 * `copy[chave]`; o tipo garante que ela existe nos dois idiomas.
 */

import type { PanelDictionary, PublishingCopy } from "@/lib/i18n/panel";

/* -------------------------------------------------------------------------- */
/* 1. Barra do editor                                                          */
/* -------------------------------------------------------------------------- */

/** O que a tela sabe sobre o item; a barra é derivada disto. */
export type EditorStateInput = {
  /** O item está no ar agora (`status === "PUBLISHED"`). */
  live: boolean;
  /** Rascunho salvo difere da versão publicada. Vem do servidor, nunca de comparação local. */
  hasUnpublishedChanges: boolean;
  /** Há edição ainda não salva na tela (item novo conta como não salvo). */
  isDirty: boolean;
  /** Comparação com uma versão aberta: os controles ficam pausados. */
  inspecting: boolean;
};

/** Estado da barra; o componente só mostra. */
export type EditorHeaderState = {
  unsaved: boolean;
  /** "Salvar" existe só com algo a salvar. */
  canSave: boolean;
  /** "Publicar" existe quando o ar não é o que está no editor, inclusive fora do ar. */
  canPublish: boolean;
  paused: boolean;
};

/**
 * Decide o que a barra oferece. Formulário incompleto não esconde nem trava botão: o clique abre o
 * diálogo de dados e diz o que falta, então nenhum controle fica apagado sem explicação.
 */
export function getEditorHeaderState({
  live,
  hasUnpublishedChanges,
  isDirty,
  inspecting,
}: EditorStateInput): EditorHeaderState {
  return {
    unsaved: isDirty,
    canSave: isDirty,
    canPublish: !live || isDirty || hasUnpublishedChanges,
    paused: inspecting,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. Linha Rascunho do bloco Versões                                          */
/* -------------------------------------------------------------------------- */

/** Chave do selo da linha Rascunho (`PanelDictionary["revisions"]`). */
export type DraftRowKey = Extract<
  keyof PanelDictionary["revisions"],
  | "draftUnsaved"
  | "draftUnpublished"
  | "draftSameAsLive"
  | "draftSameAsPublished"
>;

/**
 * Selo da linha Rascunho: "não salvo" (edição na tela), "não publicado" (salvo, diferente
 * da versão publicada ou nunca publicada) ou "igual" à versão publicada guardada, que se diz
 * "igual ao ar" só quando o item está no ar; fora do ar, "igual à publicada" (nada está no ar
 * para ser igual).
 */
export function draftRowState(state: {
  isDirty: boolean;
  /** O item está no ar agora (`status === "PUBLISHED"`). */
  live: boolean;
  hasPublishedRevision: boolean;
  hasUnpublishedChanges: boolean;
}): DraftRowKey {
  if (state.isDirty) return "draftUnsaved";
  if (!state.hasPublishedRevision || state.hasUnpublishedChanges) {
    return "draftUnpublished";
  }
  return state.live ? "draftSameAsLive" : "draftSameAsPublished";
}

/* -------------------------------------------------------------------------- */
/* 3. Pôr no ar                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Recusa do servidor ao publicar um item cujo rascunho já é igual à versão publicada
 * (`INVALID_STATE`, "Page|Script has no unpublished changes"). É feita antes de qualquer
 * efeito (nada compilado, gravado ou versionado), por isso é seguro seguir para ativar.
 * Reconhecida por código + mensagem, como `isOptimisticSaveConflict`: o código sozinho
 * também cobre "has no published revision", que NÃO é essa recusa.
 */
export function isNothingToPublishRefusal(
  code: string | undefined,
  message: string | undefined,
): boolean {
  return (
    code === "INVALID_STATE" &&
    /has no unpublished changes/i.test(message ?? "")
  );
}

/** Como o item foi colocado no ar: versão nova publicada, ou versão publicada reativada. */
export type TurnOnOutcome = "published" | "activated";

export type TurnOnResult<T> = {
  /** Houve gravação do rascunho antes de publicar. */
  saved: boolean;
  outcome: TurnOnOutcome;
  /** Item devolvido pela última chamada ao servidor (publicar ou ativar). */
  resource: T;
};

/**
 * Põe no ar exatamente o rascunho (o do editor, quando há edição).
 *
 *   1. `save`, se informado: grava a edição. Resolve `null` quando falhou (o chamador já
 *      mostrou o erro) e então NADA é publicado e o resultado é `null`.
 *   2. `publish`: cria a versão e põe no ar.
 *   3. Só se o servidor recusar com `isNothingToPublishRefusal` (rascunho igual à versão
 *      publicada), `activate` volta essa mesma versão ao ar. Qualquer outro erro, de
 *      publish ou de activate, é propagado intacto para o chamador exibir.
 *
 * O servidor decide se há alteração não publicada; o cliente nunca compara conteúdo.
 * `save` fica de fora quando não há edição (listagens, ou editor sem alteração).
 * `saved` é repassado a `publish` e `activate` porque item novo só ganha id depois do save.
 *
 * ponytail: entre a recusa e o ativar há uma janela; se outra sessão mudar o rascunho aí,
 * o ar recebe a versão publicada (igual ao rascunho no instante da recusa), não o rascunho
 * novo. Aceitável hoje; fechar com um endpoint único de "ligar" se o uso concorrente
 * do mesmo item crescer.
 */
export async function turnOn<T>(steps: {
  save?: () => Promise<T | null>;
  publish: (saved: T | null) => Promise<T>;
  activate: (saved: T | null) => Promise<T>;
}): Promise<TurnOnResult<T> | null> {
  let saved: T | null = null;
  if (steps.save) {
    saved = await steps.save();
    if (saved === null) return null;
  }
  const didSave = saved !== null;

  try {
    const resource = await steps.publish(saved);
    return { saved: didSave, outcome: "published", resource };
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string };
    if (!isNothingToPublishRefusal(code, message)) throw error;
  }

  const resource = await steps.activate(saved);
  return { saved: didSave, outcome: "activated", resource };
}

/** Chave do aviso de sucesso de pôr no ar (`PublishingCopy`). */
export type TurnOnNoticeKey = Extract<
  keyof PublishingCopy,
  "noticeSavedAndPublished" | "noticePublished" | "noticeBackLive"
>;

/** Aviso fiel ao que aconteceu: ativar nunca é "publicado", salvar+publicar é "salvo e publicado". */
export function turnOnNoticeKey(
  result: Pick<TurnOnResult<unknown>, "saved" | "outcome">,
): TurnOnNoticeKey {
  if (result.outcome === "activated") return "noticeBackLive";
  return result.saved ? "noticeSavedAndPublished" : "noticePublished";
}

/* -------------------------------------------------------------------------- */
/* 4. Salvar com versão otimista                                               */
/* -------------------------------------------------------------------------- */

/** Save manda o timestamp do rascunho carregado; create/primeira tela não tem. */
export function attachExpectedUpdatedAt<T extends Record<string, unknown>>(
  payload: T,
  expectedUpdatedAt: string | null | undefined,
): T | (T & { expectedUpdatedAt: string }) {
  if (!expectedUpdatedAt) return payload;
  return { ...payload, expectedUpdatedAt };
}

/** 409 de versão (outra sessão) ≠ 409 de slug/nome já em uso. */
export function isOptimisticSaveConflict(
  code: string | undefined,
  message: string | undefined,
): boolean {
  return (
    code === "CONFLICT" && /updated by another request/i.test(message ?? "")
  );
}
