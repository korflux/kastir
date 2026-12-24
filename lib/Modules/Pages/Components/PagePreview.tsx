"use client";

/**
 * Prévia da página dentro do painel, usada pelo modo Página do editor e pelo botão "Ver" da lista.
 *
 *   - `PagePreview`: pede ao servidor o HTML compilado do rascunho e o entrega à moldura isolada
 *     (ver `app/api/admin/pages/preview/route.ts`), na largura do aparelho escolhido.
 *     Com `editing`, textos, imagens e cores (`PreviewColors.tsx`) se trocam na própria página.
 *   - `PreviewDeviceToggle`: Computador, Tablet ou Celular.
 *   - `PagePreviewDialog`: as duas peças num diálogo, para ver sem sair da lista.
 */

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ExternalLink,
  Monitor,
  Pencil,
  Smartphone,
  Tablet,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PanelDictionary } from "@/lib/i18n/panel";
import type { TextChange } from "@/lib/Modules/Pages/Components/PageEditor";
import {
  PreviewColors,
  readColorPoint,
  type ColorPoint,
} from "@/lib/Modules/Pages/Components/PreviewColors";
import {
  escapeText,
  findEditableTexts,
  normalizeText,
} from "@/lib/Modules/Pages/editableContent";
import { findPageColors } from "@/lib/Modules/Pages/pageColors";
import { requestJson, type ApiError } from "@/lib/requestJson";
import { cn } from "@/lib/utils";

type ViewerCopy = PanelDictionary["pages"]["viewer"];

export type PreviewDevice = "computer" | "tablet" | "phone";

const DEVICES = [
  { key: "computer", width: 1280, Icon: Monitor },
  { key: "tablet", width: 768, Icon: Tablet },
  { key: "phone", width: 390, Icon: Smartphone },
] as const;

/** Escolha da largura simulada; o botão ativo é anunciado por `aria-pressed`. */
export function PreviewDeviceToggle({
  copy,
  device,
  onChange,
}: {
  copy: ViewerCopy;
  device: PreviewDevice;
  onChange: (device: PreviewDevice) => void;
}) {
  return (
    <div aria-label={copy.deviceLabel} className="flex gap-0.5" role="group">
      {DEVICES.map(({ key, Icon }) => (
        <Button
          aria-label={copy[key]}
          aria-pressed={device === key}
          className={cn(device === key && "bg-muted text-foreground")}
          key={key}
          size="icon-sm"
          data-tip={copy[key]}
          type="button"
          variant="ghost"
          onClick={() => onChange(key)}
        >
          <Icon aria-hidden />
        </Button>
      ))}
    </div>
  );
}

/** Folha de estilo ou script de outro endereço: a CSP da prévia não os carrega. */
const EXTERNAL_ASSET =
  /<(?:script\b[^>]*\bsrc|link\b[^>]*\bhref)\s*=\s*["']?(?:https?:)?\/\//i;

/** Só com `editing`: textos na ordem das marcas, quantas cores há e a rolagem a retomar. */
type FrameEdit = { texts: string[]; colors: number; y: number };

type Result =
  | { status: "loading" }
  | {
      status: "ready";
      html: string;
      /** Moldura nova a cada resposta, mesmo com HTML igual: a anterior pode ter sido editada. */
      version: number;
      edit?: FrameEdit;
    }
  | { status: "error"; tooMany: boolean };

/** Trocas pedidas com um clique na página; quem as aplica é o editor de código. */
export type PreviewEditing = {
  /** Devolve false quando o código mudou e a troca não pôde ser feita. */
  onText: (change: TextChange) => boolean;
  /** Posição da imagem entre as referências de mídia do código. */
  onImage: (index: number) => void;
  /** Como `onText`, para uma cor em um ou mais lugares, num passo só. */
  onColors: (changes: TextChange[]) => boolean;
  /** Modo Cores: o clique lista as cores do ponto em vez de editar o texto. */
  colorsOpen: boolean;
  /** Desfaz a última troca de `onColors`. */
  onUndoColors: () => void;
};

/** Valor novo a partir do que está escrito no código; `null` quando não há troca possível. */
type ValueFor = (previous: string) => string | null;

/** Teto de um texto digitado na página; acima dele a mensagem da moldura é ignorada. */
const MAX_TEXT_LENGTH = 20_000;
const HINT_KEY = "kastir-preview-edit-hint";
const LOCKED_NOTICE_MS = 5_000;

/** O convite some para sempre, neste navegador, depois da primeira troca. */
function readHint(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === null;
  } catch {
    return true;
  }
}

