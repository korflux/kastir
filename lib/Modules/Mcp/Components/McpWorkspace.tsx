"use client";

import { useCallback, useEffect, useState } from "react";
import { Bot } from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { CopyLinkBox } from "@/components/Shared/CopyLinkBox";
import { ListHeader } from "@/components/Shared/ListHeader";
import { Button } from "@/components/ui/button";
import type { PanelDictionary } from "@/lib/i18n/panel";
import {
  formatPanelDateTime,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import { cn } from "@/lib/utils";

type McpConnectionsCopy = PanelDictionary["mcpConnections"];

type Connection = {
  id: string;
  clientId: string;
  clientName: string;
  clientUri: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  scopes: string[];
  createdAt: string;
  updatedAt: string;
  lastTokenIssuedAt: string | null;
  active: boolean;
};

/**
 * Conexões MCP: o endereço para o agente, como conectar em cada cliente e quem já está conectado.
 * O Editor vê só as próprias conexões; quem filtra é a rota, não esta tela.
 */
export function McpWorkspace({
  dictionary,
  endpoint,
  formatSettings,
  locale = "en",
  scopeLabels = {},
}: {
  dictionary: McpConnectionsCopy;
  endpoint: string;
  formatSettings?: Partial<PanelFormatSettings>;
  locale?: string;
  /** Nome de cada escopo no idioma do painel; escopo sem nome aparece pelo código. */
  scopeLabels?: Record<string, string>;
}) {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<Connection | null>(null);
  const [client, setClient] = useState(0);

  const loadConnections = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/mcp/connections", {
        cache: "no-store",
        credentials: "include",
      });
      if (!response.ok) throw new Error("load_failed");
      const payload = (await response.json()) as unknown;
      if (!Array.isArray(payload)) throw new Error("invalid_payload");
      setConnections(payload as Connection[]);
    } catch {
      setError(dictionary.error);
    } finally {
      setIsLoading(false);
    }
  }, [dictionary.error]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadConnections();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadConnections]);

  async function confirmRevoke() {
    if (!pendingRevoke) return;
    const connection = pendingRevoke;
    setRevokingId(connection.id);
    setError(null);
    try {
      const response = await fetch(
        "/api/admin/mcp/connections/" + encodeURIComponent(connection.id),
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      if (!response.ok) throw new Error("revoke_failed");
      // O servidor revoga o par inteiro; some da lista toda linha do mesmo agente e usuário.
      setConnections((current) =>
        current.filter(
          (item) =>
            item.clientId !== connection.clientId ||
            item.user.id !== connection.user.id,
        ),
      );
      setPendingRevoke(null);
    } catch {
      setError(dictionary.error);
    } finally {
      setRevokingId(null);
    }
  }

  const formatDate = (value: string) =>
    formatPanelDateTime(value, formatSettings, locale);

  return (
    <section
      className="flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:px-8"
      data-testid="setup-connections"
    >
      <ListHeader subtitle={dictionary.description} title={dictionary.title} />

      <CopyLinkBox
        agent
        copiedLabel={dictionary.copied}
        copyLabel={dictionary.copy}
        label={dictionary.endpoint}
        value={endpoint}
        onCopyError={() => setError(dictionary.error)}
      />

      <div className="grid gap-3">
        <h2 className="text-base font-semibold">{dictionary.howTitle}</h2>
        <div
          aria-label={dictionary.howTitle}
          className="flex flex-wrap gap-1"
          role="group"
        >
          {dictionary.how.map((item, index) => (
            <button
              aria-pressed={index === client}
              className={cn(
                "focus-visible:ring-ring/50 h-8 rounded-lg px-2.5 text-sm outline-none focus-visible:ring-2",
                index === client
                  ? "bg-muted text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground",
              )}
              key={item.client}
              type="button"
              onClick={() => setClient(index)}
            >
              {item.client}
            </button>
          ))}
        </div>
        <ol className="text-muted-foreground list-decimal space-y-1.5 pl-5 text-sm">
          {dictionary.how[client]?.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>

      {error ? (
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
          role="alert"
        >
          <span>{error}</span>
          <Button onClick={() => void loadConnections()} variant="outline">
            {dictionary.retry}
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3">
        <h2 className="text-base font-semibold">{dictionary.connected}</h2>
        {isLoading ? (
          <p className="text-muted-foreground text-sm" role="status">
            {dictionary.loading}
          </p>
        ) : connections.length === 0 ? (
          error ? null : (
            <div className="border-border bg-card rounded-2xl border px-4 py-10 text-center">
              <p className="font-medium">{dictionary.empty}</p>
              <p className="text-muted-foreground mt-1 text-sm">
                {dictionary.emptyDetail}
              </p>
            </div>
          )
        ) : (
          <ul className="divide-border border-border bg-card divide-y overflow-hidden rounded-2xl border">
            {connections.map((connection) => (
              <li
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-3 p-4 md:grid-cols-[auto_minmax(0,1.2fr)_5.5rem_minmax(0,1fr)_auto]"
                data-testid="mcp-connection"
                key={connection.id}
              >
                <span
                  aria-hidden
                  className="bg-agent/12 text-agent flex size-9 items-center justify-center rounded-full"
                >
                  <Bot className="size-4" />
                </span>
                <div className="min-w-0 text-sm">
                  <p className="break-words">
                    <span className="font-medium">{connection.clientName}</span>{" "}
                    <span className="text-muted-foreground">
                      {dictionary.by.replace(
                        "{name}",
                        () => connection.user.name,
                      )}
                    </span>
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs break-words">
                    {connection.lastTokenIssuedAt
                      ? `${dictionary.lastTokenIssued}: ${formatDate(connection.lastTokenIssuedAt)}`
                      : dictionary.noTokenIssued}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 justify-self-start rounded-full px-2.5 py-1 text-xs",
                    connection.active
                      ? "bg-agent/12 text-agent"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full bg-current"
                  />
                  {connection.active ? dictionary.active : dictionary.inactive}
                </span>
                <details className="col-span-2 col-start-2 min-w-0 text-sm md:col-auto">
                  <summary className="cursor-pointer py-1">
                    {dictionary.permissionsCount.replace(
                      "{count}",
                      String(connection.scopes.length),
                    )}
                  </summary>
                  <ul className="text-muted-foreground mt-1 space-y-1">
                    {connection.scopes.map((scope) => (
                      <li className="break-words" key={scope}>
                        {scopeLabels[scope] ?? scope}
                      </li>
                    ))}
                  </ul>
                  <p className="text-muted-foreground mt-2 text-xs break-all">
                    {connection.user.email}
                    <br />
                    {dictionary.created} {formatDate(connection.createdAt)}
                    <br />
                    <code>{connection.clientId}</code>
                  </p>
                </details>
                <Button
                  className="col-start-2 justify-self-start md:col-auto"
                  disabled={revokingId === connection.id}
                  type="button"
                  variant="destructive"
                  onClick={() => setPendingRevoke(connection)}
                >
                  {revokingId === connection.id
                    ? dictionary.revoking
                    : dictionary.revoke}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        busy={revokingId !== null}
        busyLabel={dictionary.revoking}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.revoke}
        description={dictionary.revokeDescription}
        destructive
        open={pendingRevoke !== null}
        title={dictionary.revokeTitle.replace(
          "{client}",
          () => pendingRevoke?.clientName ?? "",
        )}
        onConfirm={() => void confirmRevoke()}
        onOpenChange={(open) => {
          if (!open && revokingId === null) setPendingRevoke(null);
        }}
      />
    </section>
  );
}
