"use client";

/**
 * Peças de tela dos editores de Páginas e Scripts, que só diferem nos dados e no menu:
 *
 *   1. `EditorHeader`: a barra única (voltar, nome, estado | Código ou Página | salvar, publicar, `⋯`).
 *   2. `EditorFeedback`: faixa de erro e aviso de resultado (com ação opcional, como Desfazer).
 *   3. `EditorComparison`: a versão comparada com o rascunho, no lugar do código.
 *   4. `VersionsDialog` e `EditorDialog`: o que é ocasional abre em diálogo.
 *
 * São apresentacionais: o que aparece vem de `getEditorHeaderState` e quem fala com o servidor é o
 * editor dono.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Code2, Eye, Palette, Settings2 } from "lucide-react";

import {
  AgentMark,
  RowMenu,
  StatePill,
  type RowMenuItem,
} from "@/components/Shared/ContentList";
import type { ListRowState } from "@/components/Shared/listTabs";
import { NoticeToast } from "@/components/Shared/NoticeToast";
import { usePanelCommonCopy } from "@/components/Shared/PanelCommonCopy";
import type { NoticeAction } from "@/components/Shared/useDismissibleNotice";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PreviewDeviceToggle,
  type PreviewDevice,
} from "@/lib/Modules/Pages/Components/PagePreview";
import { RevisionCompareBar } from "@/lib/Modules/Revisions/Components/RevisionCompareBar";
import { RevisionDiffPane } from "@/lib/Modules/Revisions/Components/RevisionDiffPane";
import {
  fillRevisionCopy,
  RevisionHistoryPanel,
  revisionShortId,
  type RevisionHistoryItem,
} from "@/lib/Modules/Revisions/Components/RevisionHistoryPanel";
import type {
  DraftRowKey,
  EditorHeaderState,
} from "@/lib/Modules/Revisions/Components/revisionEditorState";
import type { RevisionFieldChange } from "@/lib/Modules/Revisions/Components/revisionFieldChanges";
import type { useRevisionHistory } from "@/lib/Modules/Revisions/Components/useRevisionHistory";
import { editorCopyEn } from "@/lib/i18n/editorCopy";
import type { PanelDictionary, PublishingCopy } from "@/lib/i18n/panel";
import { cn } from "@/lib/utils";

/** Textos dos editores no idioma do painel; em teste isolado, inglês. */
export const useEditorCopy = () => usePanelCommonCopy()?.editor ?? editorCopyEn;

/** Código, ou a página como ele a mostra agora. */
export type EditorMode = "code" | "page";

/** Tamanho de tela da prévia e modo da área principal. */
export type EditorView = {
  mode: EditorMode;
  onMode: (mode: EditorMode) => void;
  device: PreviewDevice;
  onDevice: (device: PreviewDevice) => void;
  /** Modo Cores da página; ausente em Scripts, onde não há página própria para pintar. */
  colors?: { open: boolean; onToggle: () => void };
};

/**
 * Operação em andamento: `saving` e `publishing` trocam o texto do botão; `other` só trava. Com
 * qualquer uma, todos os controles ficam inertes (anti clique duplo).
 */
export type EditorHeaderBusy = "saving" | "publishing" | "other" | null;

/* -------------------------------------------------------------------------- */
/* 1. Barra                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Barra única do editor. "Salvar" e "Publicar" só existem quando há o que salvar ou publicar. No
 * celular a troca Código/Página desce para uma segunda linha e o tamanho de tela some.
 */
