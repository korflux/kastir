"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, KeyRound, ScrollText, Plus, Unplug } from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { RowMenu } from "@/components/Shared/ContentList";
import { CopyLinkBox } from "@/components/Shared/CopyLinkBox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { SettingsFrame } from "@/lib/Modules/Settings/Components/SettingsFrame";
import type { SettingsArea } from "@/lib/Modules/Settings/nav";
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
 * Agentes (conexões MCP), dentro de Configurações: quem está conectado. O endereço e o passo a passo
 * ficam no diálogo "Conectar"; permissões, atividade e desconectar, no menu `⋯`.
 * O Editor vê só as próprias conexões; quem filtra é a rota, não esta tela.
 */
export function McpWorkspace({
  area,
  dictionary,
  endpoint,
  formatSettings,
  locale = "en",
  scopeLabels = {},
}: {
  area?: SettingsArea;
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
  const [connectOpen, setConnectOpen] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [details, setDetails] = useState<Connection | null>(null);
  const router = useRouter();
  const canSeeLogs = area?.items.some((item) => item.key === "logs") ?? false;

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
    <SettingsFrame
      action={
        <Button
          type="button"
          variant="go"
          onClick={() => {
            setCopyFailed(false);
            setConnectOpen(true);
          }}
        >
          <Plus aria-hidden className="size-4" />
          {dictionary.connect}
        </Button>
      }
      active="connections"
      area={area}
      title={dictionary.title}
    >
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

      <div data-testid="setup-connections">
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
                className="flex items-center gap-3 px-4 py-3"
                data-testid="mcp-connection"
                key={connection.id}
              >
                <span
                  aria-hidden
                  className="bg-agent/12 text-agent flex size-9 shrink-0 items-center justify-center rounded-full"
                >
                  <Bot className="size-4" />
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium">
                    {connection.clientName}
                  </p>
                  <p className="text-muted-foreground truncate">
                    {dictionary.by.replace(
                      "{name}",
                      () => connection.user.name,
                    )}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-sm",
                    connection.active ? "text-agent" : "text-muted-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full bg-current"
                  />
                  {connection.active ? dictionary.active : dictionary.inactive}
                </span>
                <RowMenu
                  items={[
                    {
                      key: "permissions",
                      label: dictionary.viewPermissions,
                      icon: KeyRound,
                      onSelect: () => setDetails(connection),
                    },
                    ...(canSeeLogs
                      ? [
                          {
                            key: "activity",
                            label: dictionary.viewActivity,
                            icon: ScrollText,
                            onSelect: () =>
                              router.push(
                                `/admin/settings/logs?source=MCP&user=${encodeURIComponent(connection.user.id)}`,
                              ),
                          },
                        ]
                      : []),
                    {
                      key: "disconnect",
                      label: dictionary.disconnect,
                      icon: Unplug,
                      destructive: true,
                      disabled: revokingId === connection.id,
                      onSelect: () => setPendingRevoke(connection),
                    },
                  ]}
                  name={connection.clientName}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={connectOpen} onOpenChange={setConnectOpen}>
        <DialogContent className="sm:max-w-lg" closeLabel={dictionary.close}>
          <DialogHeader>
            <DialogTitle>{dictionary.connectTitle}</DialogTitle>
          </DialogHeader>
          <div
            aria-label={dictionary.howTitle}
            className="bg-muted flex rounded-lg p-0.5"
            role="group"
          >
            {dictionary.how.map((item, index) => (
              <button
                aria-pressed={index === client}
                className={cn(
                  "focus-visible:ring-ring/50 h-8 flex-1 rounded-md px-2.5 text-sm outline-none focus-visible:ring-2",
                  index === client
                    ? "bg-card text-foreground font-medium"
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
          <CopyLinkBox
            agent
            copiedLabel={dictionary.copied}
            copyLabel={dictionary.copy}
            label={dictionary.endpoint}
            value={endpoint}
            onCopyError={() => setCopyFailed(true)}
          />
          {copyFailed ? (
            <p className="text-destructive text-sm" role="alert">
              {dictionary.copyFailed}
            </p>
          ) : null}
          <ol className="text-muted-foreground list-decimal space-y-1.5 pl-5 text-sm">
            {dictionary.how[client]?.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <DialogFooter>
            <DialogClose render={<Button />}>{dictionary.done}</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={details !== null}
        onOpenChange={(open) => {
          if (!open) setDetails(null);
        }}
      >
        <DialogContent className="sm:max-w-md" closeLabel={dictionary.close}>
          <DialogHeader>
            <DialogTitle>{details?.clientName}</DialogTitle>
          </DialogHeader>
          {details ? (
            <>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {details.scopes.map((scope) => (
                  <li className="break-words" key={scope}>
                    {scopeLabels[scope] ?? scope}
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground text-xs break-all">
                {details.user.email}
                <br />
                {dictionary.created} {formatDate(details.createdAt)}
                <br />
                {details.lastTokenIssuedAt
                  ? `${dictionary.lastTokenIssued}: ${formatDate(details.lastTokenIssuedAt)}`
                  : dictionary.noTokenIssued}
                <br />
                <code>{details.clientId}</code>
              </p>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        busy={revokingId !== null}
        busyLabel={dictionary.revoking}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={dictionary.disconnect}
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
    </SettingsFrame>
  );
}
