"use client";

/**
 * Editor de página (`/admin/pages/<id>` e `/admin/pages/new`): uma barra única e a área principal,
 * que alterna entre Código e Página ou dá lugar à comparação de versão. Nome, endereço, pasta e
 * Google ficam no diálogo de dados; imagens e versões, em diálogos do `⋯`.
 *
 * Seções deste arquivo:
 *   1. Tipos e helpers puros.
 *   2. Estado do formulário, carga da página e "sujo" (`isDirty`).
 *   3. Salvar: `persistDraft` (núcleo) e `savePage` (formulário → servidor, com erros e avisos).
 *   4. Ciclo de vida: publicar (`publish`), tirar do ar, duplicar e excluir.
 *   5. Versões: restaurar com Desfazer (`restoreVersion`, `undoRestore`) e campos da comparação.
 *   6. Render: barra, área principal e diálogos.
 *
 * Regra que atravessa tudo (spec C1): nada vai ao ar além do que está no editor. Por isso publicar
 * com edição não salva SEMPRE salva antes, e a escolha entre publicar e reativar a versão
 * publicada é do servidor (recusa "sem alteração não publicada"), nunca de uma comparação feita no
 * navegador. Em comparação de versão a barra fica pausada (o hook de histórico só vira
 * `selectedId` quando a versão carregou).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CloudOff,
  Copy,
  ExternalLink,
  History,
  ImageIcon,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import type { RowMenuItem } from "@/components/Shared/ContentList";
import { folderPath } from "@/components/Shared/folders";
import { publishableRowState } from "@/components/Shared/listTabs";
import { RequiredMark } from "@/components/Shared/RequiredMark";
import { SelectChevron } from "@/components/Shared/SelectChevron";
import { SlugField } from "@/components/Shared/SlugField";
import { useDismissibleNotice } from "@/components/Shared/useDismissibleNotice";
import { Input } from "@/components/ui/input";
import { ImagesDialog } from "@/lib/Modules/Pages/Components/ImagesDialog";
import {
  PageEditor,
  type PageEditorHandle,
} from "@/lib/Modules/Pages/Components/PageEditor";
import {
  PagePreview,
  type PreviewDevice,
} from "@/lib/Modules/Pages/Components/PagePreview";
import {
  SeoFields,
  type SeoValues,
} from "@/lib/Modules/Pages/Components/SeoFields";
import { findMediaReferenceRanges } from "@/lib/Modules/Pages/Components/mediaReferenceRanges";
import { getPublishedPagePath } from "@/lib/Modules/Pages/publicUrl";
import { normalizeSlug } from "@/lib/Modules/Pages/slug";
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
import { pageFieldChanges } from "@/lib/Modules/Revisions/Components/revisionFieldChanges";
import { useRevisionHistory } from "@/lib/Modules/Revisions/Components/useRevisionHistory";
import type { PageSnapshot } from "@/lib/Modules/Revisions/Types";
import { REVISION_RETENTION_DEFAULT } from "@/lib/Modules/Settings/revisionRetention";
import {
  formatPanelDateTime,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { requestJson, type ApiError } from "@/lib/requestJson";

/* -------------------------------------------------------------------------- */
/* 1. Tipos e helpers puros                                                    */
/* -------------------------------------------------------------------------- */

/** Página como o editor a usa: rascunho salvo + estado de publicação calculado pelo servidor. */
type EditorPage = {
  id: string;
  title: string;
  slug: string;
  content: string;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeyword: string | null;
  status: "DRAFT" | "PUBLISHED";
  folderId: string;
  publishedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
  publishedRevisionId?: string | null;
  hasUnpublishedChanges?: boolean;
  draftFingerprint?: string;
  /** Última mudança de conteúdo; só o GET devolve. */
  lastChange?: { source: "PANEL" | "MCP" } | null;
  author?: { id: string; name: string } | null;
};

/** Pasta como a API de páginas a devolve; alimenta o seletor de pasta e o caminho legível. */
type FolderDto = {
  id: string;
  name: string;
  color: string | null;
  parentId: string | null;
  isBase: boolean;
};

