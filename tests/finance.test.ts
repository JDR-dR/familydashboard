import { describe, expect, it } from "vitest";
import {
  capexOutstanding, financeCategories, financeDefaults, financeRows, monthlyBudget,
  openTotal, sectionMoney, type Budget,
} from "@/lib/domain/finance";
import { catsOf, HORIZONS, normalizeHorizon } from "@/lib/domain/kinds";
import type { ItemLike } from "@/lib/domain/rules";
import type { Kind } from "@/lib/domain/kinds";

const base = (over: Partial<ItemLike> & { kind: Kind }): ItemLike => ({
  id: Math.random().toString(36).slice(2),
  title: "x", who: null, dueDate: null, amount: null, status: null, stage: null,
  slot: null, slotWeek: null, section: null, linkedItemId: null,
  createdAt: "2026-01-01T00:00:00.000Z", ...over,
});

/* The real budget's own figures, as they would be typed in from the spreadsheet. */
const typed: Budget = {
  income: "111500.00",
  investments: "7600.00",
  efund: "4000.00",
  needs: "75539.00",
  wants: "12750.00",
  medical: "8000.00",
  kids: "0.00",
};

/* The lines behind those figures, used to check which screen owns what. */
const NEEDS: Array<[string, number]> = [
  ["Home mortgage", 32500], ["Rates, taxes, electricity & water", 7000], ["Food", 15000],
  ["Vehicles", 8000], ["Bank charges", 950], ["Medical aid", 7500], ["Gap cover", 650],
  ["Life & buy-sell policy", 2239], ["Insurance — personal", 1700],
];
const WANTS: Array<[string, number]> = [
  ["Clothing", 1000], ["Home & garden", 750], ["Pets & food", 650],
  ["Wellness & personal care", 2000], ["Sport & subscriptions", 500], ["Gear repairs", 1000],
  ["Gifts", 1000], ["Homeware", 1000], ["Entertainment", 2000], ["Printing & stationery", 850],
  ["Travel — national", 1000], ["Travel — international", 1000], ["Tithing", 0],
];

const budget: ItemLike[] = [
  base({ kind: "income", category: "DI — Salary (John)", amount: 43000, repeat: "Monthly" }),
  base({ kind: "income", category: "DI — Salary (Moniek)", amount: 30500, repeat: "Monthly" }),
  base({ kind: "income", category: "DI — Dividends (medical)", amount: 8000, repeat: "Monthly", stream: "Passive" }),
  base({ kind: "income", category: "DI — Trust transfer", amount: 30000, repeat: "Monthly", stream: "Passive" }),
  base({ kind: "saving", bucket: "Investments", category: "TFSA — John", amount: 3800, repeat: "Monthly", status: "Scheduled" }),
  base({ kind: "saving", bucket: "Investments", category: "TFSA — Moniek", amount: 3800, repeat: "Monthly", status: "Scheduled" }),
  base({ kind: "saving", bucket: "Emergency fund", category: "Emergency fund", amount: 4000, repeat: "Monthly", status: "Scheduled" }),
  ...NEEDS.map(([c, a]) => base({ kind: "bill", category: c, amount: a, repeat: "Monthly", status: "To pay", need: "Need" })),
  ...WANTS.map(([c, a]) => base({ kind: "bill", category: c, amount: a, repeat: "Monthly", status: "To pay", need: "Want" })),
  base({ kind: "medical", category: "Medical — expenses", amount: 2500, repeat: "Monthly", status: "To pay" }),
  base({ kind: "medical", category: "Medical — doctors", amount: 2500, repeat: "Monthly", status: "To pay" }),
  base({ kind: "medical", category: "Medical — dental & provision", amount: 3000, repeat: "Monthly", status: "To pay" }),
];

describe("the totals reconcile to the budget", () => {
  const b = monthlyBudget(typed);
  it("income is R111,500", () => expect(b.income).toBe(11_150_000));
  it("investments are R7,600 plus the R4,000 emergency fund typed in before it was folded in", () =>
    expect(b.investments).toBe(1_160_000));
  it("needs are R75,539 plus the R8,000 medical typed in before it was folded in", () =>
    expect(b.needs).toBe(8_353_900));
  it("wants are R12,750", () => expect(b.wants).toBe(1_275_000));
  it("a kids figure typed in before Kids was folded into Needs is added to needs", () =>
    expect(monthlyBudget({ ...typed, kids: "1000.00" }).needs).toBe(8_353_900 + 100_000));
  it("committed is R107,889, leaving R3,611 — the budget's own summary line", () => {
    expect(b.committed).toBe(10_788_900);
    // Cell B13 of the spreadsheet: "Left over / short", R3,611.
    expect(b.leftOver).toBe(361_100);
  });

});

describe("a section not typed in is not the same as zero", () => {
  it("reads as unset, and the headline says so", () => {
    const b = monthlyBudget({ needs: "100.00" });
    expect(b.complete).toBe(false);
    expect(b.wants).toBe(0);
  });

  it("is complete only once every section has a figure", () => {
    expect(monthlyBudget(typed).complete).toBe(true);
  });

  it("treats a blank string as unset", () => {
    expect(sectionMoney("wants", [], { wants: "" }).set).toBe(false);
    expect(sectionMoney("wants", [], { wants: "0.00" }).set).toBe(true);
  });
});

