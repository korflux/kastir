"use client";

/**
 * Prévia da página dentro do painel, usada pelo modo Página do editor e pelo botão "Ver" da lista.
 *
 *   - `PagePreview`: pede ao servidor o HTML compilado do rascunho e o entrega à moldura isolada
 *     (ver `app/api/admin/pages/preview/route.ts`), na largura do aparelho escolhido.
 *   - `PreviewDeviceToggle`: Computador, Tablet ou Celular.
 *   - `PagePreviewDialog`: as duas peças num diálogo, para ver sem sair da lista.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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

type Result =
  | { status: "loading" }
  | { status: "ready"; html: string }
  | { status: "error"; tooMany: boolean };

/**
 * Página renderizada. `content` é o texto do editor, salvo ou não; sem ele o servidor usa o
 * rascunho salvo de `pageId`. A largura do aparelho é real (a página responde como na tela
 * simulada) e o conjunto é reduzido por escala quando não cabe.
 */
export function PagePreview({
  copy,
  device,
  pageId,
  content,
  script,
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

  const body = JSON.stringify({ pageId, content, script });
  useEffect(() => {
    let current = true;
    requestJson<{ html: string }>("/api/admin/pages/preview", {
      method: "POST",
      body,
    })
      .then(({ html }) => {
        if (current) setResult({ status: "ready", html });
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
        className="bg-muted relative min-h-0 flex-1 overflow-hidden"
        ref={areaRef}
      >
        {result.status === "ready" && area.width ? (
          <PreviewFrame
            html={result.html}
            // Um HTML novo precisa de uma moldura nova: `document.open` descarta o ouvinte.
            key={result.html}
            style={{
              width,
              height: area.height / scale,
              transform: `scale(${scale})`,
              left: (area.width - width * scale) / 2,
            }}
            title={title}
          />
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
    </div>
  );
}

/**
 * Moldura isolada. Entrega o HTML uma única vez, quando ela avisa que está pronta: depois disso a
 * janela pertence à página do rascunho, que pode navegar, e não deve receber mais nada. O destino
 * é `*` porque a origem da moldura é opaca; quem garante o par é a conferência de `source`.
 */
function PreviewFrame({
  html,
  style,
  title,
}: {
  html: string;
  style: React.CSSProperties;
  title: string;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const deliver = (event: MessageEvent) => {
      const frame = frameRef.current?.contentWindow;
      if (!frame || event.source !== frame) return;
      if (event.data !== "kastir-preview-ready") return;
      window.removeEventListener("message", deliver);
      frame.postMessage({ kastirPreviewHtml: html }, "*");
    };
    window.addEventListener("message", deliver);
    return () => window.removeEventListener("message", deliver);
  }, [html]);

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