/**
 * Página renderizada. `content` é o texto do editor, salvo ou não; sem ele o servidor usa o
 * rascunho salvo de `pageId`. A largura do aparelho é real (a página responde como na tela
 * simulada) e o conjunto é reduzido por escala quando não cabe.
 */
export function PagePreview({
  copy,
  device,
  pageId,
  content: rawContent,
  script,
  editing,
  title,
}: {
  copy: ViewerCopy;
  device: PreviewDevice;
  pageId?: string;
  content?: string;
  /** Script em edição, mostrado na página salva `pageId` no lugar da versão publicada dele. */
  script?: {
    id: string;
    location: "HEADER" | "BODY_START" | "BODY_END";
    content: string;
    priority: number | null;
  };
  /** Liga a troca por clique; exige `content`. */
  editing?: PreviewEditing;
  /** Nome acessível do iframe. */
  title: string;
}) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>({ status: "loading" });

  useEffect(() => {
    const element = areaRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setArea({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const editable = Boolean(editing) || undefined;
  // O editor de código troca `\r\n` por `\n`; sem fazer o mesmo, as posições não bateriam.
  const content = editing ? rawContent?.replace(/\r\n?/g, "\n") : rawContent;
  const bodyFor = (source: string | undefined) =>
    JSON.stringify({ pageId, content: source, script, editable });
  const body = bodyFor(content);
  /** Pedido que a moldura já mostra, contando as trocas feitas nela: igual a ele, não recarrega. */
  const shownRef = useRef<string | null>(null);
  const scrollRef = useRef(0);
  const [hint, setHint] = useState(readHint);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (!locked) return;
    const timer = setTimeout(() => setLocked(false), LOCKED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [locked]);

  const colorsOpen = Boolean(editing?.colorsOpen);
  const colors = useMemo(
    () => (colorsOpen && content ? findPageColors(content) : []),
    [colorsOpen, content],
  );
  /** Último clique no modo Cores; `id` separa dois cliques no mesmo lugar. */
  const [point, setPoint] = useState<(ColorPoint & { id: number }) | null>(
    null,
  );
  /** Quanto a página rolou desde o clique: o balão acompanha o ponto. */
  const [scrolled, setScrolled] = useState(0);
  /** Última troca de cor, para o Desfazer do balão voltar a página sem recarregar. */
  const lastColorsRef = useRef<{
    body: string;
    colors: Array<{ index: number; value: string }>;
  } | null>(null);
  const portRef = useRef<MessagePort | null>(null);
  useEffect(() => {
    portRef.current?.postMessage({ type: "mode", colors: colorsOpen });
  }, [colorsOpen]);

  /** Aplica no código a troca que a moldura já mostra; se o código mudou, mostra a página de novo. */
  const applyShown = (next: string | null, change: () => boolean) => {
    shownRef.current = next === null ? null : bodyFor(next);
    if (change()) return true;
    shownRef.current = null;
    setAttempt((attempt) => attempt + 1);
    return false;
  };

  const commitColors = (indexes: number[], valueFor: ValueFor) => {
    if (!editing || content === undefined || shownRef.current !== body)
      return false;
    const changes = indexes.flatMap((index) => {
      const { from, to, value } = colors[index];
      const insert = valueFor(value);
      return insert && insert !== value
        ? [{ from, to, expected: value, insert }]
        : [];
    });
    if (!changes.length) return false;
    let next = "";
    let last = 0;
    for (const { from, to, insert } of changes.toSorted(
      (a, b) => a.from - b.from,
    )) {
      next += content.slice(last, from) + insert;
      last = to;
    }
    // O número de cada cor não muda: uma cor dá lugar a outra, na mesma posição da lista.
    if (
      !applyShown(next + content.slice(last), () => editing.onColors(changes))
    )
      return false;
    lastColorsRef.current = {
      body,
      colors: indexes.map((index) => ({ index, value: colors[index].value })),
    };
    paintColors(indexes, valueFor);
    return true;
  };
  const undoColors = () => {
    const last = lastColorsRef.current;
    if (!editing || !last) return;
    lastColorsRef.current = null;
    shownRef.current = last.body;
    editing.onUndoColors();
    portRef.current?.postMessage({ type: "paint", colors: last.colors });
  };
  /** Mostra a cor na página sem mudar o código. */
  const paintColors = (indexes: number[], valueFor: ValueFor) =>
    portRef.current?.postMessage({
      type: "paint",
      colors: indexes.map((index) => ({
        index,
        value: valueFor(colors[index].value),
      })),
    });

  /** Mensagem da moldura. A página é código de terceiros: tudo é conferido contra o código. */
  const handleFrameMessage = (data: unknown) => {
    if (!editing || content === undefined || !data || typeof data !== "object")
      return;
    const message = data as Record<string, unknown>;
    if (message.type === "locked") {
      setLocked(true);
      return;
    }
    // A página vai recarregar com um código mais novo: os números dela já não valem.
    if (shownRef.current !== body) return;
    if (message.type === "colors") {
      if (!colorsOpen) return;
      if (typeof message.y === "number") scrollRef.current = message.y;
      const read = readColorPoint(message, colors.length);
      if (read) {
        setPoint({ ...read, id: (point?.id ?? 0) + 1 });
        setScrolled(0);
      }
      return;
    }
    if (message.type === "scroll") {
      if (typeof message.y !== "number") return;
      if (point) setScrolled(scrolled + message.y - scrollRef.current);
      scrollRef.current = message.y;
      return;
    }
    const { index, y, value } = message;
    if (typeof index !== "number" || !Number.isInteger(index)) return;
    if (typeof y === "number") scrollRef.current = y;

    if (message.type === "image") {
      editing.onImage(index);
    } else if (
      message.type === "text" &&
      typeof value === "string" &&
      value.length <= MAX_TEXT_LENGTH
    ) {
      const range = findEditableTexts(content)[index];
      if (!range) return;
      const { from, to } = range;
      const text = normalizeText(value);
      const insert = escapeText(text);
      // Texto apagado some da contagem e muda os números seguintes: nesse caso recarrega.
      const next = text.trim()
        ? content.slice(0, from) + insert + content.slice(to)
        : null;
      const expected = content.slice(from, to);
      if (
        !applyShown(next, () => editing.onText({ from, to, expected, insert }))
      )
        return;
    } else return;

    setLocked(false);
    setHint(false);
    try {
      localStorage.setItem(HINT_KEY, "1");
    } catch {
      // Sem armazenamento o convite volta na próxima vez.
    }
  };

  useEffect(() => {
    if (shownRef.current === body) return;
    let current = true;
    requestJson<{ html: string }>("/api/admin/pages/preview", {
      method: "POST",
      body,
    })
      .then(({ html }) => {
        if (!current) return;
        shownRef.current = body;
        const { content: source, editable: marked } = JSON.parse(body);
        setResult((previous) => ({
          status: "ready",
          html,
          version: previous.status === "ready" ? previous.version + 1 : 0,
          edit: marked && {
            texts: findEditableTexts(source).map(({ value }) => value),
            colors: findPageColors(source).length,
            y: scrollRef.current,
          },
        }));
      })
      .catch((error: ApiError) => {
        if (current)
          setResult({
            status: "error",
            tooMany: error.code === "RATE_LIMITED",
          });
      });
    return () => {
      current = false;
    };
  }, [attempt, body]);

  const deviceWidth = DEVICES.find(({ key }) => key === device)!.width;
  const width =
    device === "computer" ? Math.max(deviceWidth, area.width) : deviceWidth;
  const scale = area.width ? Math.min(1, area.width / width) : 1;

  /** Orientação sobre a página: o que o clique faz agora, ou por que não fez. */
  const pill = colorsOpen
    ? colors.length === 0
      ? copy.colors.none
      : point
        ? null
        : copy.colors.hint
    : locked
      ? copy.editLocked
      : hint
        ? copy.editHint
        : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="page-preview">
      {result.status === "ready" && EXTERNAL_ASSET.test(result.html) ? (
        <p
          className="text-muted-foreground border-border shrink-0 border-b px-3 py-1.5 text-xs"
          role="note"
        >
          {copy.externalAssets}
        </p>
      ) : null}
      <div
        className="bg-muted relative min-h-0 min-w-0 flex-1 overflow-hidden"
        ref={areaRef}
      >
        {result.status === "ready" && area.width ? (
          <PreviewFrame
            colorMode={colorsOpen}
            edit={result.edit}
            html={result.html}
            // Um HTML novo precisa de uma moldura nova: `document.open` descarta o ouvinte.
            key={result.version}
            onMessage={handleFrameMessage}
            portRef={portRef}
            style={{
              width,
              height: area.height / scale,
              transform: `scale(${scale})`,
              left: (area.width - width * scale) / 2,
            }}
            title={title}
          />
        ) : null}
        {result.status === "ready" && editing ? (
          <p
            className="pointer-events-none absolute inset-x-4 top-3 flex justify-center"
            role="status"
          >
            {pill ? (
              <span className="bg-popover text-popover-foreground border-border rounded-full border px-3 py-1.5 text-sm shadow-lg">
                {pill}
              </span>
            ) : null}
          </p>
        ) : null}
        {result.status === "loading" ? (
          <p
            className="text-muted-foreground absolute inset-0 grid place-items-center text-sm"
            role="status"
          >
            {copy.loading}
          </p>
        ) : null}
        {result.status === "error" ? (
          <div
            className="absolute inset-0 grid place-content-center justify-items-center gap-3 p-4 text-center text-sm"
            role="alert"
          >
            {result.tooMany ? copy.tooMany : copy.error}
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => {
                setResult({ status: "loading" });
                setAttempt((value) => value + 1);
              }}
            >
              {copy.retry}
            </Button>
          </div>
        ) : null}
      </div>
      {editing && colorsOpen && point?.total === colors.length ? (
        <PreviewColors
          anchor={() => {
            const box = areaRef.current!.getBoundingClientRect();
            const left = (area.width - width * scale) / 2;
            const top = box.top + (point.top - scrolled) * scale;
            return new DOMRect(
              box.left + left + point.x * scale,
              top,
              0,
              (point.bottom - point.top) * scale,
            );
          }}
          colors={colors}
          copy={copy.colors}
          key={point.id}
          point={point}
          onClose={() => {
            setPoint(null);
            portRef.current?.postMessage({ type: "focus", indexes: [] });
          }}
          onCommit={commitColors}
          onFocus={(indexes) =>
            portRef.current?.postMessage({ type: "focus", indexes })
          }
          onPaint={paintColors}
          onSwapImage={(index) => {
            setPoint(null);
            editing.onImage(index);
          }}
          onUndo={undoColors}
        />
      ) : null}
    </div>
  );
}

/**
 * Moldura isolada. Entrega o HTML uma única vez, quando ela avisa que está pronta: depois disso a
 * janela pertence à página do rascunho, que pode navegar, e não deve receber mais nada. O destino
 * é `*` porque a origem da moldura é opaca; quem garante o par é a conferência de `source`.
 *
 * Com `edit`, vai junto uma porta privada, que só o código da moldura conhece, por onde voltam os
 * cliques em textos, imagens e cores (`onMessage`). `portRef` leva os pedidos do modo Cores.
 */
function PreviewFrame({
  colorMode,
  edit,
  html,
  onMessage,
  portRef,
  style,
  title,
}: {
  colorMode: boolean;
  edit?: FrameEdit;
  html: string;
  onMessage: (data: unknown) => void;
  portRef: React.RefObject<MessagePort | null>;
  style: React.CSSProperties;
  title: string;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const onMessageRef = useRef(onMessage);
  const colorModeRef = useRef(colorMode);
  useEffect(() => {
    onMessageRef.current = onMessage;
    colorModeRef.current = colorMode;
  }, [colorMode, onMessage]);

  useEffect(() => {
    let port: MessagePort | undefined;
    const deliver = (event: MessageEvent) => {
      const frame = frameRef.current?.contentWindow;
      if (!frame || event.source !== frame) return;
      if (event.data !== "kastir-preview-ready") return;
      window.removeEventListener("message", deliver);
      if (!edit) {
        frame.postMessage({ kastirPreviewHtml: html }, "*");
        return;
      }
      // A moldura não enxerga as cores do painel; o contorno da edição usa a da marca.
      const color = getComputedStyle(document.documentElement)
        .getPropertyValue("--color-brand")
        .trim();
      const channel = new MessageChannel();
      port = channel.port1;
      port.onmessage = ({ data }) => onMessageRef.current(data);
      portRef.current = port;
      frame.postMessage(
        {
          kastirPreviewHtml: html,
          kastirPreviewEdit: {
            ...edit,
            color,
            colorMode: colorModeRef.current,
          },
        },
        "*",
        [channel.port2],
      );
    };
    window.addEventListener("message", deliver);
    return () => {
      window.removeEventListener("message", deliver);
      port?.close();
      if (portRef.current === port) portRef.current = null;
    };
  }, [edit, html, portRef]);

  return (
    <iframe
      className="absolute top-0 origin-top-left border-0 bg-white"
      ref={frameRef}
      sandbox="allow-scripts"
      src="/api/admin/pages/preview"
      style={style}
      title={title}
    />
  );
}

/** "Ver" da lista: o rascunho salvo num diálogo, com atalhos para editar e abrir em outra aba. */
export function PagePreviewDialog({
  closeLabel,
  copy,
  page,
  publishedPath,
  onClose,
}: {
  closeLabel: string;
  copy: ViewerCopy;
  /** `null` fecha o diálogo. */
  page: { id: string; title: string; slug: string } | null;
  /** Caminho público, quando a página está no ar; senão a outra aba abre o rascunho. */
  publishedPath: string | null;
  onClose: () => void;
}) {
  const [device, setDevice] = useState<PreviewDevice>("computer");

  return (
    <Dialog open={page !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="flex h-[calc(100svh-2rem)] flex-col gap-3 sm:max-w-[min(90rem,calc(100%-2rem))]"
        closeLabel={closeLabel}
      >
        {page ? (
          <>
            <DialogHeader className="flex-row flex-wrap items-center gap-x-3 pr-9">
              <DialogTitle className="min-w-0 flex-1 truncate">
                {page.title}
              </DialogTitle>
              <PreviewDeviceToggle
                copy={copy}
                device={device}
                onChange={setDevice}
              />
              <a
                className={buttonVariants({ size: "sm", variant: "ghost" })}
                href={publishedPath ?? `/p/${page.slug}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                <ExternalLink aria-hidden />
                {publishedPath ? copy.openLive : copy.openDraft}
              </a>
              <Link
                className={buttonVariants({ size: "sm", variant: "outline" })}
                href={`/admin/pages/${page.id}`}
              >
                <Pencil aria-hidden />
                {copy.edit}
              </Link>
            </DialogHeader>
            <div className="border-border flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border">
              <PagePreview
                copy={copy}
                device={device}
                pageId={page.id}
                title={page.title}
              />
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
