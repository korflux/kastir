"use client";

/**
 * Balão do modo Cores, aberto junto do ponto clicado na prévia. Dois passos:
 *
 *   1. Lista: as cores do ponto, da frente para o fundo. Como a lista traz tudo o que está
 *      empilhado ali, não é preciso acertar o elemento certo.
 *   2. Troca: as cores da própria página ou uma livre, com Desfazer no rodapé.
 *
 * Só escolhe: quem pinta a página e muda o código é `PagePreview`.
 */
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Pipette,
  TriangleAlert,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverArrow, PopoverContent } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  blend,
  colorKey,
  contrastRatio,
  parseColor,
  recolor,
  toHex,
  type PageColor,
} from "@/lib/Modules/Pages/pageColors";
import { cn } from "@/lib/utils";

type ColorsCopy = PanelDictionary["pages"]["viewer"]["colors"];

const ROLES = [
  "text",
  "background",
  "gradient",
  "border",
  "shadow",
  "icon",
  "other",
] as const;
const PLACES = ["button", "title", "page", "block"] as const;

type PointItem = {
  /** Número da cor; -1 é um fundo que não vem do código, só para o contraste. */
  index: number;
  role: (typeof ROLES)[number];
  on: (typeof PLACES)[number];
};

export type ColorPoint = {
  items: PointItem[];
  /** Imagem trocável sob o clique, ou -1. */
  image: number;
  /** Onde o balão se apoia, em pixels da página: a altura do item clicado, ou só o ponto. */
  x: number;
  top: number;
  bottom: number;
  /** Quantas cores o código tinha: com outro total, os números já não valem. */
  total: number;
};

/** Contraste mínimo da WCAG para texto comum. */
const MIN_CONTRAST = 4.5;

/** Confere a resposta da moldura, que roda ao lado do código da página. `null` se não serve. */
export function readColorPoint(
  message: Record<string, unknown>,
  total: number,
): ColorPoint | null {
  const { items, image, x, top, bottom } = message;
  if (![x, top, bottom].every(Number.isFinite)) return null;
  if (!Array.isArray(items) || items.length > 30) return null;
  const valid = items.every(
    (item) =>
      item &&
      typeof item === "object" &&
      Number.isInteger(item.index) &&
      item.index >= -1 &&
      item.index < total &&
      ROLES.includes(item.role) &&
      PLACES.includes(item.on),
  );
  if (!valid) return null;
  return {
    items: items as PointItem[],
    image: Number.isInteger(image) ? (image as number) : -1,
    x: x as number,
    top: top as number,
    bottom: bottom as number,
    total,
  };
}

/** Texto ilegível sobre o que está atrás dele. Fundo que não se conhece não gera aviso. */
function isHardToRead(
  items: PointItem[],
  valueOf: (index: number) => string,
): boolean {
  const start = items.findIndex(({ role }) => role === "text");
  const text = start < 0 ? null : parseColor(valueOf(items[start].index));
  if (!text) return false;
  const layers = [];
  for (const { index, role } of items.slice(start + 1)) {
    if (role === "other" || role === "gradient") return false;
    if (role !== "background") continue;
    const layer = parseColor(valueOf(index));
    if (!layer) return false;
    layers.push(layer);
    if (layer.a === 1) break;
  }
  const base = layers.pop();
  if (base?.a !== 1) return false;
  const back = layers.reduceRight((under, layer) => blend(layer, under), base);
  return contrastRatio(blend(text, back), back) < MIN_CONTRAST;
}

/** Amostra da cor; o xadrez por baixo só aparece quando ela é transparente. */
function Swatch({ value }: { value: string }) {
  const seeThrough = (parseColor(value)?.a ?? 1) < 1;
  return (
    <span
      aria-hidden
      className={cn(
        "border-muted-foreground/50 size-7.5 shrink-0 overflow-hidden rounded-[9px] border",
        seeThrough &&
          "bg-[repeating-conic-gradient(var(--color-muted-foreground)_0_25%,transparent_0_50%)] bg-size-[8px_8px]",
      )}
      style={seeThrough ? undefined : { backgroundColor: value }}
    >
      {seeThrough ? (
        <span className="block size-full" style={{ backgroundColor: value }} />
      ) : null}
    </span>
  );
}

/** Sem a transparência, que é sempre a da cor trocada. */
function solid(value: string): string {
  const color = parseColor(value);
  return color ? toHex({ ...color, a: 1 }) : value;
}

type ValueFor = (previous: string) => string | null;

