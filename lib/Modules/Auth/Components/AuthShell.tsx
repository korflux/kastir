import type { ReactNode } from "react";

import { BrandLogo } from "@/components/Shared/BrandLogo";

/**
 * Moldura única das telas fora do painel: login, convite, nova senha e autorização de agente.
 * Só aparência; validação, sessão e escopos ficam em cada tela e no servidor.
 */
export function AuthShell({
  children,
  description,
  footer,
  testId,
  title,
}: {
  children?: ReactNode;
  description?: ReactNode;
  /** Linha de apoio abaixo do conteúdo. */
  footer?: ReactNode;
  testId?: string;
  title: ReactNode;
}) {
  return (
    <main
      className="bg-canvas text-ink flex min-h-svh flex-col items-center justify-center gap-7 px-4 py-10"
      data-testid={testId}
    >
      <BrandLogo
        className="h-7 w-[104px]"
        kind="logo"
        label="Kastir"
        priority
      />
      <div className="border-border bg-card grid w-full max-w-md gap-5 rounded-2xl border p-6 sm:p-7">
        <header>
          <h1 className="text-xl font-semibold tracking-tight break-words">
            {title}
          </h1>
          {description ? (
            <p className="text-muted-foreground mt-1.5 text-sm">
              {description}
            </p>
          ) : null}
        </header>
        {children}
        {footer ? (
          <p className="text-muted-foreground text-xs">{footer}</p>
        ) : null}
      </div>
    </main>
  );
}
