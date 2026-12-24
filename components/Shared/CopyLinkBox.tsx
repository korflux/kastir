"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Endereço para copiar: o do servidor MCP e os links de uso único da Equipe (convite e nova senha).
 * O texto continua selecionável, para quem usa um navegador que nega a área de transferência; nesse
 * caso `onCopyError` avisa a tela.
 */
export function CopyLinkBox({
  agent = false,
  copiedLabel,
  copyLabel,
  label,
  onCopyError,
  value,
}: {
  /** Borda violeta: o endereço é para um agente. */
  agent?: boolean;
  copiedLabel: string;
  copyLabel: string;
  label?: ReactNode;
  onCopyError: () => void;
  value: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopyError();
    }
  }

  return (
    <div
      className={cn(
        "bg-card flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border p-4",
        agent ? "border-agent" : "border-border",
      )}
    >
      <div className="min-w-0 flex-1 basis-48">
        {label ? (
          <div className="text-muted-foreground text-xs">{label}</div>
        ) : null}
        <code className="text-sm break-all select-all">{value}</code>
      </div>
      <Button type="button" variant="outline" onClick={() => void copy()}>
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        <span aria-live="polite">{copied ? copiedLabel : copyLabel}</span>
      </Button>
    </div>
  );
}
