"use client";

/**
 * Peças da lista única de Páginas, Scripts e Split tests: abas de filtro, linha, linha da lixeira,
 * selo de estado, autoria e menu `⋯`.
 *
 * Lei das ações: a linha mostra o que se usa sempre; o resto fica no `⋯`, com a lixeira por último,
 * separada e em vermelho. Na lixeira, Restaurar vem antes e Excluir fica sozinho à direita.
 *
 * Larguras: abaixo de `sm` a linha tem dois níveis (nome em cima, selo embaixo) e só "Ver" em ícone
 * e o `⋯`; a coluna do meio (pasta, escopo, tráfego) e a autoria entram em `xl`. A coluna de ações
 * tem largura fixa de `sm` em diante porque cada linha é uma grade própria: com `auto`, o botão de
 * publicar, que só existe em linha pendente, tiraria as colunas do alinhamento.
 */

import { Fragment, useRef, type ReactNode } from "react";
import {
  CloudOff,
  MoreHorizontal,
  Upload,
  type LucideIcon,
} from "lucide-react";

import { NameSortIcon } from "@/components/Shared/NameSortIcon";
import { usePanelCommonCopy } from "@/components/Shared/PanelCommonCopy";
import type { ListRowState, ListTab } from "@/components/Shared/listTabs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { listCopyEn, type ListCopy } from "@/lib/i18n/listCopy";
import type { ListLastChangeDto } from "@/lib/Modules/Revisions/listState";
import { cn } from "@/lib/utils";
import type { NameSortDir } from "@/lib/utils/nameSort";

/** Textos das listagens no idioma do painel; inglês fora do layout (testes isolados). */
export function useListCopy(): ListCopy {
  return usePanelCommonCopy()?.list ?? listCopyEn;
}

