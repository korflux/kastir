import { describe, expect, it } from "vitest";

import {
  MENU_ITEMS,
  SYSTEM_ITEMS,
  findMenuItemForPath,
  groupSideNav,
  isEditorPath,
  isSettingsAreaPath,
  sideNavKeyForPath,
  partitionBottomNav,
  settingsEntry,
  toEffectiveRole,
  visibleMenuItems,
} from "@/lib/Modules/Panel/Permissions";
import { authorizePanelPath } from "@/lib/Modules/Panel/Policy";

describe("side menu", () => {
  it("offers a system screen exactly to the roles the server policy allows", () => {
    for (const item of SYSTEM_ITEMS) {
      for (const role of ["MASTER", "ADMIN", "EDITOR"] as const) {
        const access = authorizePanelPath(item.href, {
          user: { isMaster: role === "MASTER", role },
        } as never);
        expect([item.key, role, access.status]).toEqual([
          item.key,
          role,
          item.roles.includes(role) ? "allow" : "forbidden",
        ]);
      }
    }
  });

  it("groups content and system, without the public site and hidden items", () => {
    const keys = (role: "MASTER" | "EDITOR", hidden: string[] = []) => {
      const { content, system } = groupSideNav(role, hidden);
      return [content.map((i) => i.key), system.map((i) => i.key)];
    };
    expect(keys("MASTER")).toEqual([
      ["panel", "pages", "media", "scripts", "splitTests"],
      ["connections", "users", "logs", "settings"],
    ]);
    expect(keys("EDITOR", ["media"])).toEqual([
      ["panel", "pages", "scripts", "splitTests"],
      ["connections"],
    ]);
  });

  it("marks the closest system screen as active", () => {
    expect(sideNavKeyForPath("/admin/settings/logs")).toBe("logs");
    expect(sideNavKeyForPath("/admin/settings/backup")).toBe("settings");
    expect(sideNavKeyForPath("/admin/pages/abc")).toBe("pages");
    expect(sideNavKeyForPath("/admin/unknown")).toBeUndefined();
  });

  it("offers one settings entry, on a screen the role can open", () => {
    expect(settingsEntry("MASTER")?.href).toBe("/admin/settings");
    expect(settingsEntry("ADMIN")?.href).toBe("/admin/settings");
    expect(settingsEntry("EDITOR")?.href).toBe("/admin/settings/connections");
    expect(isSettingsAreaPath("/admin/users")).toBe(true);
    expect(isSettingsAreaPath("/admin/settings/logs")).toBe(true);
    expect(isSettingsAreaPath("/admin/usersx")).toBe(false);
  });

  it("keeps the team reachable even when an old preference hides it", () => {
    expect(
      groupSideNav("MASTER", ["users"]).system.map((item) => item.key),
    ).toContain("users");
  });

  it("recognizes only content editors as editor routes", () => {
    expect(isEditorPath("/admin/pages/new")).toBe(true);
    expect(isEditorPath("/admin/pages")).toBe(false);
    expect(isEditorPath("/admin/pages/")).toBe(false);
    expect(isEditorPath("/admin/settings/logs")).toBe(false);
  });
});

describe("panel permissions", () => {
  it("derives the master role from isMaster", () => {
    expect(toEffectiveRole({ role: "EDITOR", isMaster: true })).toBe("MASTER");
  });

  it("accepts only the supported non-master roles", () => {
    expect(toEffectiveRole({ role: "ADMIN", isMaster: false })).toBe("ADMIN");
    expect(toEffectiveRole({ role: "EDITOR", isMaster: false })).toBe("EDITOR");
  });

  it("fails closed for an invalid role", () => {
    expect(() => toEffectiveRole({ role: "OWNER", isMaster: false })).toThrow(
      "Invalid panel role",
    );
    expect(() => toEffectiveRole({ role: undefined })).toThrow(
      "Invalid panel role",
    );
  });

  it("shows Home + six topbar items to master/admin and five modules to editor", () => {
    expect(visibleMenuItems("MASTER")).toHaveLength(7);
    expect(visibleMenuItems("ADMIN")).toHaveLength(7);
    expect(visibleMenuItems("EDITOR")).toHaveLength(6);
    expect(visibleMenuItems("MASTER").map((item) => item.key)).toEqual([
      "home",
      "panel",
      "pages",
      "media",
      "scripts",
      "splitTests",
      "users",
    ]);
    expect(visibleMenuItems("EDITOR").map((item) => item.key)).toEqual([
      "home",
      "panel",
      "pages",
      "media",
      "scripts",
      "splitTests",
    ]);
    // System screens are not in MENU_ITEMS; Policy authorizes them by role.
    expect(MENU_ITEMS.map((item) => item.key)).not.toContain("settings");
    expect(MENU_ITEMS.map((item) => item.key)).not.toContain("backup");
  });

  it("matches exact routes and subroutes without letting panel capture them", () => {
    expect(findMenuItemForPath("/")?.key).toBe("home");
    expect(findMenuItemForPath("/admin")?.key).toBe("panel");
    expect(findMenuItemForPath("/admin/")?.key).toBe("panel");
    expect(findMenuItemForPath("/admin/users")?.key).toBe("users");
    expect(findMenuItemForPath("/admin/users/123")?.key).toBe("users");
    expect(findMenuItemForPath("/admin/custom-code")?.key).toBe("scripts");
    expect(findMenuItemForPath("/admin/custom-code/abc")?.key).toBe("scripts");
    // As telas do grupo Sistema existem, mas não têm entrada em MENU_ITEMS.
    expect(findMenuItemForPath("/admin/logs")).toBeUndefined();
    expect(findMenuItemForPath("/admin/settings")).toBeUndefined();
    expect(findMenuItemForPath("/admin/unknown")).toBeUndefined();
  });

  it("partitions visible items into fixed primary and overflow navigation", () => {
    const master = partitionBottomNav(visibleMenuItems("MASTER"));
    const editor = partitionBottomNav(visibleMenuItems("EDITOR"));

    expect(master.primary.map((item) => item.key)).toEqual([
      "panel",
      "pages",
      "media",
      "scripts",
    ]);
    expect(master.overflow.map((item) => item.key)).toEqual([
      "splitTests",
      "users",
    ]);
    expect(editor.primary.map((item) => item.key)).toEqual([
      "panel",
      "pages",
      "media",
      "scripts",
    ]);
    expect(editor.overflow.map((item) => item.key)).toEqual(["splitTests"]);
    // Home só no topbar; bottom nav não carrega o link do site público.
    expect(master.primary.map((item) => item.key)).not.toContain("home");
    expect(master.overflow.map((item) => item.key)).not.toContain("home");
    expect(MENU_ITEMS[0].href).toBe("/");
    expect(MENU_ITEMS[0].key).toBe("home");
  });
});
