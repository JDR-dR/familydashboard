/**
 * The simplified dashboard: eight categories, three slots, two meetings.
 *
 * Every item belongs to one category — Goals, Experiences and Prayer on the life
 * side; Income, Investments, Needs, Wants and Kids on the finance side — and
 * carries one slot: This week, Next week or Monthly. The weekly meeting works
 * through This week, finance first. The monthly meeting, on the 26th, reviews
 * life first and then sets the month ahead.
 *
 * Pure: no imports from db, next or React.
 */

import { isDone, normalizeSlot, type Kind, type Slot } from "./kinds";
import { needOf } from "./needs";
import type { ItemLike } from "./rules";
import { sumCents, type Cents } from "./money";
import { today, weekStart } from "./week";

export type CategoryKey =
  | "goals" | "experiences" | "prayer"
  | "income" | "investments" | "needs" | "wants" | "kids";

export interface CategoryDef {
  key: CategoryKey;
  title: string;
  group: "life" | "finance";
  /** Where the category lives in the app. */
  href: string;
}

/** Life first, then finance: the order of the navigation and of the monthly meeting. */
export const CATEGORIES: readonly CategoryDef[] = [
  { key: "goals", title: "Goals", group: "life", href: "/goals" },
  { key: "experiences", title: "Experiences", group: "life", href: "/experiences" },
  { key: "prayer", title: "Prayer", group: "life", href: "/prayer" },
  { key: "income", title: "Income", group: "finance", href: "/finance/income" },
  { key: "investments", title: "Investments", group: "finance", href: "/finance/investments" },
  { key: "needs", title: "Needs", group: "finance", href: "/finance/needs" },
  { key: "wants", title: "Wants", group: "finance", href: "/finance/wants" },
  { key: "kids", title: "Kids", group: "finance", href: "/finance/kids" },
];

/** Finance first, then life: the order of the weekly meeting. */
export const FINANCE_FIRST: readonly CategoryDef[] = [
  ...CATEGORIES.filter((c) => c.group === "finance"),
  ...CATEGORIES.filter((c) => c.group === "life"),
];

export const categoryDef = (key: CategoryKey) => CATEGORIES.find((c) => c.key === key)!;

/** Where a task lands, from the section it was filed under. */
const TASK_SECTION: Record<string, CategoryKey> = {
  goals: "goals", projects: "goals", experiences: "experiences", kingdom: "prayer",
  income: "income", investments: "investments", home: "needs", medical: "needs",
  general: "needs",
};

/**
 * The one place that decides which category a record belongs to. Kinds retired
 * from the navigation still land somewhere: sowing and unbelief under Prayer,
 * deals and savings under Investments, medical and maintenance under Needs.
 * Decisions and retired strategy cards belong to no category.
 */
export function categoryOf(item: ItemLike): CategoryKey | null {
  switch (item.kind as Kind) {
    case "lifegoal": case "project": case "projectexp": return "goals";
    case "experience": return "experiences";
    case "prayer": case "sowing": case "unbelief": return "prayer";
    case "income": return "income";
    case "saving": case "investment": return "investments";
    case "medical": return "needs";
    case "bill": case "onceoff": case "maintenance": {
      const need = needOf(item);
      return need === "Want" ? "wants" : need === "Kids" ? "kids" : "needs";
    }
    case "task": return TASK_SECTION[item.section ?? "general"] ?? "needs";
    default: return null;
  }
}

/**
 * The slot an item is in today. A "Next week" item set in an earlier week has
 * arrived, so it reads as "This week" even before the rollover is written.
 */
export function slotOf(item: ItemLike, now = today()): Slot | null {
  const slot = normalizeSlot(item.slot);
  if (slot === "Next week" && item.slotWeek && item.slotWeek < weekStart(now)) return "This week";
  return slot;
}

const byDue = (a: ItemLike, b: ItemLike) =>
  (a.dueDate ?? "9999-99-99").localeCompare(b.dueDate ?? "9999-99-99");

/** Everything open in a slot, across every category, soonest first. */
export function openInSlot(items: ItemLike[], slot: Slot, now = today()): ItemLike[] {
  return items
    .filter((item) => !item.archivedAt && !isDone(item) && categoryOf(item) && slotOf(item, now) === slot)
    .sort(byDue);
}

/** Open items in one category, whatever their slot, soonest first. */
export function openInCategory(items: ItemLike[], key: CategoryKey): ItemLike[] {
  return items
    .filter((item) => !item.archivedAt && !isDone(item) && categoryOf(item) === key)
    .sort(byDue);
}

/** Items in a list, split by category in the given order. Empty groups are left out. */
export function groupByCategory(
  items: ItemLike[],
  order: readonly CategoryDef[] = CATEGORIES,
): Array<{ category: CategoryDef; items: ItemLike[] }> {
  return order
    .map((category) => ({ category, items: items.filter((item) => categoryOf(item) === category.key) }))
    .filter((group) => group.items.length > 0);
}

/**
 * What a list of items comes to. A task created from another item carries its
 * parent's amount, so counting both would double it: the task is left out, as it
 * is from cash required.
 */
export function totalOf(items: ItemLike[]): Cents {
  return sumCents(items.filter((item) => !(item.kind === "task" && item.linkedItemId)).map((item) => item.amount));
}