/** Abas com contagem, ordenação por nome e, em `children`, o filtro extra do módulo (pastas). */
export function ListToolbar({
  active,
  children,
  counts,
  disabled,
  onChange,
  onToggleSort,
  sortDir,
  tabs,
}: {
  active: ListTab;
  children?: ReactNode;
  /** Só as abas com contagem conhecida: a da lixeira depende de outra consulta. */
  counts: Partial<Record<ListTab, number>>;
  disabled: boolean;
  onChange: (tab: ListTab) => void;
  onToggleSort: () => void;
  sortDir: NameSortDir;
  tabs: readonly ListTab[];
}) {
  const copy = useListCopy();
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <div
        aria-label={copy.filterLabel}
        className="-mx-1 flex min-w-0 flex-1 basis-60 gap-1 overflow-x-auto p-1"
        data-testid="list-tabs"
        role="group"
      >
        {tabs.map((tab) => (
          <button
            aria-pressed={tab === active}
            className={cn(
              "focus-visible:ring-ring/50 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm outline-none focus-visible:ring-2",
              tab === active
                ? "bg-muted text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground",
            )}
            data-tab={tab}
            disabled={disabled}
            key={tab}
            type="button"
            onClick={() => onChange(tab)}
          >
            {copy.tabs[tab]}
            {counts[tab] === undefined ? null : (
              <span className="text-xs tabular-nums opacity-70">
                {counts[tab]}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {children}
        <Button
          aria-label={sortDir === "asc" ? copy.sortAsc : copy.sortDesc}
          data-testid="list-sort-toggle"
          type="button"
          variant="outline"
          onClick={onToggleSort}
        >
          {copy.sortName}
          <NameSortIcon sortDir={sortDir} />
        </Button>
      </div>
    </div>
  );
}

/** Moldura das linhas; `<ul>` porque não há mais cabeçalho de colunas a relacionar. */
export function ContentRows({ children }: { children: ReactNode }) {
  return (
    <ul
      className="divide-border border-border bg-card divide-y overflow-hidden rounded-2xl border"
      data-testid="content-rows"
    >
      {children}
    </ul>
  );
}

/** Seleção de uma linha; o rótulo de 32px recebe o toque e repassa ao checkbox de 16px. */
export type RowSelection = {
  checked: boolean;
  disabled: boolean;
  label: string;
  name: string;
  onToggle: () => void;
};

function RowCheckbox({ selection }: { selection?: RowSelection }) {
  if (!selection) return <span aria-hidden />;
  return (
    <label className="flex size-8 cursor-pointer items-center justify-center">
      <input
        aria-label={selection.label}
        checked={selection.checked}
        className="accent-primary size-4"
        disabled={selection.disabled}
        name={selection.name}
        type="checkbox"
        onChange={selection.onToggle}
      />
    </label>
  );
}

/** Linha de item ativo. A ordem do DOM é a de leitura e a do Tab. */
export function ContentRow({
  actions,
  detail,
  media,
  meta,
  middle,
  selection,
  state,
  title,
}: {
  /** Ações visíveis e, por último, o `RowMenu`. */
  actions: ReactNode;
  detail: ReactNode;
  media: ReactNode;
  meta: ReactNode;
  middle: ReactNode;
  /** Ausente para quem não pode agir em massa. */
  selection?: RowSelection;
  state: ReactNode;
  title: ReactNode;
}) {
  return (
    <li
      className={cn(
        "grid grid-cols-[2rem_auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-2 py-2.5 sm:grid-cols-[2rem_auto_minmax(0,1fr)_auto_10rem] xl:grid-cols-[2rem_auto_minmax(0,1.6fr)_minmax(0,1fr)_12rem_minmax(0,1fr)_10rem]",
        selection?.checked && "bg-primary/5",
      )}
      data-testid="content-row"
    >
      <RowCheckbox selection={selection} />
      <div className="row-span-2 sm:row-span-1">{media}</div>
      <div className="min-w-0" data-testid="row-title">
        <div className="truncate font-medium">{title}</div>
        <div className="text-muted-foreground truncate text-xs">{detail}</div>
      </div>
      <div className="text-muted-foreground hidden min-w-0 text-sm xl:block">
        {middle}
      </div>
      <div className="col-3 row-2 min-w-0 sm:col-auto sm:row-auto">{state}</div>
      <div className="text-muted-foreground hidden min-w-0 text-xs xl:block">
        {meta}
      </div>
      <div
        className="col-4 row-1 flex items-center justify-end gap-1 sm:col-auto sm:row-auto"
        data-testid="row-actions"
      >
        {actions}
      </div>
    </li>
  );
}

/** Linha da lixeira. `remove` só existe para quem pode excluir para sempre. */
export function TrashRow({
  deleted,
  detail,
  remove,
  restore,
  selection,
  title,
}: {
  /** Quem moveu para a lixeira e quando. */
  deleted: { by: string; at: string };
  detail: ReactNode;
  remove?: { label: string; disabled: boolean; onClick: () => void };
  restore: { label: string; disabled: boolean; onClick: () => void };
  selection?: RowSelection;
  title: string;
}) {
  return (
    <li
      className={cn(
        "grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-2 py-2.5 md:grid-cols-[2rem_minmax(0,1fr)_minmax(7rem,12rem)_auto_auto]",
        selection?.checked && "bg-primary/5",
      )}
      data-testid="trash-row"
    >
      <RowCheckbox selection={selection} />
      <div className="col-span-2 min-w-0 md:col-span-1" data-testid="row-title">
        <div className="truncate font-medium">{title}</div>
        <div className="text-muted-foreground truncate text-xs">{detail}</div>
      </div>
      <div className="text-muted-foreground hidden min-w-0 text-xs md:block">
        <div className="truncate">{deleted.by}</div>
        <div className="truncate">{deleted.at}</div>
      </div>
      <Button
        className="col-2 justify-self-start md:col-auto"
        disabled={restore.disabled}
        type="button"
        variant="outline"
        onClick={restore.onClick}
      >
        {restore.label}
      </Button>
      {remove ? (
        <Button
          disabled={remove.disabled}
          type="button"
          variant="destructive"
          onClick={remove.onClick}
        >
          {remove.label}
        </Button>
      ) : null}
    </li>
  );
}

/** Quadro de 72x48 à esquerda do nome: imagem da página ou ícone do módulo. */
export function RowMedia({
  icon: Icon,
  src,
}: {
  icon: LucideIcon;
  src?: string | null;
}) {
  return (
    <span className="bg-muted text-muted-foreground border-border flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg border sm:w-[4.5rem]">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL livre do HTML da página
        <img
          alt=""
          className="size-full object-cover"
          decoding="async"
          loading="lazy"
          src={src}
        />
      ) : (
        <Icon aria-hidden className="size-4" />
      )}
    </span>
  );
}

/** Verde: no ar. Violeta: mudança do agente à espera. Neutro: rascunho. O texto diz o mesmo. */
export function StatePill({
  busyLabel,
  kind = "publishable",
  row,
}: {
  /** Troca o texto enquanto a própria linha publica ou sai do ar. */
  busyLabel?: string;
  kind?: "publishable" | "split";
  row: ListRowState;
}) {
  const { states } = useListCopy();
  const agent = Boolean(row.agent && row.pending);
  const label =
    kind === "split"
      ? row.live
        ? states.active
        : states.paused
      : row.live
        ? agent
          ? states.liveAgent
          : row.pending
            ? states.livePending
            : states.live
        : agent
          ? states.draftAgent
          : states.draft;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs",
        agent
          ? "bg-agent/12 text-agent"
          : row.live
            ? "bg-brand/12 text-brand"
            : "bg-muted text-muted-foreground",
      )}
      data-testid="row-state"
      role={busyLabel ? "status" : undefined}
    >
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
      <span className="truncate">{busyLabel ?? label}</span>
    </span>
  );
}

