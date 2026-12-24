"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/Shared/ConfirmDialog";
import { RowMenu, type RowMenuItem } from "@/components/Shared/ContentList";
import { CopyLinkBox } from "@/components/Shared/CopyLinkBox";
import { ListHeader } from "@/components/Shared/ListHeader";
import { RequiredMark } from "@/components/Shared/RequiredMark";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type {
  EffectiveUserRole,
  EditableUserRole,
} from "@/lib/Modules/Users/Types";
import {
  formatPanelDate,
  formatPanelDateTime,
  type PanelFormatSettings,
} from "@/lib/Modules/Settings/format";
import type { PanelDictionary } from "@/lib/i18n/panel";

type UsersCopy = PanelDictionary["users"];

type UserDto = {
  id: string;
  name: string;
  email: string;
  role: EffectiveUserRole;
  isMaster: boolean;
  createdAt: string;
};

type PendingAction =
  | {
      kind: "save";
      user: UserDto;
      name: string;
      email: string;
      nextRole: EditableUserRole;
      roleChanged: boolean;
    }
  | { kind: "reset"; user: UserDto }
  | { kind: "remove"; user: UserDto };

type ApiError = Error & { code?: string };

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      code?: string;
    } | null;
    const error = new Error(payload?.error ?? "Request failed") as ApiError;
    error.code = payload?.code;
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function replaceToken(copy: string, token: string, value: string): string {
  return copy.replace(`{${token}}`, () => value);
}

function roleLabel(user: UserDto, dictionary: UsersCopy): string {
  if (user.isMaster) return dictionary.master;
  return user.role === "ADMIN" ? dictionary.roleAdmin : dictionary.roleEditor;
}

/** O que o papel permite, em uma frase. */
function roleHelp(role: EffectiveUserRole, dictionary: UsersCopy): string {
  if (role === "MASTER") return dictionary.masterHelp;
  return role === "ADMIN"
    ? dictionary.roleAdminHelp
    : dictionary.roleEditorHelp;
}

