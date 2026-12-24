import { describe, expect, it } from "vitest";

import {
  fillTemplate,
  formatGreeting,
  timeOfDayKey,
} from "@/lib/Modules/Home/format";
import { getPanelDictionary } from "@/lib/i18n/panel";

describe("Home greeting helpers", () => {
  it("replaces every canonical name placeholder", () => {
    expect(formatGreeting("Hi, {name}! {name} is ready.", "Ada")).toBe(
      "Hi, Ada! Ada is ready.",
    );
  });

  it("preserves literal replacement characters in user names", () => {
    expect(formatGreeting("Hello, {name}.", "<b>$&</b>")).toBe(
      "Hello, <b>$&</b>.",
    );
  });

  it("maps hours to morning/afternoon/evening", () => {
    expect(timeOfDayKey(8)).toBe("morning");
    expect(timeOfDayKey(14)).toBe("afternoon");
    expect(timeOfDayKey(20)).toBe("evening");
  });

  it("fills overview detail templates", () => {
    expect(
      fillTemplate(getPanelDictionary("en").home.pendingMore, { count: 8 }),
    ).toBe("Show 8 more");
  });
});
