import { describe, expect, it } from "vitest";
import {
  CATEGORIES, FINANCE_FIRST, categoryOf, groupByCategory, openInCategory, openInSlot, slotOf, totalOf,
} from "@/lib/domain/plan";
import { normalizeSlot, type Kind } from "@/lib/domain/kinds";
import { experienceWindow } from "@/lib/domain/week";
import { monthBeingSet, nextMonthlyMeeting, nextWeeklyMeeting } from "@/lib/domain/week";
import type { ItemLike } from "@/lib/domain/rules";

// Sunday 20 December 2026. The week started on Friday the 18th.
const NOW = "2026-12-20";

const item = (over: Partial<ItemLike> & { kind: Kind }): ItemLike => ({
  id: Math.random().toString(36).slice(2),
  title: "x", who: null, dueDate: null, amount: null, status: null, stage: null,
  slot: null, slotWeek: null, section: null, linkedItemId: null,
  createdAt: "2026-12-01T00:00:00.000Z", ...over,
});

describe("the eight categories", () => {
  it("are life first, then finance", () => {
    expect(CATEGORIES.map((c) => c.key)).toEqual([
      "goals", "experiences", "prayer", "income", "investments", "needs", "wants", "kids",
    ]);
  });

  it("are finance first, then life, for the weekly meeting", () => {
    expect(FINANCE_FIRST.map((c) => c.key)).toEqual([
      "income", "investments", "needs", "wants", "kids", "goals", "experiences", "prayer",
    ]);
  });

  it("give every record a home, retired kinds included", () => {
    expect(categoryOf(item({ kind: "lifegoal" }))).toBe("goals");
    expect(categoryOf(item({ kind: "sowing" }))).toBe("prayer");
    expect(categoryOf(item({ kind: "unbelief" }))).toBe("prayer");
    expect(categoryOf(item({ kind: "investment" }))).toBe("investments");
    expect(categoryOf(item({ kind: "saving", bucket: "Emergency fund" }))).toBe("investments");
    expect(categoryOf(item({ kind: "medical" }))).toBe("needs");
    expect(categoryOf(item({ kind: "maintenance" }))).toBe("needs");
    expect(categoryOf(item({ kind: "bill", need: "Want" }))).toBe("wants");
    expect(categoryOf(item({ kind: "bill", need: "Kids" }))).toBe("kids");
    expect(categoryOf(item({ kind: "decision" }))).toBeNull();
  });

  it("file a task by the section it was written under", () => {
    expect(categoryOf(item({ kind: "task", section: "experiences" }))).toBe("experiences");
    expect(categoryOf(item({ kind: "task", section: "kingdom" }))).toBe("prayer");
    expect(categoryOf(item({ kind: "task", section: "general" }))).toBe("needs");
    expect(categoryOf(item({ kind: "task" }))).toBe("needs");
  });
});

describe("slots", () => {
  it("read the old names as the slot they now mean", () => {
    expect(normalizeSlot("Monthly drive")).toBe("Monthly");
    expect(normalizeSlot("To decide together")).toBe("Monthly");
    expect(normalizeSlot("This week")).toBe("This week");
    expect(normalizeSlot(null)).toBeNull();
    expect(normalizeSlot("nonsense")).toBeNull();
  });

  it("move next week into this week once its week arrives", () => {
    expect(slotOf(item({ kind: "bill", slot: "Next week", slotWeek: "2026-12-11" }), NOW)).toBe("This week");
    expect(slotOf(item({ kind: "bill", slot: "Next week", slotWeek: "2026-12-18" }), NOW)).toBe("Next week");
  });

  it("collect open items of every kind, and leave done ones out", () => {
    const items = [
      item({ id: "a", kind: "prayer", status: "Praying", slot: "This week" }),
      item({ id: "b", kind: "bill", status: "To pay", slot: "This week" }),
      item({ id: "c", kind: "bill", status: "Paid", slot: "This week" }),
      item({ id: "d", kind: "experience", stage: "Planning", slot: "Monthly drive" }),
      item({ id: "e", kind: "decision", slot: "This week" }),
    ];
    expect(openInSlot(items, "This week", NOW).map((i) => i.id).sort()).toEqual(["a", "b"]);
    expect(openInSlot(items, "Monthly", NOW).map((i) => i.id)).toEqual(["d"]);
  });

  it("group a meeting's items in the meeting's order", () => {
    const items = [
      item({ kind: "prayer", status: "Praying" }),
      item({ kind: "income" }),
    ];
    expect(groupByCategory(items, FINANCE_FIRST).map((g) => g.category.key)).toEqual(["income", "prayer"]);
    expect(groupByCategory(items, CATEGORIES).map((g) => g.category.key)).toEqual(["prayer", "income"]);
  });

  it("list a category's open items whatever their slot", () => {
    const items = [
      item({ kind: "prayer", status: "Praying" }),
      item({ kind: "sowing", status: "Committed", slot: "Monthly" }),
      item({ kind: "prayer", status: "Answered" }),
    ];
    expect(openInCategory(items, "prayer")).toHaveLength(2);
  });
});

describe("the meetings", () => {
  it("meets monthly on the 26th, moving to next month once it has passed", () => {
    expect(nextMonthlyMeeting("2026-12-20")).toBe("2026-12-26");
    expect(nextMonthlyMeeting("2026-12-26")).toBe("2026-12-26");
    expect(nextMonthlyMeeting("2026-12-27")).toBe("2027-01-26");
  });

  it("sets the month after the meeting", () => {
    expect(monthBeingSet("2026-12-20")).toBe("2027-01-01");
    expect(monthBeingSet("2026-12-28")).toBe("2027-02-01");
  });

  it("meets weekly on Friday", () => {
    expect(nextWeeklyMeeting("2026-12-20")).toBe("2026-12-25");
    expect(nextWeeklyMeeting("2026-12-25")).toBe("2026-12-25");
  });
});

describe("totals", () => {
  it("leave out a task that carries its parent's amount", () => {
    const items = [
      item({ id: "goal", kind: "lifegoal", amount: 50_000_000 }),
      item({ kind: "task", amount: 50_000_000, linkedItemId: "goal" }),
      item({ kind: "task", amount: 450 }),
    ];
    expect(totalOf(items)).toBe(5_000_045_000);
  });
});

describe("experienceWindow", () => {
  const now = "2026-12-20";
  it("puts past and this-month dates in This month", () => {
    expect(experienceWindow("2026-11-02", now)).toBe("This month");
    expect(experienceWindow("2026-12-31", now)).toBe("This month");
  });
  it("puts January in Next month even across the year end", () => {
    expect(experienceWindow("2027-01-15", now)).toBe("Next month");
  });
  it("splits this year and next year", () => {
    expect(experienceWindow("2026-08-10", "2026-03-05")).toBe("This year");
    expect(experienceWindow("2027-06-01", now)).toBe("Next year");
  });
  it("leaves undated and far-off experiences out", () => {
    expect(experienceWindow(null, now)).toBeNull();
    expect(experienceWindow("2028-01-01", now)).toBeNull();
  });
});