/** Escolha do papel com a explicação de cada um à vista, no convite e na edição. */
function RolePicker({
  dictionary,
  name,
  onChange,
  value,
}: {
  dictionary: UsersCopy;
  /** Nome do grupo de rádio; um por diálogo. */
  name: string;
  onChange: (role: EditableUserRole) => void;
  value: EditableUserRole;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm">{dictionary.role}</legend>
      {(["EDITOR", "ADMIN"] as const).map((role) => (
        <label
          className="border-border has-checked:border-brand flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm"
          key={role}
        >
          <input
            checked={value === role}
            className="accent-primary mt-0.5 size-4 shrink-0"
            name={name}
            type="radio"
            value={role}
            onChange={() => onChange(role)}
          />
          <span>
            <span className="block font-medium">
              {role === "ADMIN" ? dictionary.roleAdmin : dictionary.roleEditor}
            </span>
            <span className="text-muted-foreground">
              {roleHelp(role, dictionary)}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/**
 * Equipe: quem entra no painel, o que cada papel faz e, no menu `⋯`, editar, criar link de nova
 * senha e, por último, remover. `canMutate` e `canReset` só escolhem o que mostrar; quem autoriza é
 * o servidor.
 */
export function UsersWorkspace({
  dictionary,
  actorId,
  actorRole,
  formatSettings,
  locale = "en",
}: {
  dictionary: UsersCopy;
  actorId: string;
  actorRole: EffectiveUserRole;
  formatSettings?: Partial<PanelFormatSettings>;
  locale?: string;
}) {
  const [users, setUsers] = useState<UserDto[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Convite (diálogo New User).
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<EditableUserRole>("EDITOR");
  const [inviteLink, setInviteLink] = useState<{
    url: string;
    expiresAt: string;
  } | null>(null);

  // Edição de linha (nome, e-mail e papel).
  const [editingUser, setEditingUser] = useState<UserDto | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<EditableUserRole>("EDITOR");

  // Link de nova senha: aparece uma vez, num diálogo próprio.
  const [resetLink, setResetLink] = useState<{
    name: string;
    url: string;
    expiresAt: string;
  } | null>(null);

  const [pending, setPending] = useState<PendingAction | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "25",
      });
      if (search.trim()) params.set("q", search.trim());
      const result = await requestJson<{
        users: { items: UserDto[]; total: number; page: number };
      }>(`/api/admin/users?${params.toString()}`);
      setUsers(result.users.items);
      setTotal(result.users.total);
      setPage(result.users.page);
    } catch (loadError) {
      setError((loadError as ApiError).message || dictionary.error);
    } finally {
      setLoading(false);
    }
  }, [dictionary.error, page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadUsers(), 180);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  const canMutate = useCallback(
    (user: UserDto): boolean =>
      !user.isMaster &&
      user.id !== actorId &&
      (actorRole === "MASTER" || user.role === "EDITOR"),
    [actorId, actorRole],
  );

  const canReset = useCallback(
    (user: UserDto): boolean =>
      !user.isMaster && (actorRole === "MASTER" || actorRole === "ADMIN"),
    [actorRole],
  );

  const openEdit = (user: UserDto) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    if (user.role === "ADMIN" || user.role === "EDITOR") {
      setEditRole(user.role);
    } else {
      setEditRole("EDITOR");
    }
    setError(null);
    setNotice(null);
  };

  const applyUserSave = async (payload: {
    user: UserDto;
    name: string;
    email: string;
    nextRole: EditableUserRole;
    roleChanged: boolean;
  }) => {
    setBusy(payload.user.id);
    setError(null);
    setNotice(null);
    try {
      const body: Record<string, string> = {
        name: payload.name,
        email: payload.email,
      };
      if (payload.roleChanged || canMutate(payload.user)) {
        body.role = payload.nextRole;
      }
      await requestJson<{ user: UserDto }>(
        `/api/admin/users/${payload.user.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        },
      );
      setNotice(
        payload.roleChanged ? dictionary.roleChanged : dictionary.userSaved,
      );
      setEditingUser(null);
      await loadUsers();
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      setBusy(null);
    }
  };

  const saveEditedUser = () => {
    if (!editingUser || !canMutate(editingUser)) return;
    const name = editName.trim();
    const email = editEmail.trim();
    if (!name || !email) {
      setError(dictionary.error);
      return;
    }
    const roleChanged =
      (editingUser.role === "ADMIN" || editingUser.role === "EDITOR") &&
      editRole !== editingUser.role;
    const payload = {
      user: editingUser,
      name,
      email,
      nextRole: editRole,
      roleChanged,
    };
    // Troca de role revoga sessões — pede confirmação antes.
    if (roleChanged) {
      setPending({ kind: "save", ...payload });
      return;
    }
    void applyUserSave(payload);
  };

  const executeAction = async () => {
    if (!pending) return;
    const action = pending;
    setBusy(action.user.id);
    setError(null);
    setNotice(null);
    try {
      if (action.kind === "save") {
        setPending(null);
        await applyUserSave(action);
        return;
      }
      if (action.kind === "reset") {
        const result = await requestJson<{
          reset: { url: string; expiresAt: string };
        }>(`/api/admin/users/${action.user.id}/password-reset`, {
          method: "POST",
        });
        setResetLink({ ...result.reset, name: action.user.name });
      } else {
        await requestJson(`/api/admin/users/${action.user.id}`, {
          method: "DELETE",
        });
        setNotice(dictionary.removed);
      }
      setPending(null);
      await loadUsers();
    } catch (actionError) {
      setError((actionError as ApiError).message || dictionary.error);
    } finally {
      setBusy(null);
    }
  };

  const createInvite = async () => {
    setBusy("invite");
    setError(null);
    setNotice(null);
    try {
      const result = await requestJson<{
        inviteUrl: string;
        expiresAt: string;
      }>("/api/admin/users/invites", {
        method: "POST",
        body: JSON.stringify({ name: inviteName, role: inviteRole }),
      });
      setInviteLink({ url: result.inviteUrl, expiresAt: result.expiresAt });
      setInviteName("");
      await loadUsers();
    } catch (inviteError) {
      setError((inviteError as ApiError).message || dictionary.error);
    } finally {
      setBusy(null);
    }
  };

  const menuItems = (user: UserDto): RowMenuItem[] => [
    ...(canMutate(user)
      ? [
          {
            key: "edit",
            label: dictionary.edit,
            icon: Pencil,
            disabled: busy !== null,
            onSelect: () => openEdit(user),
          },
        ]
      : []),
    ...(canReset(user)
      ? [
          {
            key: "reset",
            label: dictionary.resetPassword,
            icon: KeyRound,
            disabled: busy !== null,
            onSelect: () => setPending({ kind: "reset", user }),
          },
        ]
      : []),
    ...(canMutate(user)
      ? [
          {
            key: "remove",
            label: dictionary.remove,
            icon: Trash2,
            disabled: busy !== null,
            destructive: true,
            onSelect: () => setPending({ kind: "remove", user }),
          },
        ]
      : []),
  ];

  /** Corpo comum dos dois links de uso único. */
  const oneTimeLink = (link: { url: string; expiresAt: string }) => (
    <div className="grid min-w-0 gap-3">
      <p>{dictionary.linkHelp}</p>
      <CopyLinkBox
        copiedLabel={dictionary.copied}
        copyLabel={dictionary.copyLink}
        value={link.url}
        onCopyError={() => setError(dictionary.error)}
      />
      <p className="text-muted-foreground text-xs">
        {replaceToken(
          dictionary.linkExpires,
          "date",
          formatPanelDateTime(link.expiresAt, formatSettings, locale),
        )}
      </p>
    </div>
  );

  const totalPages = Math.max(1, Math.ceil(total / 25));

  return (
    <section className="flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-5 overflow-hidden px-4 py-6 md:px-8">
      <ListHeader
        className="shrink-0"
        searchAriaLabel={dictionary.search}
        searchPlaceholder={dictionary.searchBy}
        searchValue={search}
        subtitle={dictionary.description}
        title={dictionary.title}
        onSearchChange={(value) => {
          setPage(1);
          setSearch(value);
        }}
      >
        <Button
          type="button"
          variant="go"
          onClick={() => {
            setInviteOpen(true);
            setInviteLink(null);
            setInviteName("");
            setInviteRole("EDITOR");
            setError(null);
            setNotice(null);
          }}
        >
          <Plus className="size-4" />
          {dictionary.newUser}
        </Button>
      </ListHeader>

      {error ? (
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive flex shrink-0 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
          role="alert"
        >
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={() => void loadUsers()}>
            {dictionary.retry}
          </Button>
        </div>
      ) : null}
      {notice ? (
        <div
          className="border-primary/30 bg-primary/5 text-primary shrink-0 rounded-lg border px-3 py-2 text-sm"
          role="status"
        >
          {notice}
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading && users.length === 0 ? (
            <div
              className="text-muted-foreground py-12 text-center text-sm"
              role="status"
            >
              {dictionary.loading}
            </div>
          ) : users.length === 0 ? (
            error ? null : (
              <div className="border-border bg-card rounded-2xl border px-4 py-12 text-center text-sm">
                {dictionary.empty}
              </div>
            )
          ) : (
            <ul
              aria-busy={loading}
              className="divide-border border-border bg-card divide-y overflow-hidden rounded-2xl border"
            >
              {users.map((user) => {
                const items = menuItems(user);
                return (
                  <li
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-4 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.6fr)_auto_3.5rem]"
                    data-testid="user-row"
                    key={user.id}
                  >
                    <span
                      aria-hidden
                      className="bg-muted flex size-9 items-center justify-center rounded-full text-sm font-medium uppercase"
                    >
                      {user.name.trim().charAt(0)}
                    </span>
                    <div className="min-w-0 text-sm">
                      <p className="truncate font-medium">{user.name}</p>
                      <p className="text-muted-foreground truncate">
                        {user.email}
                      </p>
                    </div>
                    <div className="col-span-2 col-start-2 row-start-2 min-w-0 text-sm md:col-auto md:row-auto">
                      <p className="font-medium">
                        {roleLabel(user, dictionary)}
                      </p>
                      <p className="text-muted-foreground">
                        {roleHelp(user.role, dictionary)}
                      </p>
                    </div>
                    <span className="text-muted-foreground hidden text-xs md:block">
                      {replaceToken(
                        dictionary.since,
                        "date",
                        formatPanelDate(user.createdAt, formatSettings, locale),
                      )}
                    </span>
                    <div className="col-start-3 row-start-1 flex justify-end md:col-auto md:row-auto">
                      {user.id === actorId ? (
                        <span className="text-muted-foreground text-sm">
                          {dictionary.you}
                        </span>
                      ) : items.length > 0 ? (
                        <RowMenu items={items} name={user.name} />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="mt-3 flex shrink-0 items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs">
            {replaceToken(dictionary.totalCount, "count", String(total))}
          </span>
          <div className="flex items-center gap-2">
            <Button
              disabled={loading || page <= 1}
              size="sm"
              type="button"
              variant="outline"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              {dictionary.previous}
            </Button>
            <span className="text-muted-foreground text-xs tabular-nums">
              {page} / {totalPages}
            </span>
            <Button
              disabled={loading || page >= totalPages}
              size="sm"
              type="button"
              variant="outline"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
            >
              {dictionary.next}
            </Button>
          </div>
        </div>
      </div>

      {/* Convite: ao criar o link, o formulário dá lugar a ele, que só aparece uma vez. */}
      <Dialog
        open={inviteOpen}
        onOpenChange={(open) => {
          if (!open && busy === "invite") return;
          setInviteOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md" closeLabel={dictionary.close}>
          <DialogHeader>
            <DialogTitle>
              {inviteLink ? dictionary.inviteCreated : dictionary.inviteTitle}
            </DialogTitle>
            {inviteLink ? null : (
              <DialogDescription>
                {dictionary.inviteDescription}
              </DialogDescription>
            )}
          </DialogHeader>

          {inviteLink ? (
            oneTimeLink(inviteLink)
          ) : (
            <div className="grid gap-4">
              <label className="block space-y-1 text-sm" htmlFor="invite-name">
                <span className="flex items-center gap-0.5">
                  {dictionary.name}
                  <RequiredMark />
                </span>
                <Input
                  className="h-9"
                  id="invite-name"
                  value={inviteName}
                  onChange={(event) => setInviteName(event.target.value)}
                />
              </label>
              <RolePicker
                dictionary={dictionary}
                name="invite-role"
                value={inviteRole}
                onChange={setInviteRole}
              />
            </div>
          )}

          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            {inviteLink ? (
              <DialogClose render={<Button />}>{dictionary.done}</DialogClose>
            ) : (
              <>
                <DialogClose
                  render={
                    <Button disabled={busy === "invite"} variant="outline" />
                  }
                >
                  {dictionary.cancel}
                </DialogClose>
                <Button
                  disabled={busy !== null || !inviteName.trim()}
                  type="button"
                  onClick={() => void createInvite()}
                >
                  {busy === "invite"
                    ? dictionary.working
                    : dictionary.createInvite}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Editar pessoa: nome, e-mail e papel. */}
      <Dialog
        open={editingUser !== null}
        onOpenChange={(open) => {
          if (!open && busy === null) setEditingUser(null);
        }}
      >
        <DialogContent className="sm:max-w-md" closeLabel={dictionary.close}>
          <DialogHeader>
            <DialogTitle>{dictionary.editUser}</DialogTitle>
            <DialogDescription>{editingUser?.name}</DialogDescription>
          </DialogHeader>

          {editingUser ? (
            <>
              <div className="grid gap-4">
                <label
                  className="block space-y-1 text-sm"
                  htmlFor="edit-user-name"
                >
                  <span className="flex items-center gap-0.5">
                    {dictionary.name}
                    <RequiredMark />
                  </span>
                  <Input
                    className="h-9"
                    id="edit-user-name"
                    value={editName}
                    onChange={(event) => setEditName(event.target.value)}
                  />
                </label>
                <label
                  className="block space-y-1 text-sm"
                  htmlFor="edit-user-email"
                >
                  <span className="flex items-center gap-0.5">
                    {dictionary.email}
                    <RequiredMark />
                  </span>
                  <Input
                    className="h-9"
                    id="edit-user-email"
                    type="email"
                    value={editEmail}
                    onChange={(event) => setEditEmail(event.target.value)}
                  />
                </label>
                <RolePicker
                  dictionary={dictionary}
                  name="edit-user-role"
                  value={editRole}
                  onChange={setEditRole}
                />
              </div>
              {error ? (
                <p className="text-destructive text-sm" role="alert">
                  {error}
                </p>
              ) : null}
              <DialogFooter>
                <DialogClose
                  render={<Button disabled={busy !== null} variant="outline" />}
                >
                  {dictionary.cancel}
                </DialogClose>
                <Button
                  disabled={
                    busy !== null ||
                    !editName.trim() ||
                    !editEmail.trim() ||
                    (editName.trim() === editingUser.name &&
                      editEmail.trim() === editingUser.email &&
                      editRole === editingUser.role)
                  }
                  type="button"
                  onClick={() => saveEditedUser()}
                >
                  {busy === editingUser.id
                    ? dictionary.working
                    : dictionary.saveUser}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Link de nova senha, exibido uma vez. */}
      <Dialog
        open={resetLink !== null}
        onOpenChange={(open) => {
          if (!open) setResetLink(null);
        }}
      >
        <DialogContent className="sm:max-w-md" closeLabel={dictionary.close}>
          <DialogHeader>
            <DialogTitle>
              {replaceToken(
                dictionary.resetLinkCreated,
                "name",
                resetLink?.name ?? "",
              )}
            </DialogTitle>
          </DialogHeader>
          {resetLink ? oneTimeLink(resetLink) : null}
          <DialogFooter>
            <DialogClose render={<Button />}>{dictionary.done}</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        busy={busy !== null}
        busyLabel={dictionary.working}
        cancelLabel={dictionary.cancel}
        closeLabel={dictionary.close}
        confirmLabel={
          pending?.kind === "remove" ? dictionary.remove : dictionary.confirm
        }
        destructive={pending?.kind === "remove"}
        description={
          pending?.kind === "save"
            ? dictionary.confirmRoleDescription
            : pending?.kind === "reset"
              ? dictionary.confirmResetDescription
              : dictionary.confirmRemoveDescription
        }
        onConfirm={() => void executeAction()}
        onOpenChange={(open) => {
          if (!open && busy === null) setPending(null);
        }}
        open={pending !== null}
        title={
          pending?.kind === "save"
            ? dictionary.confirmRoleTitle
            : pending?.kind === "reset"
              ? dictionary.confirmResetTitle
              : replaceToken(
                  dictionary.confirmRemoveTitle,
                  "name",
                  pending?.user.name ?? "",
                )
        }
      />
    </section>
  );
}