export function PreviewColors({
  anchor,
  colors,
  copy,
  point,
  onClose,
  onCommit,
  onFocus,
  onPaint,
  onSwapImage,
  onUndo,
}: {
  /** Lugar clicado, em pixels da janela. */
  anchor: () => DOMRect;
  colors: PageColor[];
  copy: ColorsCopy;
  point: ColorPoint;
  onClose: () => void;
  /** Devolve false quando nada mudou. */
  onCommit: (indexes: number[], valueFor: ValueFor) => boolean;
  /** Contorna na página o que usa estas cores. Lista vazia limpa. */
  onFocus: (indexes: number[]) => void;
  /** Mostra a cor enquanto ela é escolhida. */
  onPaint: (indexes: number[], valueFor: ValueFor) => void;
  onSwapImage: (index: number) => void;
  onUndo: () => void;
}) {
  const [selected, setSelected] = useState<PointItem | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // As mais usadas primeiro: costumam ser as da marca. Fica como estava ao abrir, para a cor
  // antiga continuar à mão depois da troca.
  const [palette] = useState(() => {
    const count = new Map<string, number>();
    for (const { value } of colors)
      count.set(solid(value), (count.get(solid(value)) ?? 0) + 1);
    return [...count].sort(([, a], [, b]) => b - a).map(([value]) => value);
  });

  const nameOf = ({ index, role, on }: PointItem) => {
    const { names } = copy;
    if (role === "text")
      return on === "button"
        ? names.textButton
        : on === "title"
          ? names.textTitle
          : names.text;
    if (role === "background") {
      if ((parseColor(colors[index].value)?.a ?? 1) < 1) return names.veil;
      return on === "button"
        ? names.backgroundButton
        : on === "page"
          ? names.backgroundPage
          : names.background;
    }
    return role === "other" ? names.background : names[role];
  };
  const rows = point.items.filter(({ index }) => index >= 0);

  const go = (item: PointItem | null) => {
    setSelected(item);
    onFocus(item ? [item.index] : []);
    // O botão clicado some; o foco vai para o título do passo novo.
    titleRef.current?.focus();
  };

  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverContent
        align="center"
        anchor={{ getBoundingClientRect: anchor }}
        aria-label={copy.atPoint}
        className="w-64 overflow-visible p-0 text-sm"
        data-testid="preview-colors"
        initialFocus={titleRef}
        sideOffset={14}
      >
        <PopoverArrow />
        <div className="relative max-h-[min(var(--available-height),28rem)] overflow-y-auto rounded-xl p-1.5">
          <div className="flex h-9 items-center gap-1">
            {selected ? (
              <Button
                aria-label={copy.back}
                size="icon-sm"
                type="button"
                variant="ghost"
                onClick={() => go(null)}
              >
                <ArrowLeft aria-hidden />
              </Button>
            ) : null}
            <h2
              className={cn(
                "min-w-0 flex-1 truncate outline-none",
                selected
                  ? "font-medium"
                  : "text-muted-foreground px-2 text-[13px]",
              )}
              ref={titleRef}
              tabIndex={-1}
            >
              {selected ? nameOf(selected) : copy.atPoint}
            </h2>
            <Button
              aria-label={copy.close}
              size="icon-sm"
              type="button"
              variant="ghost"
              onClick={onClose}
            >
              <X aria-hidden />
            </Button>
          </div>

          {selected ? (
            <ColorChange
              colors={colors}
              copy={copy}
              index={selected.index}
              palette={palette}
              warning={isHardToRead(
                point.items,
                (index) => colors[index].value,
              )}
              onCommit={onCommit}
              onPaint={onPaint}
              onUndo={onUndo}
            />
          ) : (
            <>
              <ul>
                {rows.map((item, position) => (
                  <li key={position}>
                    <button
                      className="group hover:bg-muted focus-visible:ring-ring/50 flex h-11.5 w-full items-center gap-3 rounded-lg px-2 text-left outline-none focus-visible:ring-3"
                      type="button"
                      onBlur={() => onFocus([])}
                      onClick={() => go(item)}
                      onFocus={() => onFocus([item.index])}
                      onMouseEnter={() => onFocus([item.index])}
                      onMouseLeave={() => onFocus([])}
                    >
                      <Swatch value={colors[item.index].value} />
                      <span className="min-w-0 flex-1 truncate">
                        {nameOf(item)}
                      </span>
                      <ChevronRight
                        aria-hidden
                        className="text-muted-foreground size-4 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                      />
                    </button>
                  </li>
                ))}
              </ul>
              {rows.length === 0 && point.image < 0 ? (
                <p className="text-muted-foreground px-2 pb-2">
                  {copy.nothingAtPoint}
                </p>
              ) : null}
              {point.image >= 0 ? (
                <div className="flex flex-col items-start gap-2 px-2 pt-1 pb-2">
                  <p className="text-muted-foreground text-[13px]">
                    {copy.inImage}
                  </p>
                  <Button
                    size="sm"
                    type="button"
                    variant="outline"
                    onClick={() => onSwapImage(point.image)}
                  >
                    {copy.swapImage}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Segundo passo: a cor nova. Cada escolha já vale no código. */
function ColorChange({
  colors,
  copy,
  index,
  palette,
  warning,
  onCommit,
  onPaint,
  onUndo,
}: {
  colors: PageColor[];
  copy: ColorsCopy;
  index: number;
  palette: string[];
  warning: boolean;
} & Pick<
  Parameters<typeof PreviewColors>[0],
  "onCommit" | "onPaint" | "onUndo"
>) {
  const [everywhere, setEverywhere] = useState(false);
  /** Lugares da última troca. Continuam os mesmos nas seguintes: a cor nova pode já existir em outros. */
  const [changed, setChanged] = useState<number[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const key = colorKey(colors[index].value);
  const current = solid(colors[index].value);
  const same = colors.flatMap(({ value }, other) =>
    colorKey(value) === key ? [other] : [],
  );
  const targets = changed ?? (everywhere ? same : [index]);

  const commit = (value: string) => {
    if (onCommit(targets, (previous) => recolor(previous, value)))
      setChanged(targets);
  };

  // O seletor do navegador avisa a cada movimento (`input`) e uma vez ao fechar (`change`). O React
  // junta os dois em `onChange`; o código só deve mudar no segundo.
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const finish = () => commitRef.current(input.value);
    input.addEventListener("change", finish);
    return () => input.removeEventListener("change", finish);
  }, []);
  // O campo não é controlado, para o React não brigar com o seletor aberto.
  useEffect(() => {
    if (inputRef.current) inputRef.current.value = current;
  }, [current]);

  return (
    <>
      <div className="grid grid-cols-6 gap-2 p-2">
        {[...new Set([...palette, current])].map((value) => {
          const active = value === current;
          return (
            <button
              aria-label={copy.use.replace("{color}", value)}
              aria-pressed={active}
              className="border-muted-foreground/50 focus-visible:ring-ring/50 aria-pressed:outline-foreground grid h-8 place-items-center rounded-[9px] border outline-offset-2 outline-transparent focus-visible:ring-3 aria-pressed:outline-2"
              key={value}
              style={{ backgroundColor: value }}
              type="button"
              onClick={() => commit(value)}
            >
              {active ? <CheckOn value={value} /> : null}
            </button>
          );
        })}
        <label className="bg-muted focus-within:ring-ring/50 relative grid h-8 cursor-pointer place-items-center rounded-[9px] focus-within:ring-3">
          <Pipette aria-hidden className="size-4" />
          <input
            aria-label={copy.custom}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            defaultValue={current}
            ref={inputRef}
            title={copy.custom}
            type="color"
            onInput={(event) => {
              const { value } = event.currentTarget;
              onPaint(targets, (previous) => recolor(previous, value));
            }}
          />
        </label>
      </div>
      <p
        className="text-destructive flex items-center gap-1.5 px-2 text-[13px] not-empty:pb-2"
        role="status"
      >
        {warning ? (
          <>
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            {copy.lowContrast}
          </>
        ) : null}
      </p>
      {changed ? (
        <div className="border-border mx-0.5 flex items-center gap-2 border-t px-1.5 pt-2 pb-1 text-[13px]">
          <Check aria-hidden className="text-brand size-4" />
          <span className="flex-1" role="status">
            {copy.changed}
          </span>
          <Button
            className="text-brand"
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => {
              onUndo();
              setChanged(null);
            }}
          >
            {copy.undo}
          </Button>
        </div>
      ) : same.length > 1 ? (
        <label className="border-border mx-0.5 flex items-center justify-between gap-2 border-t px-1.5 pt-2.5 pb-1.5 text-[13px]">
          {copy.everywhere.replace("{count}", String(same.length))}
          <Switch
            checked={everywhere}
            className="data-checked:bg-brand"
            onCheckedChange={setEverywhere}
          />
        </label>
      ) : null}
    </>
  );
}

/** Marca da cor atual, em preto ou branco: o que contrastar mais com ela. */
function CheckOn({ value }: { value: string }) {
  const color = parseColor(value);
  const black = { r: 0, g: 0, b: 0, a: 1 };
  const dark = !color || contrastRatio(color, black) > 4.58;
  return (
    <Check
      aria-hidden
      className={cn("size-4", dark ? "text-black" : "text-white")}
    />
  );
}
