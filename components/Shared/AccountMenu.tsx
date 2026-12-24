"use client";

/**
 * Rodapé do menu do painel: Ver site, Notificações e a conta (perfil, tema, itens do menu, sair).
 *
 * Fonte única dessas ações: o `Sidebar` (de `lg` em diante) o mostra embaixo e o diálogo "Mais" da
 * `BottomNav` (abaixo de `lg`) o repete, porque o celular não tem outra casca para elas.
 */

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ChevronsUpDown, ExternalLink } from "lucide-react";
import { useTheme } from "next-themes";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PanelIcon } from "@/components/Shared/PanelIcons";
import { sideRowClass } from "@/components/Shared/sideRow";
import { useMenuVisibility } from "@/components/Shared/useMenuVisibility";
import { authClient } from "@/lib/auth-client";
import { NotificationBell } from "@/lib/Modules/Notifications/Components/NotificationBell";
import { visibleMenuItems } from "@/lib/Modules/Panel/Permissions";
import type { EffectiveRole } from "@/lib/Modules/Panel/Types";
import type { PanelDictionary } from "@/lib/i18n/panel";
import type { PanelFormatSettings } from "@/lib/Modules/Settings/format";
import { cn } from "@/lib/utils";

export type AccountMenuProps = {
  dictionary: PanelDictionary;
  initialUnreadCount: number;
  locale: string;
  formatSettings?: PanelFormatSettings;
  role: EffectiveRole;
  user: { name: string };
};

export function AccountMenu({
  collapsed = false,
  dictionary,
  initialUnreadCount,
  locale,
  formatSettings,
  role,
  user,
}: AccountMenuProps & {
  /** Só ícones: o menu lateral recolhido dos editores. */
  collapsed?: boolean;
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [profileOpen, setProfileOpen] = useState(false);
  const [menuCustomizeOpen, setMenuCustomizeOpen] = useState(false);
  const [name, setName] = useState(user.name);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const isDark = mounted && resolvedTheme === "dark";
  const { hiddenKeys, toggleKey } = useMenuVisibility();
  const roleItems = visibleMenuItems(role);
  const siteItem = roleItems.find((item) => item.key === "home");

  async function handleProfileSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    setProfileStatus(null);

    const response = await fetch("/api/admin/profile", {
      body: JSON.stringify({ name }),
      headers: { "content-type": "application/json" },
      method: "PUT",
    });

    if (!response.ok) {
      setProfileError(
        response.status === 400
          ? dictionary.profile.invalidName
          : dictionary.profile.updateFailed,
      );
      return;
    }

    const result = (await response.json()) as { user?: { name?: string } };
    if (result.user?.name) {
      setName(result.user.name);
    }
    setProfileStatus(dictionary.profile.saved);
    router.refresh();
  }

  async function handleLogout() {
    await authClient.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="grid gap-0.5">
      {siteItem && !hiddenKeys.includes("home") ? (
        <Link
          aria-label={dictionary.menu.home}
          className={sideRowClass({ collapsed })}
          href={siteItem.href}
          title={collapsed ? dictionary.menu.home : undefined}
        >
          <ExternalLink aria-hidden className="size-4 shrink-0" />
          {collapsed ? null : <span>{dictionary.menu.home}</span>}
        </Link>
      ) : null}
      <NotificationBell
        buttonClassName={sideRowClass({ collapsed })}
        copy={dictionary.notifications}
        formatSettings={formatSettings}
        initialUnreadCount={initialUnreadCount}
        label={collapsed ? undefined : dictionary.shell.notifications}
        locale={locale}
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`${dictionary.shell.profile}: ${name}`}
          render={
            <Button
              className={cn(sideRowClass({ collapsed }), "h-11 px-2")}
              variant="ghost"
            />
          }
        >
          <Avatar size="sm">
            <AvatarFallback data-testid="panel-profile-avatar">
              {initials(name)}
            </AvatarFallback>
          </Avatar>
          {collapsed ? null : (
            <>
              <span className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="text-foreground truncate">{name}</span>
                <span className="text-xs">
                  {dictionary.profile.roles[role]}
                </span>
              </span>
              <ChevronsUpDown aria-hidden className="size-3.5 opacity-70" />
            </>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-52" side="top">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              {name} · {dictionary.profile.roles[role]}
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setProfileOpen(true)}>
            {dictionary.shell.profile}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!mounted}
            onClick={() => setTheme(isDark ? "light" : "dark")}
          >
            {isDark
              ? dictionary.shell.switchToLight
              : dictionary.shell.switchToDark}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setMenuCustomizeOpen(true)}>
            {dictionary.shell.customizeMenu}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleLogout}>
            {dictionary.profile.logout}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Toggle de abas do menu — preferência localStorage, não permissão. */}
      <Dialog onOpenChange={setMenuCustomizeOpen} open={menuCustomizeOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{dictionary.shell.customizeMenu}</DialogTitle>
            <DialogDescription>
              {dictionary.shell.customizeMenuDescription}
            </DialogDescription>
          </DialogHeader>
          <DialogClose
            aria-label={dictionary.profile.close}
            render={
              <Button
                className="absolute top-2 right-2"
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <span aria-hidden="true">×</span>
          </DialogClose>
          <ul className="grid gap-1">
            {roleItems.map((item) => {
              const checked = !hiddenKeys.includes(item.key);
              return (
                <li key={item.key}>
                  <label className="hover:bg-muted flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm">
                    <input
                      name="visible-menu-items"
                      checked={checked}
                      className="accent-primary size-4"
                      type="checkbox"
                      onChange={() => toggleKey(item.key)}
                    />
                    <PanelIcon
                      className="size-4 shrink-0"
                      iconKey={item.iconKey}
                    />
                    <span>{dictionary.menu[item.labelKey]}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              {dictionary.profile.close}
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog onOpenChange={setProfileOpen} open={profileOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{dictionary.profile.title}</DialogTitle>
            <DialogDescription>
              {dictionary.profile.description}
            </DialogDescription>
          </DialogHeader>
          <DialogClose
            aria-label={dictionary.profile.close}
            render={
              <Button
                className="absolute top-2 right-2"
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <span aria-hidden="true">×</span>
          </DialogClose>
          <form className="grid gap-4" onSubmit={handleProfileSubmit}>
            <label
              className="grid gap-1.5 text-sm font-medium"
              htmlFor="profile-name"
            >
              {dictionary.profile.name}
              <Input
                id="profile-name"
                maxLength={120}
                name="name"
                onChange={(event) => setName(event.target.value)}
                required
                data-testid="panel-profile-name"
                value={name}
              />
            </label>
            <div className="grid gap-1.5 text-sm">
              <span className="font-medium">{dictionary.profile.role}</span>
              <span className="text-muted-foreground">
                {dictionary.profile.roles[role]}
              </span>
            </div>
            {profileError ? (
              <p className="text-destructive text-sm" role="alert">
                {profileError}
              </p>
            ) : null}
            {profileStatus ? (
              <p className="text-sm" role="status">
                {profileStatus}
              </p>
            ) : null}
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                {dictionary.profile.close}
              </DialogClose>
              <Button type="submit">{dictionary.profile.save}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Até duas iniciais para o avatar. */
function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
