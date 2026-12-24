"use client";

/**
 * Editor de script (`/admin/custom-code/<id>`), com as mesmas peças do editor de página: barra única,
 * área principal (Código, a página de teste ou a comparação de versão) e diálogos. "Página" mostra o
 * script em edição dentro de uma página salva, escolhida em "Testando em".
 *
 * Seções deste arquivo:
 *   1. Tipos e helpers puros (gatilho tipado, rascunho ↔ DTO).
 *   2. Estado do formulário, carga do script e "sujo" (`isDirty`).
 *   3. Salvar: `persistDraft` (núcleo) e `saveSnippet` (formulário → servidor, com erros).
 *   4. Ciclo de vida: publicar (`publish`), tirar do ar, duplicar e excluir.
 *   5. Versões: restaurar com Desfazer e campos da comparação (páginas do escopo por nome).
 *   6. Render: barra, onde roda, área principal e diálogos.
 *
 * Regra que atravessa tudo (spec C1): nada vai ao ar além do que está no editor. Publicar com
 * edição não salva SEMPRE salva antes, e a escolha entre publicar e reativar a versão publicada é
 * do servidor (recusa "sem alteração não publicada"), nunca de uma comparação no navegador. Em
 * comparação de versão a barra fica pausada (o hook de histórico só vira `selectedId` quando a
 * versão carregou).
 */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CloudOff, Copy, History, ImageIcon, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import type { RowMenuItem } from "@/components/Shared/ContentList";
