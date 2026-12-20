/**
 * The money screens: Income, Investments, Needs, Wants and Kids — what comes in,
 * what is put away, then what is spent. One place decides which records belong to which
 * screen, so the screens and the overview can never disagree about what counts
 * as a need.
 */

import {
  EFUND_CATEGORIES, INCOME_CATEGORIES, INVEST_CATEGORIES, KIDS_CATEGORIES,
  MEDICAL_CATEGORIES, NEEDS_CATEGORIES, WANTS_CATEGORIES, isDone, type Kind,
} from "./kinds";
import { needOf } from "./needs";
import { sumCents, toCents, type Cents } from "./money";
import type { ItemLike } from "./rules";

export const FINANCE_SECTIONS = [
  { key: "income", title: "Income", kind: "income",
    blurb: "What comes in, before anything goes out." },
  { key: "investments", title: "Investments", kind: "saving",
    blurb: "Money put to work, the emergency fund, and the opportunities we are looking at." },
  { key: "needs", title: "Needs", kind: "bill",
    blurb: "The essentials the household has to cover, medical included." },
  { key: "wants", title: "Wants", kind: "bill",
    blurb: "What you choose on top. The side you can change this week." },
  { key: "kids", title: "Kids", kind: "bill",
    blurb: "School, sport, clothes and everything for the children." },
] as const;

export type FinanceKey = (typeof FINANCE_SECTIONS)[number]["key"];
export const FINANCE_KEYS = FINANCE_SECTIONS.map((s) => s.key) as readonly FinanceKey[];

export const financeSection = (key: FinanceKey) =>
  FINANCE_SECTIONS.find((s) => s.key === key)!;

/** The records a finance screen owns. */
export function financeRows(key: FinanceKey, items: ItemLike[]): ItemLike[] {
  const live = items.filter((i) => !i.archivedAt);
  if (key === "income") return live.filter((i) => i.kind === "income");
  // The emergency fund and the deals pipeline used to have screens of their own.
  if (key === "investments") return live.filter((i) => i.kind === "saving" || i.kind === "investment");
  const want = key === "wants" ? "Want" : key === "kids" ? "Kids" : "Need";
  return live.filter(
    (i) =>
      ((i.kind === "bill" || i.kind === "onceoff" || i.kind === "maintenance") && needOf(i) === want) ||
      // Medical had its own screen; it is a need.
      (key === "needs" && i.kind === "medical"),
  );
}

export function financeCategories(key: FinanceKey): readonly string[] {
  if (key === "income") return INCOME_CATEGORIES;
  if (key === "investments") return [...INVEST_CATEGORIES, ...EFUND_CATEGORIES];
  if (key === "kids") return KIDS_CATEGORIES;
  return key === "wants" ? WANTS_CATEGORIES : [...NEEDS_CATEGORIES, ...MEDICAL_CATEGORIES];
}

/** The defaults a new record gets when added from a given screen. */
export function financeDefaults(key: FinanceKey): Record<string, string> {
  if (key === "investments") return { bucket: "Investments" };
  if (key === "needs") return { need: "Need" };
  if (key === "wants") return { need: "Want" };
  if (key === "kids") return { need: "Kids" };
  return {};
}

/**
 * What the open items in a section come to. These are the things that have come
 * up — a quote, a repair, a trip — not the budget itself. Settled and archived
 * records are not open, so the figure is what is still on the table.
 */
export function openTotal(rows: ItemLike[]): Cents {
  return sumCents(
    rows.filter((item) => !item.archivedAt && !isDone(item as Parameters<typeof isDone>[0]))
        .map((item) => item.amount),
  );
}

/**
 * The figure typed in from the household's real budget, one per section, kept as
 * the rand string the form submitted. The app does not try to be the budget: it
 * holds the number you already decided elsewhere, so the things that come up can
 * be read against it.
 */
/**
 * Emergency fund and medical figures typed in before those screens were folded
 * into Investments and Needs are kept and still counted, so the month's total
 * does not quietly drop when the screens change.
 */
export type Budget = Partial<Record<FinanceKey | "efund" | "medical", string | null>>;

export interface SectionMoney {
  /** The figure typed in from the real budget. Zero when nothing is typed. */
  budgeted: Cents;
  /** Whether anyone has typed a figure at all, which is not the same as zero. */
  set: boolean;
  /** What the open items in this section come to. */
  open: Cents;
  /** Budget less what is open. Negative means the section is over. */
  left: Cents;
}

export function sectionMoney(key: FinanceKey, items: ItemLike[], budget: Budget | null): SectionMoney {
  const typed = budget?.[key];
  const set = typed !== null && typed !== undefined && String(typed).trim() !== "";
  const budgeted = set ? toCents(typed) : 0;
  const open = openTotal(financeRows(key, items));
  return { budgeted, set, open, left: budgeted - open };
}

export interface MonthlyBudget {
  income: Cents;
  /** Investments, plus any emergency fund figure typed in before it was folded in. */
  investments: Cents;
  /** Needs, plus any medical figure typed in before it was folded in. */
  needs: Cents;
  wants: Cents;
  kids: Cents;
  /** Everything the month has already promised. */
  committed: Cents;
  /** What is left once the month has been promised — the budget's own headline. */
  leftOver: Cents;
  /** Whether every section has a figure, so the headline can be trusted. */
  complete: boolean;
}

/**
 * The budget's summary line, from the figures the household typed in. Capex sits
 * outside it on purpose: a quote for a kitchen is not a monthly commitment, and
 * folding it in makes every month look like a disaster.
 */
export function monthlyBudget(budget: Budget | null): MonthlyBudget {
  const of = (key: keyof Budget) => {
    const typed = budget?.[key];
    return typed === null || typed === undefined || String(typed).trim() === "" ? 0 : toCents(typed);
  };
  const income = of("income");
  const investments = of("investments") + of("efund");
  const needs = of("needs") + of("medical");
  const wants = of("wants");
  const kids = of("kids");
  const committed = investments + needs + wants + kids;
  const complete = FINANCE_KEYS.every((key) => {
    const typed = budget?.[key];
    return typed !== null && typed !== undefined && String(typed).trim() !== "";
  });
  return { income, investments, needs, wants, kids, committed, leftOver: income - committed, complete };
}

/** Capex committed but not yet paid, which lives outside the monthly budget. */
export function capexOutstanding(items: ItemLike[]): Cents {
  return sumCents(
    items
      .filter((i) => i.kind === "projectexp" && !i.archivedAt && !isDone(i as Parameters<typeof isDone>[0]))
      .map((i) => i.amount),
  );
}

export const EXPENSE_SCREEN_KINDS: readonly Kind[] = ["bill", "onceoff", "maintenance"];