/** Quem mudou por último e quando; sem registro, cai no autor e na data recebidos. */
export function RowAuthor({
  change,
  fallback,
  format,
}: {
  change?: ListLastChangeDto | null;
  fallback: { by?: string | null; at: string };
  format: (value: string) => string;
}) {
  const copy = useListCopy();
  const by = change
    ? change.source === "MCP"
      ? change.by
        ? copy.viaAgent.replace("{name}", change.by)
        : copy.agent
      : change.by
    : fallback.by;
  return (
    <>
      <div className="truncate">{by ?? "—"}</div>
      <div className="truncate">{format(change?.at ?? fallback.at)}</div>
    </>
  );
}

export type RowMenuItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  /** Só a lixeira: vai depois do separador, em vermelho. */
  destructive?: boolean;
  /**
   * O item abre um popover preso ao botão `⋯`: o menu não devolve o foco ao fechar, senão o popover
   * perderia o foco recém-recebido e fecharia.
   */
  opensPopover?: boolean;
  onSelect: (trigger: HTMLButtonElement | null) => void;
};

/**
 * Publicar e tirar do ar no menu `⋯`: item no ar com pendência oferece os dois; sem pendência, só
 * tirar; fora do ar, só colocar.
 */
export function publishMenuItems({
  copy,
  disabled,
  live,
  onTurnOff,
  onTurnOn,
  pending,
  publishChangesLabel,
}: {
  copy: { switchTurnOn: string; switchTurnOff: string };
  disabled: boolean;
  live: boolean;
  onTurnOff: () => void;
  onTurnOn: () => void;
  pending: boolean;
  publishChangesLabel: string;
}): RowMenuItem[] {
  return [
    ...(!live || pending
      ? [
          {
            key: "publish",
            label: live ? publishChangesLabel : copy.switchTurnOn,
            icon: Upload,
            disabled,
            onSelect: onTurnOn,
          },
        ]
      : []),
    ...(live
      ? [
          {
            key: "unpublish",
            label: copy.switchTurnOff,
            icon: CloudOff,
            disabled,
            onSelect: onTurnOff,
          },
        ]
      : []),
  ];
}

/** Publicar direto da linha pendente; abaixo de `sm` a ação fica só no `⋯`. */
export function PublishButton({
  disabled,
  label,
  name,
  onClick,
}: {
  disabled: boolean;
  label: string;
  name: string;
  onClick: () => void;
}) {
  return (
    <Button
      aria-label={`${label}: ${name}`}
      className="hidden sm:inline-flex"
      disabled={disabled}
      size="icon"
      title={label}
      type="button"
      variant="ghost"
      onClick={onClick}
    >
      <Upload aria-hidden className="size-4" />
    </Button>
  );
}

/** Menu `⋯` da linha. */
export function RowMenu({
  items,
  name,
}: {
  items: readonly RowMenuItem[];
  name: string;
}) {
  const copy = useListCopy();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const keepFocusRef = useRef(false);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={copy.actionsFor.replace("{name}", name)}
        ref={triggerRef}
        render={<Button size="icon" variant="ghost" />}
      >
        <MoreHorizontal aria-hidden className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-auto min-w-48"
        finalFocus={() => {
          const restore = !keepFocusRef.current;
          keepFocusRef.current = false;
          return restore;
        }}
      >
        {items.map((item) => (
          <Fragment key={item.key}>
            {item.destructive ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem
              className="gap-2.5 py-1.5"
              disabled={item.disabled}
              variant={item.destructive ? "destructive" : "default"}
              onClick={() => {
                keepFocusRef.current = Boolean(item.opensPopover);
                item.onSelect(triggerRef.current);
              }}
            >
              <item.icon aria-hidden />
              {item.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
