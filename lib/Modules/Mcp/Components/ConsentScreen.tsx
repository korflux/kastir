"use client";

import { useState } from "react";
import { Check, TriangleAlert, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { PanelDictionary } from "@/lib/i18n/panel";
import { AuthShell } from "@/lib/Modules/Auth/Components/AuthShell";
import { grantedOAuthConsentScopes } from "@/lib/Modules/Mcp/Policy";
import type { EffectiveRole } from "@/lib/Modules/Panel/Types";
import type { McpScope } from "@/lib/Modules/Mcp/Scopes";

type ConsentCopy = PanelDictionary["mcpConsent"];

/**
 * Autorização de um agente (consentimento OAuth do MCP): o que ele vai poder, o que o papel de quem
 * autoriza não permite e o que nenhum agente pode. Cliente registrado por conta própria (DCR)
 * aparece como não verificado, com o ID e o endereço de retorno à vista para conferência.
 */
export function ConsentScreen({
  client,
  dictionary,
  grantedScopes,
  oauthQuery,
  redirectUri,
  requestedScopes,
  resource,
  role,
  roleLabel = role,
}: {
  client: {
    clientId: string;
    name: string;
    icon: string | null;
    verified: boolean;
  };
  dictionary: ConsentCopy;
  grantedScopes: McpScope[];
  oauthQuery: string;
  redirectUri: string;
  requestedScopes: string[];
  resource: string;
  role: EffectiveRole;
  /** Nome do papel no idioma do painel. */
  roleLabel?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const grantedOAuthScopes = grantedOAuthConsentScopes(
    role,
    grantedScopes,
    requestedScopes,
  );

  async function submit(accept: boolean) {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/oauth2/consent", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          accept,
          oauth_query: oauthQuery,
          ...(accept && grantedOAuthScopes.length
            ? { scope: grantedOAuthScopes.join(" ") }
            : {}),
        }),
      });
      const payload = (await response.json()) as {
        redirect_uri?: unknown;
        url?: unknown;
      };

      const redirectUrl =
        typeof payload.redirect_uri === "string"
          ? payload.redirect_uri
          : typeof payload.url === "string"
            ? payload.url
            : null;

      if (!response.ok || !redirectUrl) {
        throw new Error("consent_failed");
      }

      window.location.assign(redirectUrl);
    } catch {
      setError(dictionary.error);
      setIsSubmitting(false);
    }
  }

  const scopeLabel = (scope: string) =>
    dictionary.scopes[scope as McpScope] ?? (
      <>
        {dictionary.unknownScope} <code className="text-xs">{scope}</code>
      </>
    );
  const denied = requestedScopes.filter(
    (scope) => !grantedOAuthScopes.includes(scope),
  );

  return (
    <AuthShell
      description={dictionary.description.replace("{role}", () => roleLabel)}
      footer={dictionary.revokeHint}
      title={dictionary.title.replace("{client}", () => client.name)}
    >
      <div className="grid gap-4 text-sm">
        {grantedOAuthScopes.length > 0 ? (
          <section>
            <h2 className="font-medium">{dictionary.scopesTitle}</h2>
            <ul className="mt-1.5 grid gap-1.5">
              {grantedOAuthScopes.map((scope) => (
                <li className="flex items-start gap-2" key={scope}>
                  <Check
                    aria-hidden
                    className="text-brand mt-0.5 size-4 shrink-0"
                  />
                  <span className="min-w-0 break-words">
                    {scopeLabel(scope)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {denied.length > 0 ? (
          <section>
            <h2 className="font-medium">{dictionary.deniedTitle}</h2>
            <ul className="text-muted-foreground mt-1.5 grid gap-1.5">
              {denied.map((scope) => (
                <li className="flex items-start gap-2" key={scope}>
                  <X aria-hidden className="mt-0.5 size-4 shrink-0" />
                  <span className="min-w-0 break-words">
                    {scopeLabel(scope)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section>
          <h2 className="font-medium">{dictionary.neverTitle}</h2>
          <p className="text-muted-foreground mt-1.5 flex items-start gap-2">
            <X
              aria-hidden
              className="text-destructive mt-0.5 size-4 shrink-0"
            />
            {dictionary.neverDelete}
          </p>
        </section>
      </div>

      <div
        className={
          client.verified
            ? "border-border rounded-xl border p-3 text-sm"
            : "border-destructive/40 bg-destructive/10 rounded-xl border p-3 text-sm"
        }
      >
        {client.verified ? null : (
          <>
            <p className="text-destructive flex items-center gap-2 font-medium">
              <TriangleAlert aria-hidden className="size-4 shrink-0" />
              {dictionary.unverifiedBadge}
            </p>
            <p className="mt-1" role="status">
              {dictionary.unverifiedWarning}
            </p>
          </>
        )}
        <dl
          aria-label={dictionary.technicalDetails}
          className={client.verified ? "grid gap-2" : "mt-3 grid gap-2"}
        >
          {(
            [
              [dictionary.redirectUri, redirectUri],
              [dictionary.client, client.clientId],
              [dictionary.resource, resource],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground text-xs">{label}</dt>
              <dd>
                <code className="text-xs break-all">{value}</code>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button
          className="h-10"
          disabled={isSubmitting}
          onClick={() => submit(false)}
          type="button"
          variant="outline"
        >
          {dictionary.deny}
        </Button>
        <Button
          className="h-10"
          disabled={isSubmitting || grantedOAuthScopes.length === 0}
          onClick={() => submit(true)}
          type="button"
          variant="go"
        >
          {isSubmitting ? dictionary.working : dictionary.allow}
        </Button>
      </div>
    </AuthShell>
  );
}