import { publishableRowState } from "@/components/Shared/listTabs";
import { RequiredMark } from "@/components/Shared/RequiredMark";
import { useDismissibleNotice } from "@/components/Shared/useDismissibleNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CustomCodeScopeSelector,
  fetchScopePagesByIds,
} from "@/lib/Modules/CustomCode/Components/CustomCodeScopeSelector";
import { CustomCodeTriggerFields } from "@/lib/Modules/CustomCode/Components/CustomCodeTriggerFields";
import type {
  CustomCodeCopy as WorkspaceCopy,
  PageDto,
  SnippetDto,
  TriggerConfig,
  TriggerType,
} from "@/lib/Modules/CustomCode/Components/CustomCodeTypes";
import { whereItRuns } from "@/lib/Modules/CustomCode/Components/whereItRuns";
import { ImagesDialog } from "@/lib/Modules/Pages/Components/ImagesDialog";
import {
  PageEditor,
  type PageEditorHandle,
} from "@/lib/Modules/Pages/Components/PageEditor";
import {
  PagePreview,
  type PreviewDevice,
} from "@/lib/Modules/Pages/Components/PagePreview";
import { findMediaReferenceRanges } from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import {
  EditorComparison,
  EditorDialog,
  EditorFeedback,
  EditorHeader,
  useEditorCopy,
  VersionsDialog,
  type EditorMode,
} from "@/lib/Modules/Revisions/Components/EditorHeader";
import {
  fillRevisionCopy,
  type RevisionHistoryItem,
} from "@/lib/Modules/Revisions/Components/RevisionHistoryPanel";
import {
  attachExpectedUpdatedAt,
  draftRowState,
  getEditorHeaderState,
  isNothingToPublishRefusal,
  isOptimisticSaveConflict,
  turnOn,
  turnOnNoticeKey,
} from "@/lib/Modules/Revisions/Components/revisionEditorState";
import { scriptFieldChanges } from "@/lib/Modules/Revisions/Components/revisionFieldChanges";
import { useRevisionHistory } from "@/lib/Modules/Revisions/Components/useRevisionHistory";
import type { SnippetSnapshot } from "@/lib/Modules/Revisions/Types";
import { REVISION_RETENTION_DEFAULT } from "@/lib/Modules/Settings/revisionRetention";
import {
  formatPanelDateTime,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import { requestJson, type ApiError } from "@/lib/requestJson";
import type { PanelDictionary } from "@/lib/i18n/panel";

/* -------------------------------------------------------------------------- */
/* 1. Tipos e helpers puros                                                    */
/* -------------------------------------------------------------------------- */

/** Obtém a configuração tipada do gatilho por seletor. */
function selectorConfig(config: TriggerConfig | null) {
  return config && "selector" in config ? config : null;
}
/** Obtém a configuração tipada do gatilho de carregamento. */
function pageLoadConfig(config: TriggerConfig | null) {
  return config && "delaySeconds" in config ? config : null;
}
/** Obtém a configuração tipada do gatilho de scroll. */
function scrollConfig(config: TriggerConfig | null) {
  return config && "percentage" in config ? config : null;
}
/** Obtém a configuração tipada do gatilho de referência. */
function referrerConfig(config: TriggerConfig | null) {
  return config && "matches" in config ? config : null;
}

/** Operação em andamento; a barra só muda o texto de salvar e publicar. */
type Busy = "saving" | "publishing" | "other";

/** Assuntos do diálogo "Onde e quando roda", um por aba. */
const DATA_TABS = ["pages", "place", "when"] as const;

/** Lugares do script na página, com a posição do destaque no desenho. */
const ZONES = [
  ["HEADER", ""],
  ["BODY_START", "top-1"],
  ["BODY_END", "bottom-1"],
] as const;

/**
 * Rascunho do script no formato que o salvar grava (o corpo do PUT, sem `expectedUpdatedAt`).
 * É a fonte única do que "o editor tem agora": o salvar, o Desfazer e a comparação de campos
 * leem daqui, então os três nunca divergem sobre o que é um gatilho ou um escopo.
 */
type ScriptDraft = {
  name: string;
  location: SnippetDto["location"];
  content: string;
  priority: number | null;
  scopeType: SnippetDto["scopeType"];
  /** Só vale com escopo de páginas específicas; com todas as páginas vai vazio. */
  pageIds: string[];
  trigger: { triggerType: TriggerType; triggerConfig: TriggerConfig } | null;
  maxDisplays: number | null;
  displayResetDays: number | null;
};

/** O rascunho que um script salvo representa (também usado para regravar no Desfazer). */
function draftOfSnippet(item: SnippetDto): ScriptDraft {
  return {
    name: item.name,
    location: item.location,
    content: item.content,
    priority: item.priority,
    scopeType: item.scopeType,
    pageIds:
      item.scopeType === "SPECIFIC_PAGES"
        ? (item.scopedPages?.map((scope) => scope.pageId) ?? [])
        : [],
    trigger:
      item.triggerType && item.triggerConfig
        ? { triggerType: item.triggerType, triggerConfig: item.triggerConfig }
        : null,
    maxDisplays: item.maxDisplays,
    displayResetDays: item.displayResetDays,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. Componente                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Tela do editor de script: dona do estado do formulário (um `useState` por campo, ver
 * `draftOfForm`) e das chamadas ao servidor (salvar, publicar, ativar, tirar do ar, restaurar).
 * As peças de `EditorHeader.tsx` só recebem estado pronto e disparam callbacks. `initialMode`
 * "page" abre direto no teste (o olho da lista).
 */
export function CustomCodeEditor({
  dictionary,
  revisions,
  snippetId,
  revisionRetentionLimit = REVISION_RETENTION_DEFAULT,
  formatSettings,
  initialMode = "code",
  locale = "en",
  viewer,
}: {
  dictionary: WorkspaceCopy;
  revisions: PanelDictionary["revisions"];
  snippetId: string;
  /** Quantas versões a retenção guarda (configuração do site), para o contador do histórico. */
  revisionRetentionLimit?: number;
  /** Fuso e formatos de data e hora do painel; sem eles valem os padrões do painel. */
  formatSettings?: PanelFormatSettings;
  initialMode?: EditorMode;
  locale?: string;
  /** Textos da prévia, os mesmos do editor de página. */
  viewer: PanelDictionary["pages"]["viewer"];
}) {
  const router = useRouter();
  const publishing = dictionary.publishing;
  const labels = useEditorCopy();
  const codeRef = useRef<PageEditorHandle>(null);
  const [mode, setMode] = useState<EditorMode>(initialMode);
  const [device, setDevice] = useState<PreviewDevice>("computer");
  const [dialog, setDialog] = useState<"data" | "images" | "versions" | null>(
    null,
  );
  const [dataTab, setDataTab] = useState<(typeof DATA_TABS)[number]>("pages");
  /** O que falta no diálogo de dados, quando foi salvar ou publicar que o abriu. */
  const [dataError, setDataError] = useState<string | null>(null);
  /** Páginas para testar o script; `null` até a primeira ida ao modo Página. */
  const [testPages, setTestPages] = useState<PageDto[] | null>(null);
  const [testPageId, setTestPageId] = useState("");
  const [snippet, setSnippet] = useState<SnippetDto | null>(null);
  const [name, setName] = useState("");
  const [location, setLocation] = useState<SnippetDto["location"]>("HEADER");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState("");
  const [scopeType, setScopeType] =
    useState<SnippetDto["scopeType"]>("ALL_PAGES");
  const [pageIds, setPageIds] = useState<string[]>([]);
  const [triggerType, setTriggerType] = useState<TriggerType | "">("");
  const [selector, setSelector] = useState("");
  const [selectorEvent, setSelectorEvent] = useState<"click" | "submit">(
    "click",
  );
  const [delaySeconds, setDelaySeconds] = useState("");
  const [percentage, setPercentage] = useState("");
  const [referrerMatches, setReferrerMatches] = useState("");
  const [maxDisplays, setMaxDisplays] = useState("");
  const [displayResetDays, setDisplayResetDays] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Busy | null>(null);
  // Guarda síncrona contra clique duplo: o estado só atualiza no próximo render.
  const busyRef = useRef<Busy | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Sucesso some sozinho (com Desfazer, em 10 s); erro fica fixo.
  const {
    notice,
    action: noticeAction,
    show: showNotice,
    clear: clearNotice,
  } = useDismissibleNotice();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  // Nome de cada página do escopo citada numa comparação: título achado, `null` quando a página
  // não existe mais (excluída ou na lixeira) e o próprio id quando a consulta falhou.
  // ponytail: cache só da sessão do editor, página renomeada em outra aba aparece com o nome
  // antigo até recarregar, resolver de novo a cada comparação se isso incomodar.
  const [pageNames, setPageNames] = useState<Record<string, string | null>>({});
  const history = useRevisionHistory<SnippetSnapshot>({
    enabled: Boolean(snippetId),
    expectedUpdatedAt: snippet?.updatedAt ?? null,
    fallbackError: revisions.error,
    listUrl: `/api/admin/custom-code/${snippetId}/revisions`,
  });

  /** Data e hora no fuso e formato configurados no painel (mesma regra das listagens). */
  const formatDateTime = useCallback(
    (value: string) => formatPanelDateTime(value, formatSettings, locale),
    [formatSettings, locale],
  );

  /** Reserva a operação; false quando outra já roda (o clique duplicado não faz nada). */
  const beginBusy = (kind: Busy) => {
    if (busyRef.current) return false;
    busyRef.current = kind;
    setBusy(kind);
    return true;
  };
  /**
   * Libera a reserva feita por `beginBusy`. Todo fluxo que reservou chama aqui num `finally`, para
   * o editor nunca ficar travado depois de um erro; zera o ref junto do estado porque o ref é o
   * que a guarda síncrona consulta antes do próximo render.
   */
  const endBusy = () => {
    busyRef.current = null;
    setBusy(null);
  };

  // Aplica o snapshot do server no form (compartilhado por load inicial, salvar, restaurar,
  // desfazer e retry).
  const applySnippet = useCallback((item: SnippetDto) => {
    setSnippet(item);
    setName(item.name);
    setLocation(item.location);
    setContent(item.content);
    setPriority(item.priority === null ? "" : String(item.priority));
    setScopeType(item.scopeType);
    setPageIds(item.scopedPages?.map((scope) => scope.pageId) ?? []);
    setTriggerType(item.triggerType ?? "");
    setSelector(selectorConfig(item.triggerConfig)?.selector ?? "");
    setSelectorEvent(selectorConfig(item.triggerConfig)?.event ?? "click");
    setDelaySeconds(
      String(pageLoadConfig(item.triggerConfig)?.delaySeconds ?? ""),
    );
    setPercentage(String(scrollConfig(item.triggerConfig)?.percentage ?? ""));
    setReferrerMatches(referrerConfig(item.triggerConfig)?.matches ?? "");
    setMaxDisplays(item.maxDisplays === null ? "" : String(item.maxDisplays));
    setDisplayResetDays(
      item.displayResetDays === null ? "" : String(item.displayResetDays),
    );
  }, []);

  /**
   * Única carga do snippet (GET `/api/admin/custom-code/<id>`): serve à montagem do editor e ao
   * "Tentar de novo" e reaplica o snapshot da API no form. `isCurrent` descarta a resposta de um
   * chamador que já não vale; o padrão (sempre vale) é o do retry, que só existe com a tela de erro
   * aberta, sem outra carga em voo.
   */
  const load = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      setLoading(true);
      setError(null);
      try {
        const snippetResult = await requestJson<{ snippet: SnippetDto }>(
          `/api/admin/custom-code/${snippetId}`,
        );
        if (!isCurrent()) return;
        applySnippet(snippetResult.snippet);
      } catch (loadError) {
        if (!isCurrent()) return;
        setError((loadError as ApiError).message || dictionary.error);
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [applySnippet, dictionary.error, snippetId],
  );

  // Carga inicial. Strict Mode monta, desmonta e remonta o effect: a chamada fica num microtask
  // e só sai se o cleanup ainda não rodou, então a rede vê um único pedido, e `active` descarta
  // a resposta de uma montagem antiga pra não sobrescrever o form. A chamada fora do corpo
  // síncrono do effect também atende o eslint (sem setState síncrono no body do effect).
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void load(() => active);
    });
    return () => {
      active = false;
    };
  }, [load]);

  // Páginas para "Testando em", pedidas uma vez, quando o modo Página abre.
  // ponytail: só as 100 primeiras (teto da API); buscar por nome quando um site passar disso.
  useEffect(() => {
    if (mode !== "page" || testPages) return;
    let active = true;
    requestJson<{ items: PageDto[] }>(
      "/api/admin/custom-code/pages?pageSize=100",
    )
      .then(({ items }) => active && setTestPages(items))
      .catch((pagesError: ApiError) => {
        if (!active) return;
        setError(pagesError.message || dictionary.error);
        setMode("code");
      });
    return () => {
      active = false;
    };
  }, [dictionary.error, mode, testPages]);

  // Nomes das páginas do escopo da versão em comparação e do escopo atual (um pedido por `ids`,
  // só dos ids ainda não resolvidos): a comparação mostra nome, não cuid.
  useEffect(() => {
    const version = history.version;
    if (!version) return;
    const missing = [...new Set([...pageIds, ...version.pageIds])].filter(
      (id) => !(id in pageNames),
    );
    if (!missing.length) return;
    let active = true;
    fetchScopePagesByIds(missing)
      .then((found) => ({ found, failed: false }))
      .catch(() => ({ found: {} as Record<string, PageDto>, failed: true }))
      .then(({ found, failed }) => {
        if (!active) return;
        setPageNames((current) => {
          const next = { ...current };
          for (const id of missing) {
            next[id] = found[id]?.title ?? (failed ? id : null);
          }
          return next;
        });
      });
    return () => {
      active = false;
    };
  }, [history.version, pageIds, pageNames]);

  // "Sujo": há edição na tela que ainda não está salva. Compara cada campo do formulário (texto)
  // com o script salvo, na mesma forma normalizada que `draftOfForm` envia ao servidor.
  const isDirty = snippet
    ? name !== snippet.name ||
      location !== snippet.location ||
      content !== snippet.content ||
      (priority.trim() ? Number(priority) : null) !== snippet.priority ||
      scopeType !== snippet.scopeType ||
      pageIds.join(",") !==
        (snippet.scopedPages?.map((scope) => scope.pageId) ?? []).join(",") ||
      (triggerType || null) !== (snippet.triggerType ?? null) ||
      selector !== (selectorConfig(snippet.triggerConfig)?.selector ?? "") ||
      selectorEvent !==
        (selectorConfig(snippet.triggerConfig)?.event ?? "click") ||
      delaySeconds !==
        String(pageLoadConfig(snippet.triggerConfig)?.delaySeconds ?? "") ||
      percentage !==
        String(scrollConfig(snippet.triggerConfig)?.percentage ?? "") ||
      referrerMatches !==
        (referrerConfig(snippet.triggerConfig)?.matches ?? "") ||
      maxDisplays !==
        (snippet.maxDisplays === null ? "" : String(snippet.maxDisplays)) ||
      displayResetDays !==
        (snippet.displayResetDays === null
          ? ""
          : String(snippet.displayResetDays))
    : false;
  // Estado derivado: `inspecting` = em comparação de versão (barra pausada); `live` = no ar;
  // `headerState` = o que a barra oferece; `draftState` = situação do rascunho nas Versões.
  const inspecting = history.selectedId !== null;
  const live = snippet?.status === "PUBLISHED";
  const hasUnpublishedChanges = Boolean(snippet?.hasUnpublishedChanges);
  const headerState = getEditorHeaderState({
    live,
    hasUnpublishedChanges,
    isDirty,
    inspecting,
  });
  const draftState = draftRowState({
    isDirty,
    live,
    hasPublishedRevision: Boolean(snippet?.publishedRevisionId),
    hasUnpublishedChanges,
  });
  // A versão escolhida ocupa a área principal, então o diálogo que a abriu sai da frente.
  if (inspecting && dialog) setDialog(null);
  // Sem escolha, testa numa página em que o script roda.
  const testPage =
    testPages?.find(({ id }) => id === testPageId) ??
    testPages?.find(
      ({ id }) => scopeType === "ALL_PAGES" || pageIds.includes(id),
    ) ??
    testPages?.[0];

  /* ------------------------------------------------------------------------ */
  /* 3. Salvar                                                                 */
  /* ------------------------------------------------------------------------ */

  /** O que o formulário tem agora, no formato que o servidor grava. */
  const draftOfForm = (): ScriptDraft => {
    const trigger: ScriptDraft["trigger"] = triggerType
      ? {
          triggerType,
          triggerConfig:
            triggerType === "SELECTOR_EVENT"
              ? { selector, event: selectorEvent }
              : triggerType === "PAGE_LOAD"
                ? { delaySeconds: Number(delaySeconds) || 0 }
                : triggerType === "SCROLL"
                  ? { percentage: Number(percentage) || 0 }
                  : { matches: referrerMatches },
        }
      : null;
    return {
      name,
      location,
      content,
      priority: priority.trim() ? Number(priority) : null,
      scopeType,
      pageIds: scopeType === "SPECIFIC_PAGES" ? pageIds : [],
      trigger,
      maxDisplays: trigger && maxDisplays.trim() ? Number(maxDisplays) : null,
      displayResetDays:
        trigger && maxDisplays.trim() && displayResetDays.trim()
          ? Number(displayResetDays)
          : null,
    };
  };

  /**
   * Núcleo do salvar: grava `draft` com a versão otimista `expectedUpdatedAt` e devolve o DTO
   * salvo. Lança em caso de erro; quem chama decide como mostrar. Não toca na tela, por isso o
   * Desfazer reaproveita com os valores de antes.
   */
  const persistDraft = async (
    draft: ScriptDraft,
    expectedUpdatedAt: string | null | undefined,
  ): Promise<SnippetDto> => {
    const result = await requestJson<{ snippet: SnippetDto }>(
      `/api/admin/custom-code/${snippetId}`,
      {
        method: "PUT",
        body: JSON.stringify(attachExpectedUpdatedAt(draft, expectedUpdatedAt)),
      },
    );
    return result.snippet;
  };

  /** Mensagem de um erro de salvar: conflito de versão (outra sessão) ≠ erro genérico. */
  const describeSaveError = (saveError: ApiError): string =>
    isOptimisticSaveConflict(saveError.code, saveError.message)
      ? revisions.conflict
      : saveError.message || dictionary.error;

  /**
   * Grava o rascunho do formulário. Devolve o script salvo, ou null quando falhou (o erro já
   * está na tela e nada mais deve rodar depois). `notice` é o aviso de sucesso; o chamador que
   * ainda vai publicar não passa nenhum e mostra o dele.
   */
  const saveSnippet = async (
    options: { notice?: "noticeDraftSaved" | "noticeSavedNotPublished" } = {},
  ): Promise<SnippetDto | null> => {
    if (!name.trim()) {
      setDataError(publishing.reasonInvalidForm);
      setDataTab("pages");
      setDialog("data");
      return null;
    }
    if (
      (triggerType === "SELECTOR_EVENT" && !selector.trim()) ||
      (triggerType === "SCROLL" &&
        !(Number(percentage) >= 1 && Number(percentage) <= 100))
    ) {
      setDataError(dictionary.triggerValidationError);
      setDataTab("when");
      setDialog("data");
      return null;
    }
    setError(null);
    clearNotice();
    try {
      const saved = await persistDraft(draftOfForm(), snippet?.updatedAt);
      applySnippet(saved);
      if (options.notice) showNotice(publishing[options.notice]);
      return saved;
    } catch (saveError) {
      setError(describeSaveError(saveError as ApiError));
      return null;
    }
  };

  /** Salvar sem publicar: com o script no ar, o site continua com a versão anterior. */
  const saveDraft = async () => {
    if (!beginBusy("saving")) return;
    try {
      await saveSnippet({
        notice: live ? "noticeSavedNotPublished" : "noticeDraftSaved",
      });
    } finally {
      endBusy();
    }
  };

  /* ------------------------------------------------------------------------ */
  /* 4. Ciclo de vida: publicar, tirar do ar, duplicar, excluir                */
  /* ------------------------------------------------------------------------ */

  /** Chama publicar, ativar ou despublicar e devolve o DTO atualizado (sem tocar o formulário). */
  const callLifecycle = async (
    action: "publish" | "activate" | "unpublish",
  ): Promise<SnippetDto> => {
    const result = await requestJson<{ snippet: SnippetDto }>(
      `/api/admin/custom-code/${snippetId}/${action}`,
      { method: "POST" },
    );
    return result.snippet;
  };

  /** Aplica a resposta do ciclo de vida, que não traz `lastChange` (publicar não muda conteúdo). */
  const applyLifecycle = (next: SnippetDto) =>
    setSnippet((current) => ({ ...next, lastChange: current?.lastChange }));

  /**
   * Publica o que está fora do ar (F2): coloca no ar exatamente o conteúdo do editor. Com edição não salva salva
   * antes, nunca publica o que ficou para trás (C1); publica o rascunho salvo e, só quando o
   * servidor recusa por "sem alteração não publicada", volta a versão publicada ao ar
   * (`turnOn`). Falha no salvar não publica nada; falha ao publicar deixa o rascunho salvo e o
   * script fora do ar, com a mensagem do servidor.
   */
  const turnOnSnippet = async () => {
    if (!beginBusy("publishing")) return;
    setError(null);
    clearNotice();
    try {
      const result = await turnOn<SnippetDto>({
        save: isDirty ? () => saveSnippet() : undefined,
        publish: () => callLifecycle("publish"),
        activate: () => callLifecycle("activate"),
      });
      if (!result) return;
      applyLifecycle(result.resource);
      showNotice(publishing[turnOnNoticeKey(result)]);
      if (result.outcome === "published") void history.reload();
    } catch (turnOnError) {
      setError((turnOnError as ApiError).message || dictionary.error);
    } finally {
      endBusy();
    }
  };

  /**
   * Publica com o item já no ar (F3): salva a edição, se houver, e publica o rascunho.
   * Se o salvar deixa o rascunho igual ao que já está no ar, o servidor recusa publicar ("sem
   * alteração"); é sucesso benigno, pois o ar já é igual ao editor. Como nada foi publicado, o
   * aviso é `noticeSavedAlreadyLive` ("o ar já está com esta versão"), nunca "Salvo e publicado".
   */
  const saveAndPublish = async () => {
    if (!snippet || !beginBusy("publishing")) return;
    setError(null);
    clearNotice();
    try {
      const didSave = isDirty;
      if (didSave) {
        const saved = await saveSnippet();
        if (!saved) return;
      }
      try {
        applyLifecycle(await callLifecycle("publish"));
        void history.reload();
        showNotice(
          publishing[didSave ? "noticeSavedAndPublished" : "noticePublished"],
        );
      } catch (publishError) {
        const typed = publishError as ApiError;
        if (isNothingToPublishRefusal(typed.code, typed.message)) {
          if (didSave) showNotice(publishing.noticeSavedAlreadyLive);
          else setError(publishing.reasonNothingToPublish);
        } else {
          setError(typed.message || dictionary.error);
        }
      }
    } finally {
      endBusy();
    }
  };

  /**
   * Tira do ar (F4), depois da confirmação. O rascunho, as versões e a edição não salva
   * continuam no editor (só o DTO muda). Falha: o item continua no ar e a faixa mostra o erro.
   */
  const takeOffline = async () => {
    if (!snippet || !beginBusy("other")) return;
    setError(null);
    clearNotice();
    try {
      applyLifecycle(await callLifecycle("unpublish"));
      showNotice(publishing.noticeTakenOffline);
    } catch (offlineError) {
      setError((offlineError as ApiError).message || dictionary.error);
    } finally {
      endBusy();
      setConfirmUnpublish(false);
    }
  };

  /** Botão "Publicar": leva o editor ao ar, esteja o script no ar ou não. */
  const publish = () => void (live ? saveAndPublish() : turnOnSnippet());

  /** Copia o script e abre a cópia; salva a edição antes, para a cópia sair igual ao editor. */
  const duplicate = async () => {
    if (!beginBusy("other")) return;
    setError(null);
    try {
      if (isDirty && !(await saveSnippet())) return;
      const { snippet: copy } = await requestJson<{ snippet: { id: string } }>(
        `/api/admin/custom-code/${snippetId}/duplicate`,
        { method: "POST" },
      );
      router.push(`/admin/custom-code/${copy.id}`);
    } catch (duplicateError) {
      setError((duplicateError as ApiError).message || dictionary.error);
    } finally {
      endBusy();
    }
  };

  /** Envia o snippet para a lixeira e retorna à lista após sucesso. */
  const remove = async () => {
    if (!beginBusy("other")) return;
    try {
      await requestJson(`/api/admin/custom-code/${snippetId}`, {
        method: "DELETE",
      });
      router.push("/admin/custom-code");
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
      endBusy();
    }
  };

  /* ------------------------------------------------------------------------ */
  /* 5. Versões: restaurar com Desfazer e campos da comparação                  */
  /* ------------------------------------------------------------------------ */

  /**
   * Desfazer após restaurar (F7): regrava no rascunho o DTO salvo ANTES do restaurar, pelo salvar
   * normal, com o `updatedAt` que o restaurar devolveu (se outra sessão mexeu, o servidor
   * recusa e nada é sobrescrito). Não publica. Só vive enquanto o aviso estiver na tela.
   */
  const undoRestore = async (previous: SnippetDto, restored: SnippetDto) => {
    if (!beginBusy("other")) return;
    setError(null);
    try {
      const saved = await persistDraft(
        draftOfSnippet(previous),
        restored.updatedAt,
      );
      applySnippet(saved);
      showNotice(revisions.undone);
    } catch (undoError) {
      clearNotice();
      setError(describeSaveError(undoError as ApiError));
    } finally {
      endBusy();
    }
  };

  /**
   * Restaura a versão no rascunho (não publica). Guarda o DTO salvo de antes para o Desfazer e
   * mostra o aviso com a ação. Erro do servidor (conflito) fica no topo da comparação, onde o hook
   * o publica; nada muda no formulário.
   */
  const restoreVersion = async (target: RevisionHistoryItem) => {
    if (!snippet) return;
    const previous = snippet;
    const payload = await history.restore(target.id);
    const restored = payload?.snippet as SnippetDto | undefined;
    if (!restored) return;
    applySnippet(restored);
    showNotice(
      fillRevisionCopy(revisions.restored, {
        date: formatDateTime(target.createdAt),
      }),
      {
        action: {
          label: revisions.undo,
          onAction: () => void undoRestore(previous, restored),
        },
      },
    );
  };

  /* ------------------------------------------------------------------------ */
  /* 6. Render                                                                  */
  /* ------------------------------------------------------------------------ */

  if (loading) {
    return (
      <div
        className="text-muted-foreground flex flex-1 items-center justify-center p-8 text-sm"
        role="status"
      >
        {dictionary.loading}
      </div>
    );
  }

  if (!snippet) {
    return (
      <div
        className="flex flex-1 flex-col items-center justify-center gap-3 p-8"
        role="alert"
      >
        <p>{error ?? dictionary.error}</p>
        <Button variant="outline" onClick={() => void load()}>
          {dictionary.retry}
        </Button>
      </div>
    );
  }

  /** Campos fora do código que o restaurar troca: editor agora → versão em comparação. */
  const formDraft = draftOfForm();
  const fieldChanges = history.version
    ? scriptFieldChanges({
        copy: revisions,
        labels: dictionary,
        current: {
          name: formDraft.name,
          location: formDraft.location,
          priority: formDraft.priority,
          scopeType: formDraft.scopeType,
          pageIds: formDraft.pageIds,
          triggerType: formDraft.trigger?.triggerType ?? null,
          triggerConfig: formDraft.trigger?.triggerConfig ?? null,
          maxDisplays: formDraft.maxDisplays,
          displayResetDays: formDraft.displayResetDays,
        },
        version: history.version,
        // Página ainda sem resposta mostra reticências; a que não existe mais, o rótulo
        // legível (nunca o cuid cru).
        pageName: (id) =>
          id in pageNames ? (pageNames[id] ?? dictionary.pageUnavailable) : "…",
      })
    : [];

  const imageCount = findMediaReferenceRanges(content).length;
  /** Itens do `⋯`; a lixeira é sempre a última. */
  const menu: RowMenuItem[] = [
    ...(imageCount
      ? [
          {
            key: "images",
            label: labels.imagesCount.replace("{count}", String(imageCount)),
            icon: ImageIcon,
            onSelect: () => setDialog("images"),
          },
        ]
      : []),
    {
      key: "versions",
      label: labels.versions,
      icon: History,
      onSelect: () => setDialog("versions"),
    },
    {
      key: "duplicate",
      label: labels.duplicate,
      icon: Copy,
      onSelect: () => void duplicate(),
    },
    ...(live
      ? [
          {
            key: "offline",
            label: publishing.switchTurnOff,
            icon: CloudOff,
            onSelect: () => setConfirmUnpublish(true),
          },
        ]
      : []),
    {
      key: "trash",
      label: dictionary.moveToTrash,
      icon: Trash2,
      destructive: true,
      onSelect: () => setConfirmDelete(true),
    },
  ];

  const openData = (tab: (typeof DATA_TABS)[number]) => {
    setDataTab(tab);
    setDialog("data");
  };
  /** Fecha o diálogo de dados e esquece o que ele cobrava. */
  const closeData = () => {
    setDataError(null);
    setDialog(null);
  };

  return (
    <section
      className="flex h-full min-h-0 w-full flex-1 flex-col"
      data-editor-screen
    >
      <EditorHeader
        back={{ href: "/admin/custom-code", label: dictionary.back }}
        busy={busy}
        copy={publishing}
        dataHint={labels.scriptDataHint}
        menu={menu}
        name={name.trim() || dictionary.newSnippet}
        row={publishableRowState(snippet)}
        state={headerState}
        view={{ mode, onMode: setMode, device, onDevice: setDevice }}
        viewer={viewer}
        onData={() => openData("pages")}
        onPublish={publish}
        onSave={() => void saveDraft()}
      />
      {inspecting ? null : (
        <div className="border-border text-muted-foreground flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b px-3 py-1 text-xs">
          <Button
            data-testid="script-where"
            size="xs"
            type="button"
            variant="ghost"
            onClick={() => openData("pages")}
          >
            {whereItRuns({ scopeType, pageCount: pageIds.length }, dictionary)}
          </Button>
          {mode === "page" && testPage ? (
            <label className="flex min-w-0 items-center gap-1.5">
              {labels.testingOn}
              <select
                className="border-input bg-card text-foreground focus-visible:ring-ring/50 h-7 max-w-48 rounded-md border px-1.5 text-xs outline-none focus-visible:ring-3"
                name="test-page"
                value={testPage.id}
                onChange={(event) => setTestPageId(event.target.value)}
              >
                {testPages?.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {mode === "page" && triggerType ? (
            <span role="note">{labels.testingTrigger}</span>
          ) : null}
        </div>
      )}
      <EditorFeedback
        action={noticeAction}
        busy={busy !== null}
        closeLabel={dictionary.close}
        error={error}
        notice={notice}
        onClose={clearNotice}
      />

      {inspecting ? (
        <EditorComparison
          copy={revisions}
          dirty={isDirty}
          draftFingerprint={snippet.draftFingerprint ?? ""}
          draftState={draftState}
          fieldChanges={fieldChanges}
          formatDateTime={formatDateTime}
          history={history}
          live={live}
          onRestore={restoreVersion}
        />
      ) : null}
      {!inspecting && mode === "page" ? (
        testPage ? (
          <PagePreview
            copy={viewer}
            device={device}
            pageId={testPage.id}
            script={{
              id: snippetId,
              location,
              content,
              priority: formDraft.priority,
            }}
            title={testPage.title}
          />
        ) : (
          <p
            className="text-muted-foreground grid flex-1 place-items-center p-6 text-sm"
            role="status"
          >
            {testPages ? labels.testingEmpty : viewer.loading}
          </p>
        )
      ) : null}
      <PageEditor
        ariaLabel={dictionary.content}
        fill
        hidden={inspecting || mode === "page"}
        mediaCancelLabel={dictionary.cancel}
        mediaCloseLabel={dictionary.close}
        mediaSelectLabel={dictionary.selectImage}
        mediaTitle={dictionary.chooseImage}
        ref={codeRef}
        value={content}
        onChange={(value) => {
          // O editor de código reemite onChange quando o conteúdo é trocado por fora (restaurar,
          // desfazer): o valor já é o do estado e não é edição do usuário, então não pode apagar
          // o aviso (que traz o Desfazer).
          if (value === content) return;
          setContent(value);
          clearNotice();
        }}
      />

      {dialog === "data" ? (
        <EditorDialog
          closeLabel={dictionary.close}
          doneLabel={labels.done}
          error={dataError}
          title={labels.scriptData}
          onClose={closeData}
        >
          <div
            aria-label={labels.tabs.label}
            className="bg-muted flex rounded-lg p-0.5"
            role="group"
          >
            {DATA_TABS.map((key) => (
              <Button
                aria-pressed={dataTab === key}
                className={
                  dataTab === key
                    ? "bg-card hover:bg-card flex-1 shadow-sm"
                    : "flex-1"
                }
                data-testid={`script-data-${key}`}
                key={key}
                size="sm"
                type="button"
                variant="ghost"
                onClick={() => setDataTab(key)}
              >
                {labels.tabs[key]}
              </Button>
            ))}
          </div>

          {dataTab === "pages" ? (
            <>
              <label className="grid gap-1.5 text-sm" htmlFor="snippet-name">
                <span className="flex items-center gap-0.5">
                  {labels.scriptName}
                  <RequiredMark />
                </span>
                <Input
                  id="snippet-name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    clearNotice();
                  }}
                />
              </label>
              <fieldset className="grid min-w-0 grid-cols-1 gap-2">
                <legend className="sr-only">{dictionary.scope}</legend>
                {(
                  [
                    ["ALL_PAGES", dictionary.allPages],
                    ["SPECIFIC_PAGES", dictionary.specificPages],
                  ] as const
                ).map(([key, label]) => (
                  <label className="flex items-center gap-2 text-sm" key={key}>
                    <input
                      checked={scopeType === key}
                      name="scope"
                      type="radio"
                      value={key}
                      onChange={() => {
                        setScopeType(key);
                        clearNotice();
                      }}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              {scopeType === "SPECIFIC_PAGES" ? (
                <CustomCodeScopeSelector
                  dictionary={dictionary}
                  pageIds={pageIds}
                  onChange={(ids) => {
                    setPageIds(ids);
                    clearNotice();
                  }}
                />
              ) : null}
            </>
          ) : null}

          {dataTab === "place" ? (
            <>
              <div
                aria-label={dictionary.location}
                className="grid gap-2"
                role="group"
              >
                {ZONES.map(([key, position]) => (
                  <button
                    aria-pressed={location === key}
                    className="border-border hover:bg-muted aria-pressed:border-brand aria-pressed:bg-muted focus-visible:ring-ring/50 flex items-center gap-3 rounded-lg border p-3 text-left text-sm outline-none focus-visible:ring-3"
                    data-testid={`script-zone-${key}`}
                    key={key}
                    type="button"
                    onClick={() => {
                      setLocation(key);
                      clearNotice();
                    }}
                  >
                    <span
                      aria-hidden
                      className="border-border bg-card relative h-12 w-10 shrink-0 rounded border"
                    >
                      {position ? (
                        <span
                          className={`bg-brand absolute inset-x-1 h-2 rounded-sm ${position}`}
                        />
                      ) : null}
                    </span>
                    <span>
                      <b className="font-medium">{labels.zones[key].title}</b>
                      <span className="text-muted-foreground block text-xs">
                        {labels.zones[key].hint}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer font-medium">
                  {labels.order}
                </summary>
                <label className="mt-3 grid gap-1.5" htmlFor="snippet-priority">
                  {labels.orderHint}
                  <Input
                    id="snippet-priority"
                    inputMode="numeric"
                    min="0"
                    type="number"
                    value={priority}
                    onChange={(event) => {
                      setPriority(event.target.value);
                      clearNotice();
                    }}
                  />
                </label>
              </details>
            </>
          ) : null}

          {dataTab === "when" ? (
            <CustomCodeTriggerFields
              delaySeconds={delaySeconds}
              dictionary={dictionary}
              displayResetDays={displayResetDays}
              maxDisplays={maxDisplays}
              percentage={percentage}
              referrerMatches={referrerMatches}
              selectClassName="border-input bg-card text-foreground focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full appearance-none rounded-lg border py-1 pr-8 pl-2.5 text-sm outline-none focus-visible:ring-3"
              selector={selector}
              selectorEvent={selectorEvent}
              snippetId={snippetId}
              triggerType={triggerType}
              onDelaySecondsChange={setDelaySeconds}
              onDirty={clearNotice}
              onDisplayResetDaysChange={setDisplayResetDays}
              onMaxDisplaysChange={setMaxDisplays}
              onPercentageChange={setPercentage}
              onReferrerMatchesChange={setReferrerMatches}
              onSelectorChange={setSelector}
              onSelectorEventChange={setSelectorEvent}
              onTriggerTypeChange={setTriggerType}
            />
          ) : null}
        </EditorDialog>
      ) : null}

      {dialog === "images" ? (
        <ImagesDialog
          closeLabel={dictionary.close}
          content={content}
          onClose={() => setDialog(null)}
          onSwap={(index) => {
            setDialog(null);
            codeRef.current?.swapImage(index);
          }}
        />
      ) : null}

      {dialog === "versions" ? (
        <VersionsDialog
          busy={busy !== null}
          closeLabel={dictionary.close}
          content={content}
          copy={revisions}
          draftState={draftState}
          draftUpdatedAt={snippet.updatedAt}
          footer={`${dictionary.created}: ${formatDateTime(snippet.createdAt)}`}
          formatDateTime={formatDateTime}
          history={history}
          live={live}
          retentionLimit={revisionRetentionLimit}
          onClose={() => setDialog(null)}
        />
      ) : null}

      <ConfirmDialog
        busy={busy === "other"}
        busyLabel={dictionary.working}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={publishing.unpublishConfirm}
        description={publishing.unpublishDescription}
        destructive
        open={confirmUnpublish}
        title={publishing.unpublishTitle}
        onConfirm={() => void takeOffline()}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmUnpublish(false);
        }}
      />

      <ConfirmDialog
        busy={busy === "other"}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.moveToTrash}
        destructive
        description={dictionary.confirmTrashDescription}
        open={confirmDelete}
        title={dictionary.confirmTrashTitle}
        onConfirm={() => void remove()}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmDelete(false);
        }}
      />
    </section>
  );
}
