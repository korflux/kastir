"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import packageJson from "@/package.json";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { AuthShell } from "@/lib/Modules/Auth/Components/AuthShell";
import { sanitizeLoginNext } from "@/lib/Modules/Auth/safeNext";
import { loginSchema } from "@/lib/Modules/Auth/Schema";
import type { PanelDictionary } from "@/lib/i18n/panel";

/** Login do painel. A versão instalada fica no rodapé, para quem dá suporte. */
export function LoginForm({
  dictionary,
  nextPath = null,
}: {
  dictionary: PanelDictionary;
  nextPath?: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const safeNext = sanitizeLoginNext(nextPath);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      setError(dictionary.login.invalidForm);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authClient.signIn.email({
        email: result.data.email,
        password: result.data.password,
      });

      if (response.error) {
        const status = response.error.status;
        setError(
          status === 429
            ? dictionary.login.tooManyAttempts
            : dictionary.login.invalidCredentials,
        );
        return;
      }

      router.replace(safeNext ?? "/admin");
      router.refresh();
    } catch {
      setError(dictionary.login.unavailable);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      description={dictionary.login.description}
      footer={
        <>
          {dictionary.login.forgot}
          <span className="mt-3 block">
            version{" "}
            <span data-testid="panel-version">{packageJson.version}</span>
          </span>
        </>
      }
      testId="login-page"
      title={dictionary.login.title}
    >
      {/* Antes da hidratação, POST impede que o navegador exponha a senha
            na URL caso o usuário envie o formulário imediatamente. */}
      <form
        action="/api/auth/sign-in/email"
        aria-busy={isSubmitting}
        className="grid gap-4"
        method="post"
        onSubmit={handleSubmit}
      >
        <label className="grid gap-1.5 text-sm" htmlFor="email">
          <span className="text-muted-foreground">
            {dictionary.login.email}
          </span>
          <Input
            autoComplete="email"
            className="h-9 rounded-lg"
            id="email"
            name="email"
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm" htmlFor="password">
          <span className="text-muted-foreground">
            {dictionary.login.password}
          </span>
          <Input
            autoComplete="current-password"
            className="h-9 rounded-lg"
            id="password"
            name="password"
            required
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
        <Button
          className="mt-1 h-10 w-full"
          disabled={isSubmitting}
          type="submit"
          variant="go"
        >
          {isSubmitting ? dictionary.login.submitting : dictionary.login.submit}
        </Button>
      </form>
    </AuthShell>
  );
}