describe("what is on the table against what is budgeted", () => {
  const rows = [
    base({ kind: "bill", need: "Want", amount: 1200, status: "To pay" }),
    base({ kind: "onceoff", need: "Want", amount: 800, status: "To pay" }),
    base({ kind: "bill", need: "Want", amount: 5000, status: "Paid" }),
    base({ kind: "bill", need: "Want", amount: 9000, archivedAt: "2026-01-01T00:00:00.000Z" }),
  ];

  it("adds up only what is still open", () => {
    expect(openTotal(financeRows("wants", rows))).toBe(200_000);
  });

  it("reads the open total against the figure typed in", () => {
    const m = sectionMoney("wants", rows, typed);
    expect(m.budgeted).toBe(1_275_000);
    expect(m.open).toBe(200_000);
    expect(m.left).toBe(1_075_000);
  });

  it("goes negative when more is on the table than the budget allows", () => {
    const m = sectionMoney("wants", rows, { wants: "1000.00" });
    expect(m.left).toBe(-100_000);
  });
});

describe("which screen owns what", () => {
  it("puts every saving, the emergency fund included, and every deal under investments", () => {
    const rows = [
      base({ kind: "saving", bucket: "Investments", amount: 100 }),
      base({ kind: "saving", bucket: "Emergency fund", amount: 200 }),
      base({ kind: "saving", amount: 300 }),
      base({ kind: "investment", stage: "Research", amount: 400 }),
    ];
    expect(financeRows("investments", rows)).toHaveLength(4);
  });

  it("puts medical and kids' costs under needs", () => {
    const rows = [
      base({ kind: "medical", amount: 1, status: "To pay" }),
      base({ kind: "bill", need: "Kids", amount: 1 }),
      base({ kind: "onceoff", need: "Kids", amount: 1 }),
    ];
    expect(financeRows("needs", rows)).toHaveLength(3);
    expect(financeRows("wants", rows)).toHaveLength(0);
  });

  it("splits expenses by need or want across all three expense kinds", () => {
    const rows = [
      base({ kind: "bill", need: "Need", amount: 1 }),
      base({ kind: "onceoff", need: "Want", amount: 1 }),
      base({ kind: "maintenance", amount: 1 }),
    ];
    // Maintenance defaults to a need.
    expect(financeRows("needs", rows)).toHaveLength(2);
    expect(financeRows("wants", rows)).toHaveLength(1);
  });

  it("leaves archived records out of every screen", () => {
    const rows = [base({ kind: "income", amount: 1, archivedAt: "2026-01-01T00:00:00.000Z" })];
    expect(financeRows("income", rows)).toHaveLength(0);
  });

  it("gives a new record the defaults of the screen it was added from", () => {
    expect(financeDefaults("wants")).toEqual({ need: "Want" });
    expect(financeDefaults("needs")).toEqual({ need: "Need" });
    expect(financeDefaults("income")).toEqual({});
  });

  it("every screen offers somewhere for an off-budget item to land", () => {
    for (const key of ["needs", "wants", "income", "investments"] as const) {
      expect(financeCategories(key).some((c) => /other/i.test(c))).toBe(true);
    }
  });
});

describe("categories that follow the item", () => {
  it("a budget line's options depend on need or want", () => {
    expect(catsOf("bill", { need: "Want" })).toContain("Clothing");
    expect(catsOf("bill", { need: "Need" })).toContain("Home mortgage");
    expect(catsOf("bill", { need: "Need" })).not.toContain("Clothing");
  });

  it("a saving's options depend on its bucket", () => {
    expect(catsOf("saving", { bucket: "Emergency fund" })).toEqual(["Emergency fund"]);
    expect(catsOf("saving", { bucket: "Investments" })).toHaveLength(3);
    expect(catsOf("saving")).toHaveLength(3);
  });
});

describe("capex sits outside the monthly budget", () => {
  it("counts what is committed and not yet paid", () => {
    expect(capexOutstanding([
      base({ kind: "projectexp", amount: 145000, status: "Quoted" }),
      base({ kind: "projectexp", amount: 60000, status: "Paid" }),
      base({ kind: "projectexp", amount: 10000, status: "Planned", archivedAt: "2026-01-01T00:00:00.000Z" }),
    ])).toBe(14_500_000);
  });

  it("is never part of a section's open total", () => {
    const rows = [...budget, base({ kind: "projectexp", amount: 145000, status: "Quoted" })];
    for (const key of ["needs", "wants"] as const) {
      expect(financeRows(key, rows).some((r) => r.kind === "projectexp")).toBe(false);
    }
  });
});

describe("horizons", () => {
  it("are one, two and three years", () => {
    expect([...HORIZONS]).toEqual(["1 year", "2 years", "3 years"]);
  });

  it("read anything further out as three years", () => {
    expect(normalizeHorizon("5 years")).toBe("3 years");
    expect(normalizeHorizon("Lifetime")).toBe("3 years");
    expect(normalizeHorizon(null)).toBe("1 year");
    expect(normalizeHorizon("2 years")).toBe("2 years");
  });
});