export function EditorHeader({
  back,
  busy = null,
  copy,
  dataHint,
  menu,
  name,
  onData,
  onPublish,
  onSave,
  row,
  state,
  view,
  viewer,
}: {
  back: { href: string; label: string };
  busy?: EditorHeaderBusy;
  copy: PublishingCopy;
  /** Dica do nome: o que o diálogo de dados muda. */
  dataHint: string;
  menu: RowMenuItem[];
  name: string;
  onData: () => void;
  onPublish: () => void;
  onSave: () => void;
  /** Situação do item, na mesma leitura das listas. */
  row: ListRowState;
  /** Saída de `getEditorHeaderState`. */
  state: EditorHeaderState;
  view: EditorView;
  viewer: PanelDictionary["pages"]["viewer"];
}) {
  const labels = useEditorCopy();
  const inert = busy !== null;
  return (
    <header className="border-border bg-card grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b px-3 py-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <div className="flex min-w-0 items-center gap-1.5">
        <Link
          aria-label={back.label}
          className={buttonVariants({ size: "icon", variant: "ghost" })}
          data-tip={back.label}
          href={back.href}
        >
          <ArrowLeft aria-hidden />
        </Link>
        <h1 className="min-w-0">
          <button
            aria-label={`${name}: ${dataHint}`}
            className="hover:bg-muted focus-visible:ring-ring/50 flex h-8 max-w-full items-center gap-1.5 rounded-lg px-2 text-sm font-semibold outline-none focus-visible:ring-3 disabled:opacity-60"
            data-testid="editor-data"
            data-tip={dataHint}
            disabled={state.paused || inert}
            type="button"
            onClick={onData}
          >
            <span className="truncate">{name}</span>
            <Settings2
              aria-hidden
              className="text-muted-foreground size-4 shrink-0"
            />
          </button>
        </h1>
        <span
          className="flex shrink-0 items-center gap-1.5 max-md:sr-only"
          data-testid="editor-state"
        >
          <StatePill
            busyLabel={state.unsaved ? labels.unsaved : undefined}
            row={row}
          />
          {row.agent ? <AgentMark /> : null}
        </span>
      </div>

      {state.paused ? (
        <span
          className="text-muted-foreground text-xs max-md:order-last max-md:col-span-2"
          data-testid="editor-paused-hint"
        >
          {copy.reasonInspecting}
        </span>
      ) : (
        <div
          aria-label={viewer.modeLabel}
          className="bg-muted flex rounded-lg p-0.5 max-md:order-last max-md:col-span-2"
          role="group"
        >
          {(
            [
              ["code", Code2],
              ["page", Eye],
            ] as const
          ).map(([key, Icon]) => (
            <Button
              aria-pressed={view.mode === key}
              className={cn(
                "max-md:flex-1",
                view.mode === key && "bg-card hover:bg-card shadow-sm",
              )}
              data-testid={`editor-mode-${key}`}
              key={key}
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => view.onMode(key)}
            >
              <Icon aria-hidden />
              {viewer[key]}
            </Button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end gap-1.5">
        {view.mode === "page" && !state.paused && view.colors ? (
          <Button
            aria-pressed={view.colors.open}
            className={cn(view.colors.open && "bg-muted text-foreground")}
            data-testid="editor-colors"
            size="sm"
            type="button"
            variant="ghost"
            onClick={view.colors.onToggle}
          >
            <Palette aria-hidden />
            <span className="max-md:sr-only">{viewer.colors.open}</span>
          </Button>
        ) : null}
        {view.mode === "page" && !state.paused ? (
          <div className="mr-1 max-md:hidden">
            <PreviewDeviceToggle
              copy={viewer}
              device={view.device}
              onChange={view.onDevice}
            />
          </div>
        ) : null}
        {state.canSave ? (
          <Button
            data-testid="editor-save"
            disabled={inert || state.paused}
            type="button"
            variant="outline"
            onClick={onSave}
          >
            {busy === "saving" ? copy.buttonSaving : labels.save}
          </Button>
        ) : null}
        {state.canPublish ? (
          <Button
            data-testid="editor-publish"
            disabled={inert || state.paused}
            type="button"
            variant="go"
            onClick={onPublish}
          >
            {busy === "publishing" ? copy.buttonPublishing : labels.publish}
          </Button>
        ) : null}
        {menu.length ? (
          <fieldset
            className="contents"
            data-testid="editor-menu"
            disabled={inert || state.paused}
          >
            <RowMenu
              items={menu.map((item) => ({
                ...item,
                disabled: item.disabled || inert || state.paused,
              }))}
              label={copy.moreActions}
              name={name}
            />
          </fieldset>
        ) : null}
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Erro e resultado                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Erro numa faixa sob a barra (fica até a próxima ação) e resultado no aviso flutuante, que some
 * sozinho. O texto já chega pronto: quem descreve o que aconteceu é o editor dono.
 */
export function EditorFeedback({
  action = null,
  busy = false,
  closeLabel,
  error,
  notice,
  onClose,
}: {
  action?: NoticeAction | null;
  /** Operação em curso: a ação do aviso não dispara de novo. */
  busy?: boolean;
  closeLabel: string;
  error: string | null;
  notice: string | null;
  onClose: () => void;
}) {
  return (
    <>
      {error ? (
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive shrink-0 border-b px-4 py-2 text-sm"
          role="alert"
        >
          {error}
        </div>
      ) : null}
      <NoticeToast
        action={busy ? null : action}
        closeLabel={closeLabel}
        notice={notice}
        onClose={onClose}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 3 e 4. Versões                                                              */
/* -------------------------------------------------------------------------- */

type History = Omit<
  ReturnType<typeof useRevisionHistory>,
  "version" | "restore"
>;

/**
 * Comparação rascunho → versão no lugar do código. O erro do histórico aparece aqui também, porque o
 * diálogo Versões já fechou quando a pessoa restaura.
 */
export function EditorComparison({
  copy,
  dirty,
  draftFingerprint,
  draftState,
  fieldChanges,
  formatDateTime,
  history,
  live,
  onRestore,
}: {
  copy: PanelDictionary["revisions"];
  dirty: boolean;
  draftFingerprint: string;
  draftState: DraftRowKey;
  fieldChanges: RevisionFieldChange[];
  formatDateTime: (value: string) => string;
  history: History;
  live: boolean;
  onRestore: (target: RevisionHistoryItem) => Promise<void>;
}) {
  const { selected } = history;
  const failure = history.conflict ? copy.conflict : history.errorMessage;
  return (
    // No celular a comparação inteira rola; em tela grande só o código rola.
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">
      {failure ? (
        <p
          className="text-destructive border-border shrink-0 border-b px-3 py-2 text-sm"
          role="alert"
        >
          {failure}
        </p>
      ) : null}
      {selected ? (
        <RevisionCompareBar
          busy={history.busy}
          copy={copy}
          dirty={dirty}
          draftFingerprint={draftFingerprint}
          fieldChanges={fieldChanges}
          formatDateTime={formatDateTime}
          lines={history.diffLines}
          live={live}
          replacesUnpublished={draftState === "draftUnpublished"}
          target={selected}
          onBack={history.closeView}
          onExpandAll={history.expandAll}
          onRestore={() => onRestore(selected)}
        />
      ) : null}
      <div className="h-96 shrink-0 lg:h-auto lg:min-h-0 lg:flex-1">
        <RevisionDiffPane
          ariaLabel={copy.versionCode}
          emptyLabel={copy.noDifference}
          expandAllSignal={history.expandAllSignal}
          foldedLabel={copy.foldedLines}
          footer={
            selected
              ? fillRevisionCopy(copy.readOnlyFooter, {
                  code: revisionShortId(selected.fingerprint),
                  author: selected.authorName,
                })
              : undefined
          }
          lines={history.diffLines}
        />
      </div>
    </div>
  );
}

/** Histórico de versões. Escolher uma abre a comparação; quem usa fecha o diálogo quando ela carrega. */
export function VersionsDialog({
  busy,
  closeLabel,
  content,
  copy,
  draftState,
  draftUpdatedAt,
  footer,
  formatDateTime,
  history,
  live,
  onClose,
  retentionLimit,
}: {
  busy: boolean;
  closeLabel: string;
  /** Código que está no editor, a base da comparação. */
  content: string;
  copy: PanelDictionary["revisions"];
  draftState: DraftRowKey;
  draftUpdatedAt: string;
  /** Quando e por quem o item foi criado. */
  footer?: string;
  formatDateTime: (value: string) => string;
  history: History;
  live: boolean;
  onClose: () => void;
  retentionLimit: number;
}) {
  return (
    <EditorDialog closeLabel={closeLabel} title={copy.title} onClose={onClose}>
      <RevisionHistoryPanel
        busy={history.busy || busy}
        conflict={history.conflict}
        copy={copy}
        draftState={draftState}
        draftUpdatedAt={draftUpdatedAt}
        errorMessage={history.errorMessage}
        formatDateTime={formatDateTime}
        items={history.items}
        live={live}
        retentionLimit={retentionLimit}
        retryable={history.retryable}
        selectedId={history.selectedId}
        status={history.status}
        onPin={(id, pinned) => void history.pin(id, pinned)}
        onRetry={() => void history.retry(content)}
        onSelect={(id) => {
          if (id === null) onClose();
          else void history.select(id, content);
        }}
      />
      {footer ? (
        <p className="text-muted-foreground text-xs">{footer}</p>
      ) : null}
    </EditorDialog>
  );
}

/** Diálogo dos editores. Os campos mudam o rascunho na hora; `doneLabel` só fecha. */
export function EditorDialog({
  children,
  className,
  closeLabel,
  doneLabel,
  error,
  onClose,
  title,
}: {
  children: ReactNode;
  className?: string;
  closeLabel: string;
  doneLabel?: string;
  /** O que falta para salvar, quando foi o salvar que abriu o diálogo. */
  error?: string | null;
  onClose: () => void;
  title: string;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn("sm:max-w-lg", className)}
        closeLabel={closeLabel}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="-mx-1 grid max-h-[65svh] grid-cols-1 gap-4 overflow-y-auto p-1">
          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}
          {children}
        </div>
        {doneLabel ? (
          <DialogFooter>
            <DialogClose render={<Button variant="go" />}>
              {doneLabel}
            </DialogClose>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
