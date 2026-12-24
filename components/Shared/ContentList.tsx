"use client";

/**
 * Peças da lista única de Páginas, Scripts e Split tests: cabeçalho em uma linha (busca, filtro e ação
 * principal), linha, linha da lixeira, estado, autoria e menu `⋯`.
 *
 * Lei das ações: a linha mostra o que se usa sempre; o resto fica no `⋯`, com a lixeira por último,
 * separada e em vermelho. Na lixeira, Restaurar vem antes e Excluir fica sozinho à direita.
 *
 * Larguras: abaixo de `sm` a linha tem dois níveis (nome em cima, estado embaixo) e só "Ver" e o `⋯`;
 * a data entra em `lg`. A coluna de ações tem largura fixa de `sm` em diante porque cada linha é uma
 * grade própria: com `auto`, o botão de publicar, que só existe em linha pendente, desalinharia tudo.
 */

import { Fragment, type HTMLAttributes, type ReactNode } from "react";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Bot,
  Check,
  CloudOff,
  ListFilter,
  MoreHorizontal,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";

import { ExpandingSearch } from "@/components/Shared/ExpandingSearch";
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

/**
 * Cabeçalho da lista em uma linha: título, o que espera publicação, busca, filtro e, em `children`, a
 * ação principal do módulo. O filtro ativo vira uma etiqueta que se tira com um toque, para ninguém
 * achar que sumiram itens. A ordenação por nome fica no mesmo menu: é rara e não merece um botão.
 */
export function ListBar({
  active,
  children,
  counts,
  disabled,
  onChange,
  onToggleSort,
  search,
  sortDir,
  tabs,
  title,
}: {
  active: ListTab;
  children?: ReactNode;
  /** Só os filtros com contagem conhecida: a lixeira depende de outra consulta. */
  counts: Partial<Record<ListTab, number>>;
  disabled: boolean;
  onChange: (tab: ListTab) => void;
  onToggleSort: () => void;
  search: { label: string; value: string; onChange: (value: string) => void };
  sortDir: NameSortDir;
  tabs: readonly ListTab[];
  title: string;
}) {
  const copy = useListCopy();
  const chipClass =
    "focus-visible:ring-ring/50 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm outline-none focus-visible:ring-2";
  return (
    <header
      className="flex shrink-0 flex-wrap items-center gap-2"
      data-testid="list-bar"
    >
      <h1 className="mr-2 text-2xl font-semibold tracking-tight">{title}</h1>
      <div className="order-last w-full empty:hidden sm:order-none sm:w-auto">
        {active !== "all" ? (
          <button
            className={cn(chipClass, "bg-muted border-border")}
            data-testid="active-filter"
            data-tip={copy.clearFilter}
            disabled={disabled}
            type="button"
            onClick={() => onChange("all")}
          >
            {copy.tabs[active]}
            <X aria-hidden className="size-3.5" />
            <span className="sr-only">{copy.clearFilter}</span>
          </button>
        ) : counts.pending ? (
          <button
            className={cn(chipClass, "border-brand/40 text-brand")}
            data-testid="pending-chip"
            disabled={disabled}
            type="button"
            onClick={() => onChange("pending")}
          >
            {copy.pendingCount.replace("{count}", String(counts.pending))}
          </button>
        ) : null}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <ExpandingSearch disabled={disabled} {...search} />
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={copy.filterLabel}
            data-testid="list-filter"
            data-tip={copy.filterLabel}
            disabled={disabled}
            render={<Button size="icon" variant="ghost" />}
          >
            <ListFilter aria-hidden className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-52">
            {tabs.map((tab) => (
              <Fragment key={tab}>
                {tab === "trash" ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem
                  aria-current={tab === active ? "true" : undefined}
                  className="gap-2.5 py-1.5"
                  data-tab={tab}
                  onClick={() => onChange(tab)}
                >
                  <Check
                    aria-hidden
                    className={cn(tab !== active && "invisible")}
                  />
                  <span className="flex-1">{copy.tabs[tab]}</span>
                  {counts[tab] === undefined ? null : (
                    <span className="text-muted-foreground text-xs tabular-nums">
                      {counts[tab]}
                    </span>
                  )}
                </DropdownMenuItem>
              </Fragment>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="gap-2.5 py-1.5"
              data-testid="list-sort-toggle"
              onClick={onToggleSort}
            >
              {sortDir === "asc" ? (
                <ArrowUpAZ aria-hidden />
              ) : (
                <ArrowDownAZ aria-hidden />
              )}
              {sortDir === "asc" ? copy.sortDesc : copy.sortAsc}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {children}
      </div>
    </header>
  );
}

/** Moldura das linhas; `<ul>` porque não há mais cabeçalho de colunas a relacionar. */
export function ContentRows({ children }: { children: ReactNode }) {
  return (
    <ul
      className="group/rows divide-border border-border bg-card divide-y overflow-hidden rounded-2xl border"
      data-testid="content-rows"
    >
      {children}
    </ul>
  );
}

/** Seleção de uma linha; o rótulo recebe o toque e repassa ao checkbox de 16px. */
export type RowSelection = {
  checked: boolean;
  disabled: boolean;
  label: string;
  name: string;
  onToggle: () => void;
};

function RowCheckbox({
  overMedia = false,
  selection,
}: {
  /**
   * Sobre a miniatura, só aparece quando serve: mouse na linha, foco, algo já marcado na lista ou tela
   * de toque, que não tem "passar o mouse".
   */
  overMedia?: boolean;
  selection?: RowSelection;
}) {
  if (!selection) return overMedia ? null : <span aria-hidden />;
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center justify-center",
        overMedia
          ? "bg-background/85 absolute top-0.5 left-0.5 size-7 rounded-md opacity-0 group-hover/row:opacity-100 group-has-[input:checked]/rows:opacity-100 has-focus-visible:opacity-100 pointer-coarse:opacity-100"
          : "size-8",
      )}
    >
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
  drag,
  media,
  meta,
  selection,
  state,
  title,
}: {
  /** Ações visíveis e, por último, o `RowMenu`. */
  actions: ReactNode;
  detail: ReactNode;
  /** Torna a linha arrastável até uma pasta (`folderDragProps`). */
  drag?: HTMLAttributes<HTMLLIElement>;
  media: ReactNode;
  meta: ReactNode;
  /** Ausente para quem não pode agir em massa. */
  selection?: RowSelection;
  state: ReactNode;
  title: ReactNode;
}) {
  return (
    <li
      {...drag}
      className={cn(
        "group/row hover:bg-muted/40 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_6rem_12rem] sm:gap-x-4 lg:grid-cols-[auto_minmax(0,1fr)_6rem_6rem_12rem]",
        selection?.checked && "bg-primary/5",
      )}
      data-testid="content-row"
    >
      <div className="relative row-span-2 sm:row-span-1">
        <RowCheckbox overMedia selection={selection} />
        {media}
      </div>
      <div className="min-w-0" data-testid="row-title">
        <div className="flex min-w-0 items-center gap-1.5 font-medium">
          {title}
        </div>
        <div className="text-muted-foreground truncate text-xs">{detail}</div>
      </div>
      <div className="col-2 row-2 min-w-0 sm:col-auto sm:row-auto">{state}</div>
      <div className="text-muted-foreground hidden min-w-0 text-xs lg:block">
        {meta}
      </div>
      <div
        className="col-3 row-1 flex items-center justify-end gap-1 sm:col-auto sm:row-auto"
        data-testid="row-actions"
      >
        {actions}
      </div>
    </li>
  );
}

/** Ícone violeta ao lado do nome: a última mudança foi de um agente. */
export function AgentMark() {
  const label = useListCopy().byAgent;
  return (
    <span className="text-agent shrink-0" data-tip={label}>
      <Bot aria-hidden className="size-4" />
      <span className="sr-only">{label}</span>
    </span>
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

/**
 * Ponto e palavra: verde no ar, vazado fora do ar. Abaixo de `sm`, onde o botão de publicar não cabe,
 * o texto também diz que há mudança à espera.
 */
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
  const copy = useListCopy();
  const { states } = copy;
  const label =
    kind === "split"
      ? row.live
        ? states.active
        : states.paused
      : row.live
        ? states.live
        : states.draft;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 text-xs",
        row.live ? "text-foreground" : "text-muted-foreground",
      )}
      data-testid="row-state"
      role={busyLabel ? "status" : undefined}
    >
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full",
          row.live ? "bg-brand" : "border border-current",
        )}
      />
      <span className="truncate">{busyLabel ?? label}</span>
      {row.live && row.pending && !busyLabel ? (
        <span className="text-brand truncate sm:hidden">
          {copy.tabs.pending}
        </span>
      ) : null}
    </span>
  );
}