/** Campos que o salvar grava (o corpo do POST/PUT, sem o `expectedUpdatedAt`). */
type DraftValues = {
  title: string;
  slug: string;
  content: string;
  folderId: string;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeyword: string | null;
};

/** Operação em andamento; a barra só muda o texto de salvar e publicar. */
type Busy = "saving" | "publishing" | "other";

/** Texto vazio vira `null`: o servidor guarda SEO opcional assim. */
function emptyToNull(value: string): string | null {
  const normalized = value.trim();
  return normalized ? normalized : null;
}

/** Os campos de uma página que o salvar grava (também usado para regravar no Desfazer). */
function draftValuesOf(page: EditorPage): DraftValues {
  return {
    title: page.title,
    slug: page.slug,
    content: page.content,
    folderId: page.folderId,
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
    seoKeyword: page.seoKeyword,
  };
}

/** create/update/publicar não devolvem `author` nem `lastChange`: preserva os do GET. */
function mergeEditorPage(
  next: EditorPage,
  previous: EditorPage | null,
): EditorPage {
  return {
    ...next,
    author: next.author ?? previous?.author ?? null,
    lastChange: next.lastChange ?? previous?.lastChange ?? null,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. Componente                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Tela do editor de página: dono do estado do formulário e das chamadas ao servidor (salvar,
 * publicar, tirar do ar, restaurar). As peças de `EditorHeader.tsx` só recebem estado pronto e
 * disparam callbacks.
 * `pageId === "new"` é o modo de criação: o item só existe no servidor depois do primeiro salvar.
 */
export function PageEditorScreen({
  pageId,
  initialFolderId,
  dictionary,
  revisions,
  revisionRetentionLimit = REVISION_RETENTION_DEFAULT,
  formatSettings,
  addressPrefix,
  locale = "en",
}: {
  pageId: string;
  initialFolderId?: string;
  dictionary: PanelDictionary["pages"];
  revisions: PanelDictionary["revisions"];
  /** Quantas versões a retenção guarda (configuração do site), para o contador do histórico. */
  revisionRetentionLimit?: number;
  /** Fuso e formatos de data e hora do painel; sem eles valem os padrões do painel. */
  formatSettings?: PanelFormatSettings;
  /** Começo fixo do endereço público, como "site.com/". */
  addressPrefix?: string;
  locale?: string;
}) {
  const router = useRouter();
  const publishing = dictionary.publishing;
  const labels = useEditorCopy();
  const codeRef = useRef<PageEditorHandle>(null);
  const isNew = pageId === "new";
  const [page, setPage] = useState<EditorPage | null>(null);
  const [folders, setFolders] = useState<FolderDto[]>([]);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  /** Área principal: o código, ou a página como ele a renderiza agora (salvo ou não). */
  const [mode, setMode] = useState<EditorMode>("code");
  const [device, setDevice] = useState<PreviewDevice>("computer");
  const [colorsOpen, setColorsOpen] = useState(false);
  const [content, setContent] = useState("");
  const [folderId, setFolderId] = useState(initialFolderId ?? "");
  const [seo, setSeo] = useState<SeoValues>({
    seoTitle: "",
    seoDescription: "",
    seoKeyword: "",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Busy | null>(null);
  // Guarda síncrona contra clique duplo: o estado só atualiza no próximo render.
  const busyRef = useRef<Busy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | undefined>();
  const [dialog, setDialog] = useState<"data" | "images" | "versions" | null>(
    null,
  );
  /** O que falta no diálogo de dados, quando foi salvar ou publicar que o abriu. */
  const [dataError, setDataError] = useState<string | null>(null);
  // Sucesso some sozinho (com Desfazer, em 10 s); erro fica fixo (SC#8 fase 32).
  const {
    notice,
    action: noticeAction,
    show: showNotice,
    clear: clearNotice,
  } = useDismissibleNotice();
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const history = useRevisionHistory<PageSnapshot>({
    enabled: Boolean(page?.id),
    expectedUpdatedAt: page?.updatedAt ?? null,
    fallbackError: revisions.error,
    listUrl: page?.id ? `/api/admin/pages/${page.id}/revisions` : null,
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

  // Carga inicial: pastas (sempre) e, fora do `/new`, a página. `active` descarta a resposta de
  // uma carga antiga quando o id muda ou o Strict Mode remonta o efeito, para não sobrescrever o
  // formulário com dados velhos. Em `/new` só escolhe a pasta base e semeia o modelo de conteúdo.
  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const collection = await requestJson<{ folders: FolderDto[] }>(
          "/api/admin/pages",
        );
        if (!active) return;
        setFolders(collection.folders);

        if (isNew) {
          setFolderId(
            initialFolderId ??
              collection.folders.find((folder) => folder.isBase)?.id ??
              "",
          );
          setContent((current) =>
            current === "" ? dictionary.newPageTemplate : current,
          );
          return;
        }

        const result = await requestJson<{ page: EditorPage }>(
          `/api/admin/pages/${pageId}`,
        );
        if (!active) return;
        setPage(result.page);
        setTitle(result.page.title);
        setSlug(result.page.slug);
        setContent(result.page.content);
        setFolderId(result.page.folderId);
        setSeo({
          seoTitle: result.page.seoTitle ?? "",
          seoDescription: result.page.seoDescription ?? "",
          seoKeyword: result.page.seoKeyword ?? "",
        });
      } catch (loadError) {
        if (active)
          setError((loadError as ApiError).message || dictionary.error);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [
    dictionary.error,
    dictionary.newPageTemplate,
    initialFolderId,
    isNew,
    pageId,
  ]);

  // Limite do conteúdo (2 MiB, igual a `MAX_PAGE_CONTENT_BYTES` do servidor).
  const contentBytes = useMemo(
    () => new TextEncoder().encode(content).byteLength,
    [content],
  );
  const contentTooLarge = contentBytes > 2 * 1024 * 1024;

  /** Há edição na tela que ainda não está salva (comparação com o rascunho salvo). */
  const isDirty = useMemo(() => {
    if (!page) {
      return Boolean(
        title ||
        slug ||
        content ||
        seo.seoTitle ||
        seo.seoDescription ||
        seo.seoKeyword,
      );
    }
    return (
      title !== page.title ||
      slug !== page.slug ||
      content !== page.content ||
      folderId !== page.folderId ||
      emptyToNull(seo.seoTitle) !== page.seoTitle ||
      emptyToNull(seo.seoDescription) !== page.seoDescription ||
      emptyToNull(seo.seoKeyword) !== page.seoKeyword
    );
  }, [
    content,
    folderId,
    page,
    seo.seoDescription,
    seo.seoKeyword,
    seo.seoTitle,
    slug,
    title,
  ]);

  // Estado derivado: `inspecting` = em comparação de versão (barra pausada); `live` = no ar;
  // `headerState` = o que a barra oferece; `draftState` = situação do rascunho nas Versões.
  const inspecting = history.selectedId !== null;
  const live = page?.status === "PUBLISHED";
  const hasUnpublishedChanges = Boolean(page?.hasUnpublishedChanges);
  const headerState = getEditorHeaderState({
    live,
    hasUnpublishedChanges,
    isDirty,
    inspecting,
  });
  const draftState = draftRowState({
    isDirty,
    live,
    hasPublishedRevision: Boolean(page?.publishedRevisionId),
    hasUnpublishedChanges,
  });
  // A versão escolhida ocupa a área principal, então o diálogo que a abriu sai da frente.
  if (inspecting && dialog) setDialog(null);

  /* ------------------------------------------------------------------------ */
  /* 3. Salvar                                                                 */
  /* ------------------------------------------------------------------------ */

  /** Valores do formulário, no formato que o servidor grava. */
  const formValues = (): DraftValues => ({
    title,
    slug,
    content,
    folderId,
    seoTitle: emptyToNull(seo.seoTitle),
    seoDescription: emptyToNull(seo.seoDescription),
    seoKeyword: emptyToNull(seo.seoKeyword),
  });

  /** Põe um DTO salvo no estado e nos campos do formulário (salvar, restaurar e desfazer). */
  const applyPage = (next: EditorPage) => {
    setPage(next);
    setTitle(next.title);
    setSlug(next.slug);
    setContent(next.content);
    setFolderId(next.folderId);
    setSeo({
      seoTitle: next.seoTitle ?? "",
      seoDescription: next.seoDescription ?? "",
      seoKeyword: next.seoKeyword ?? "",
    });
  };

  /**
   * Núcleo do salvar: grava `values` (cria em `/new`, atualiza nos demais) com a versão otimista
   * `expectedUpdatedAt` e devolve o DTO salvo. Lança em caso de erro; quem chama decide como
   * mostrar. Não toca na tela, por isso o Desfazer reaproveita com os valores de antes.
   */
  const persistDraft = async (
    values: DraftValues,
    expectedUpdatedAt: string | null | undefined,
    previous: EditorPage | null,
  ): Promise<EditorPage> => {
    const result = await requestJson<{ page: EditorPage }>(
      isNew ? "/api/admin/pages" : `/api/admin/pages/${pageId}`,
      {
        method: isNew ? "POST" : "PUT",
        body: JSON.stringify(
          attachExpectedUpdatedAt(values, expectedUpdatedAt),
        ),
      },
    );
    // Quem salva pelo painel é a pessoa: a marca do agente sai.
    return {
      ...mergeEditorPage(result.page, previous),
      lastChange: null,
    };
  };

  /**
   * Mensagem de um erro de salvar. Conflito de versão (outra sessão) ≠ conflito de slug: o
   * primeiro vai para a faixa de erro, o segundo para o endereço, no diálogo de dados.
   */
  const describeSaveError = (
    saveError: ApiError,
  ): { slug?: string; message?: string } => {
    if (isOptimisticSaveConflict(saveError.code, saveError.message)) {
      return { message: revisions.conflict };
    }
    if (saveError.code === "CONFLICT") return { slug: dictionary.slugConflict };
    if (saveError.code === "VALIDATION_ERROR" && contentTooLarge) {
      return { message: dictionary.contentTooLarge };
    }
    return { message: saveError.message || dictionary.error };
  };

  /**
   * Grava o rascunho do formulário. Devolve a página salva, ou null quando falhou (o erro já
   * está na tela e nada mais deve rodar depois). `notice` é o aviso de sucesso; o chamador que
   * ainda vai publicar passa nenhum e mostra o dele. Em `/new`, `navigate` leva para a página
   * criada; fica falso quando um passo seguinte (publicar) ainda precisa rodar antes.
   */
  const savePage = async (
    options: {
      notice?: "noticeDraftSaved" | "noticeSavedNotPublished";
      navigate?: boolean;
    } = {},
  ): Promise<EditorPage | null> => {
    // Conteúdo grande demais já está avisado na tela; o que falta de dado abre o diálogo.
    if (contentTooLarge) return null;
    if (!title.trim() || !folderId) {
      setDataError(dictionary.invalidForm);
      setDialog("data");
      return null;
    }

    setError(null);
    setSlugError(undefined);
    clearNotice();
    try {
      const saved = await persistDraft(
        formValues(),
        isNew ? null : page?.updatedAt,
        page,
      );
      applyPage(saved);
      if (options.notice) showNotice(publishing[options.notice]);
      if (isNew && options.navigate) router.replace(`/admin/pages/${saved.id}`);
      return saved;
    } catch (saveError) {
      const described = describeSaveError(saveError as ApiError);
      if (described.slug) {
        setSlugError(described.slug);
        setDialog("data");
      } else setError(described.message ?? dictionary.error);
      return null;
    }
  };

  /** Salvar sem publicar: com a página no ar, o site continua com a versão anterior. */
  const saveDraft = async () => {
    if (!beginBusy("saving")) return;
    try {
      await savePage({
        notice: live ? "noticeSavedNotPublished" : "noticeDraftSaved",
        navigate: true,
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
    pageIdToCall: string,
    action: "publish" | "activate" | "unpublish",
    previous: EditorPage | null,
  ): Promise<EditorPage> => {
    const result = await requestJson<{ page: EditorPage }>(
      `/api/admin/pages/${pageIdToCall}/${action}`,
      { method: "POST" },
    );
    return mergeEditorPage(result.page, previous);
  };

  /**
   * Publica o que está fora do ar (F2): coloca no ar exatamente o conteúdo do editor. Com edição não salva (ou
   * item novo) salva antes, nunca publica o que ficou para trás (C1); publica o rascunho salvo e,
   * só quando o servidor recusa por "sem alteração não publicada", volta a versão publicada ao
   * ar (`turnOn`). Falha no salvar não publica nada; falha ao publicar deixa o rascunho salvo e
   * a página fora do ar, com a mensagem do servidor. Item novo vai para a página criada ao
   * final, ou logo após o erro se o item já tinha sido criado (evita duplicar ao tentar de novo).
   */
  const turnOnPage = async () => {
    if (!beginBusy("publishing")) return;
    setError(null);
    clearNotice();
    let createdId: string | null = null;
    try {
      const result = await turnOn<EditorPage>({
        save:
          isDirty || !page
            ? async () => {
                const saved = await savePage();
                if (saved) createdId = saved.id;
                return saved;
              }
            : undefined,
        publish: (saved) => {
          const target = saved ?? page!;
          return callLifecycle(target.id, "publish", target);
        },
        activate: (saved) => {
          const target = saved ?? page!;
          return callLifecycle(target.id, "activate", target);
        },
      });
      if (!result) return;
      setPage(result.resource);
      showNotice(publishing[turnOnNoticeKey(result)]);
      if (result.outcome === "published") void history.reload();
      if (isNew) router.replace(`/admin/pages/${result.resource.id}`);
    } catch (turnOnError) {
      setError((turnOnError as ApiError).message || dictionary.error);
      if (isNew && createdId) router.replace(`/admin/pages/${createdId}`);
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
    if (!page || !beginBusy("publishing")) return;
    setError(null);
    clearNotice();
    try {
      const didSave = isDirty;
      let current: EditorPage = page;
      if (didSave) {
        const saved = await savePage();
        if (!saved) return;
        current = saved;
      }
      try {
        setPage(await callLifecycle(current.id, "publish", current));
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
    if (!page || !beginBusy("other")) return;
    setError(null);
    clearNotice();
    try {
      setPage(await callLifecycle(page.id, "unpublish", page));
      showNotice(publishing.noticeTakenOffline);
    } catch (offlineError) {
      setError((offlineError as ApiError).message || dictionary.error);
    } finally {
      endBusy();
      setConfirmUnpublish(false);
    }
  };

  /** Botão "Publicar": leva o editor ao ar, esteja a página no ar ou não. */
  const publish = () => void (live ? saveAndPublish() : turnOnPage());

  /** Copia a página e abre a cópia; salva a edição antes, para a cópia sair igual ao editor. */
  const duplicatePage = async () => {
    if (!page || !beginBusy("other")) return;
    setError(null);
    try {
      if (isDirty && !(await savePage())) return;
      const { page: copy } = await requestJson<{ page: { id: string } }>(
        `/api/admin/pages/${page.id}/duplicate`,
        { method: "POST" },
      );
      router.push(`/admin/pages/${copy.id}`);
    } catch (duplicateError) {
      setError((duplicateError as ApiError).message || dictionary.error);
    } finally {
      endBusy();
    }
  };

  /** Move para a lixeira; salva a edição antes para não perder trabalho (comportamento atual). */
  const trashPage = async () => {
    if (!page || !beginBusy("other")) return;
    setError(null);
    try {
      if (isDirty) {
        const savedPage = await savePage();
        if (!savedPage) return;
      }
      await requestJson(`/api/admin/pages/${page.id}`, { method: "DELETE" });
      router.push("/admin/pages");
    } catch (trashError) {
      setError((trashError as ApiError).message || dictionary.error);
    } finally {
      endBusy();
      setConfirmTrash(false);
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
  const undoRestore = async (previous: EditorPage, restored: EditorPage) => {
    if (!beginBusy("other")) return;
    setError(null);
    try {
      const saved = await persistDraft(
        draftValuesOf(previous),
        restored.updatedAt,
        restored,
      );
      applyPage(saved);
      showNotice(revisions.undone);
    } catch (undoError) {
      const described = describeSaveError(undoError as ApiError);
      clearNotice();
      setError(described.slug ?? described.message ?? dictionary.error);
    } finally {
      endBusy();
    }
  };

  /**
   * Restaura a versão no rascunho (não publica). Guarda o DTO salvo de antes para o Desfazer e
   * mostra o aviso com a ação. Erro do servidor (conflito, pasta da versão excluída) fica no
   * topo da comparação, onde o hook o publica; nada muda no formulário.
   */
  const restoreVersion = async (target: RevisionHistoryItem) => {
    if (!page) return;
    const previous = page;
    const payload = await history.restore(target.id);
    const restoredDto = payload?.page as EditorPage | undefined;
    if (!restoredDto) return;
    const restored = {
      ...mergeEditorPage(restoredDto, previous),
      lastChange: null,
    };
    applyPage(restored);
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

  /** Campos fora do código que o restaurar troca: editor agora → versão em comparação. */
  const fieldChanges = useMemo(
    () =>
      history.version
        ? pageFieldChanges({
            copy: revisions,
            current: {
              title,
              slug,
              folderId,
              seoTitle: emptyToNull(seo.seoTitle),
              seoDescription: emptyToNull(seo.seoDescription),
              seoKeyword: emptyToNull(seo.seoKeyword),
            },
            version: history.version,
            folderLabel: (id) => folderPath(id, folders) || undefined,
          })
        : [],
    [
      folders,
      folderId,
      history.version,
      revisions,
      seo.seoDescription,
      seo.seoKeyword,
      seo.seoTitle,
      slug,
      title,
    ],
  );

  /* ------------------------------------------------------------------------ */
  /* 6. Render                                                                  */
  /* ------------------------------------------------------------------------ */

  if (loading) {
    return (
      <section className="flex w-full flex-1 items-center justify-center px-4 py-12">
        <p className="text-muted-foreground text-sm" role="status">
          {dictionary.loading}
        </p>
      </section>
    );
  }

  if (error && !folders.length && !isNew) {
    return (
      <section className="flex w-full flex-1 items-center justify-center px-4 py-12">
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive max-w-xl rounded-lg border px-4 py-3 text-sm"
          role="alert"
        >
          {error}
        </div>
      </section>
    );
  }

  const imageCount = findMediaReferenceRanges(content).length;
  /** Itens do `⋯`; a lixeira é sempre a última. */
  const menu: RowMenuItem[] = [
    {
      key: "images",
      label: labels.imagesCount.replace("{count}", String(imageCount)),
      icon: ImageIcon,
      onSelect: () => setDialog("images"),
    },
    ...(page
      ? [
          {
            key: "versions",
            label: labels.versions,
            icon: History,
            onSelect: () => setDialog("versions"),
          },
          ...(live
            ? [
                {
                  key: "open",
                  label: labels.openLive,
                  icon: ExternalLink,
                  onSelect: () =>
                    window.open(
                      getPublishedPagePath(page.slug),
                      "_blank",
                      "noopener,noreferrer",
                    ),
                },
              ]
            : []),
          {
            key: "duplicate",
            label: labels.duplicate,
            icon: Copy,
            onSelect: () => void duplicatePage(),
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
            onSelect: () => setConfirmTrash(true),
          },
        ]
      : []),
  ];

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
        back={{ href: "/admin/pages", label: dictionary.back }}
        busy={busy}
        copy={publishing}
        dataHint={labels.pageDataHint}
        menu={menu}
        name={title.trim() || labels.newPage}
        row={page ? publishableRowState(page) : { live: false }}
        state={headerState}
        view={{
          mode,
          onMode: setMode,
          device,
          onDevice: setDevice,
          colors: {
            open: colorsOpen,
            onToggle: () => setColorsOpen((open) => !open),
          },
        }}
        viewer={dictionary.viewer}
        onData={() => setDialog("data")}
        onPublish={publish}
        onSave={() => void saveDraft()}
      />
      <EditorFeedback
        action={noticeAction}
        busy={busy !== null}
        closeLabel={dictionary.close}
        error={contentTooLarge ? dictionary.contentTooLarge : error}
        notice={notice}
        onClose={clearNotice}
      />

      {inspecting ? (
        <EditorComparison
          copy={revisions}
          dirty={isDirty}
          draftFingerprint={page?.draftFingerprint ?? ""}
          draftState={draftState}
          fieldChanges={fieldChanges}
          formatDateTime={formatDateTime}
          history={history}
          live={live}
          onRestore={restoreVersion}
        />
      ) : null}
      {!inspecting && mode === "page" ? (
        <PagePreview
          content={content}
          copy={dictionary.viewer}
          device={device}
          editing={{
            onText: (change) =>
              codeRef.current?.replaceText(
                [change],
                dictionary.viewer.textChanged,
              ) ?? false,
            onColors: (changes) =>
              codeRef.current?.replaceText(changes, null) ?? false,
            onUndoColors: () => codeRef.current?.undo(),
            colorsOpen,
            onImage: (index) => codeRef.current?.swapImage(index),
          }}
          pageId={page?.id}
          title={title || dictionary.title}
        />
      ) : null}
      <PageEditor
        ariaLabel={dictionary.content}
        fill
        hidden={inspecting || mode === "page"}
        mediaCancelLabel={dictionary.cancel}
        mediaCloseLabel={dictionary.close}
        mediaSelectLabel={dictionary.selectImage}
        mediaTitle={dictionary.chooseImage}
        placeholder={dictionary.contentPlaceholder}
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
          title={labels.pageData}
          onClose={closeData}
        >
          <label className="grid gap-1.5 text-sm" htmlFor="page-title">
            <span className="flex items-center gap-0.5">
              {dictionary.nameLabel}
              <RequiredMark />
            </span>
            <Input
              id="page-title"
              maxLength={200}
              required
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                clearNotice();
              }}
            />
          </label>
          <SlugField
            autoValue={normalizeSlug(title)}
            error={slugError}
            follow={isNew}
            prefix={addressPrefix}
            required
            value={slug}
            onChange={(value) => {
              setSlugError(undefined);
              setSlug(value);
              clearNotice();
            }}
          />
          <label className="grid gap-1.5 text-sm" htmlFor="page-folder">
            <span className="flex items-center gap-0.5">
              {dictionary.folderLabel}
              <RequiredMark />
            </span>
            <span className="relative">
              <select
                className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full appearance-none rounded-lg border py-1 pr-8 pl-2.5 text-sm outline-none focus-visible:ring-3"
                id="page-folder"
                required
                value={folderId}
                onChange={(event) => {
                  setFolderId(event.target.value);
                  clearNotice();
                }}
              >
                <option value="">{dictionary.selectFolder}</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folderPath(folder.id, folders) || folder.name}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </span>
          </label>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">
              {labels.google}
            </summary>
            <div className="mt-3">
              <SeoFields
                labels={{
                  title: labels.googleTitle,
                  description: labels.googleDescription,
                  keyword: labels.googleKeyword,
                }}
                titlePlaceholder={title}
                values={seo}
                onChange={(values) => {
                  setSeo(values);
                  clearNotice();
                }}
              />
            </div>
          </details>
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

      {dialog === "versions" && page ? (
        <VersionsDialog
          busy={busy !== null}
          closeLabel={dictionary.close}
          content={content}
          copy={revisions}
          draftState={draftState}
          draftUpdatedAt={page.updatedAt ?? page.createdAt ?? ""}
          footer={
            page.createdAt
              ? `${dictionary.createdAtLabel}: ${formatDateTime(page.createdAt)} · ${page.author?.name ?? "—"}`
              : undefined
          }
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
        open={confirmTrash}
        title={dictionary.confirmTrashTitle}
        onConfirm={() => void trashPage()}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmTrash(false);
        }}
      />
    </section>
  );
}
