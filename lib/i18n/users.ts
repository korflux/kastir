import { getPanelDictionary } from "@/lib/i18n/panel";
import type { PublicAuthCopy } from "@/lib/Modules/Users/Components/InviteAcceptForm";

/** Textos das telas públicas de convite e nova senha; o alcance dos papéis vem da Equipe. */
const copies: Record<string, Omit<PublicAuthCopy, "roles">> = {
  en: {
    inviteTitle: "You have been invited",
    inviteDescription: "Set the email and password of your panel account.",
    invalidInvite: "This invitation is invalid, expired or already used.",
    name: "Name",
    role: "Role",
    email: "Email",
    password: "Password",
    passwordHint: "Use at least 8 characters.",
    accept: "Create account",
    accepting: "Creating account…",
    failed: "Unable to accept this invitation.",
    sessionBridgeFailed:
      "Your account was created, but automatic sign-in failed. Sign in with your email and password.",
    login: "Go to sign in",
    resetTitle: "Create a new password",
    resetDescription: "It replaces the previous one as soon as you save.",
    invalidReset: "This reset link is invalid, expired or already used.",
    resetSubmit: "Save password",
    resetDone: "Your password was reset. Sign in with the new password.",
  },
  "pt-BR": {
    inviteTitle: "Você foi convidado",
    inviteDescription: "Defina o e-mail e a senha da sua conta no painel.",
    invalidInvite: "Este convite é inválido, expirou ou já foi usado.",
    name: "Nome",
    role: "Papel",
    email: "E-mail",
    password: "Senha",
    passwordHint: "Use pelo menos 8 caracteres.",
    accept: "Criar conta",
    accepting: "Criando conta…",
    failed: "Não foi possível aceitar este convite.",
    sessionBridgeFailed:
      "Sua conta foi criada, mas o login automático falhou. Entre com e-mail e senha.",
    login: "Ir para o login",
    resetTitle: "Crie uma nova senha",
    resetDescription: "Ela substitui a anterior assim que você salvar.",
    invalidReset: "Este link é inválido, expirou ou já foi usado.",
    resetSubmit: "Salvar senha",
    resetDone: "Sua senha foi redefinida. Entre com a nova senha.",
  },
};

export function getPublicAuthCopy(language: string): PublicAuthCopy {
  const { users } = getPanelDictionary(language);
  return {
    ...(copies[language] ?? copies.en),
    roles: {
      ADMIN: { name: users.roleAdmin, help: users.roleAdminHelp },
      EDITOR: { name: users.roleEditor, help: users.roleEditorHelp },
    },
  };
}