/** Quando mudou; quem mudou aparece ao passar o mouse e para o leitor de tela. */
export function RowWhen({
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
        ? copy.viaAgent.replace("{name}", () => change.by!)
        : copy.agent
      : change.by
    : fallback.by;
  const label = by ? copy.changedBy.replace("{name}", () => by) : undefined;
  return (
    <span className="block truncate" data-tip={label}>
      {format(change?.at ?? fallback.at)}
      {label ? <span className="sr-only">, {label}</span> : null}
    </span>
  );
}

export type RowMenuItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  /** Só a lixeira: vai depois do separador, em vermelho. */
  destructive?: boolean;
  onSelect: () => void;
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
  const copy = useListCopy();
  return (
    <Button
      aria-label={`${label}: ${name}`}
      className="text-brand hidden sm:inline-flex"
      data-tip={copy.pendingHint}
      disabled={disabled}
      type="button"
      variant="ghost"
      onClick={onClick}
    >
      {copy.publish}
    </Button>
  );
}

/** Menu `⋯` da linha. */
export function RowMenu({
  items,
  label,
  name,
}: {
  items: readonly RowMenuItem[];
  /** Nome do botão quando o menu é da tela, e não de uma linha. */
  label?: string;
  name: string;
}) {
  const copy = useListCopy();
  const buttonLabel = label ?? copy.actionsFor.replace("{name}", () => name);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={buttonLabel}
        data-tip={buttonLabel}
        render={<Button size="icon" variant="ghost" />}
      >
        <MoreHorizontal aria-hidden className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-48">
        {items.map((item) => (
          <Fragment key={item.key}>
            {item.destructive ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem
              className="gap-2.5 py-1.5"
              disabled={item.disabled}
              variant={item.destructive ? "destructive" : "default"}
              onClick={item.onSelect}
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
