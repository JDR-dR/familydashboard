import Link from "next/link";
import { loadScreen, pick } from "@/lib/page-data";
import { monthlyBudget } from "@/lib/domain/finance";
import { categoryOf, openInCategory, openInSlot, totalOf } from "@/lib/domain/plan";
import { HORIZONS, isDone, normalizeHorizon } from "@/lib/domain/kinds";
import { money } from "@/lib/domain/money";
import {
  addDays, daysUntil, formatDate, formatLongDate, nextMonthlyMeeting, nextWeeklyMeeting,
  today, weekEnd, weekStart,
} from "@/lib/domain/week";
import { toRows } from "@/lib/view";
import { ItemList } from "@/components/Row";

export const dynamic = "force-dynamic";

/**
 * The summary: what is on this week, what is set for the monthly meeting, what
 * the month looks like against the budget, and the amounts coming up.
 */
export default async function Overview() {
  const screen = await loadScreen();
  const now = today();

  const thisWeek = openInSlot(screen.likes, "This week", now);
  const nextWeek = openInSlot(screen.likes, "Next week", now);
  const monthly = openInSlot(screen.likes, "Monthly", now);
  const weekly = nextWeeklyMeeting(now);
  const monthlyDate = nextMonthlyMeeting(now);

  const budget = monthlyBudget(screen.household?.budget ?? null);
  const hasIncome = Boolean((screen.household?.budget?.income ?? "").trim());

  const goals = openInCategory(screen.likes, "goals").filter((item) => item.kind === "lifegoal");

  // Amounts coming up: anything with an amount, dated in the next 30 days, plus
  // anything overdue from the last two months. Prayer carries no amounts.
  const horizon = addDays(now, 30);
  const from = addDays(now, -60);
  const coming = screen.likes
    .filter(
      (item) =>
        !item.archivedAt &&
        !isDone(item) &&
        item.dueDate &&
        item.dueDate <= horizon &&
        item.dueDate >= from &&
        categoryOf(item) &&
        categoryOf(item) !== "prayer",
    )
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  const days = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);

  const Tile = ({
    href, title, value, line, sub, act,
  }: {
    href: string; title: string; value: string | number; line: string; sub?: string; act?: boolean;
  }) => (
    <Link href={href} className={`ov${act ? " act" : ""}`}>
      <div className="l">{title}</div>
      <div className="v">{value}</div>
      <div className="s">{line}</div>
      {sub ? <div className="s muted">{sub}</div> : null}
    </Link>
  );

  return (
    <>
      <div className="ph">
        <div>
          <h1>Overview</h1>
          <p>
            Friday {formatDate(weekStart(now))} to Thursday {formatDate(weekEnd(now))}
          </p>
        </div>
      </div>

      <div className="ovgrid">
        <Tile
          href="/weekly"
          title={`W · ${daysUntil(weekly, now) === 0 ? "today" : formatLongDate(weekly).split(" ")[0]}`}
          value={thisWeek.length}
          line={`on this week · ${money(totalOf(thisWeek))}`}
          sub={`${nextWeek.length} lined up for next week`}
          act={thisWeek.length > 0}
        />
        <Tile
          href="/monthly"
          title={`M · ${formatDate(monthlyDate)}`}
          value={monthly.length}
          line={`set for the month · ${money(totalOf(monthly))}`}
          sub={`The 26th, ${days(daysUntil(monthlyDate, now))}`}
        />
        <Tile
          href="/finance/income"
          title={hasIncome && budget.leftOver < 0 ? "Short each month" : "Left each month"}
          value={hasIncome ? money(budget.leftOver) : "—"}
          line={hasIncome ? `${money(budget.income)} in · ${money(budget.committed)} committed` : "Type in the income figure"}
          sub={budget.complete ? "From the budget figures" : "Some sections have no figure yet"}
        />
        <Tile
          href="/goals"
          title="Goals"
          value={goals.length}
          line="open, over 1 to 3 years"
          sub={HORIZONS.map((h) => `${h}: ${goals.filter((g) => normalizeHorizon(g.horizon) === h).length}`).join(" · ")}
        />
      </div>

      <div className="block">
        <div className="bh">
          <div>
            <h2 className="st">This week</h2>
            <div className="note">Everything set for this week, across every category.</div>
          </div>
          <span className="note">{money(totalOf(thisWeek))}</span>
        </div>
        <ItemList
          rows={toRows(pick(screen, thisWeek), { ...screen.extras, showCategory: true })}
          empty="Nothing set for this week yet."
        />
      </div>

      <div className="block">
        <div className="bh">
          <div>
            <h2 className="st">Amounts coming up</h2>
            <div className="note">Anything dated in the next 30 days, and anything overdue.</div>
          </div>
          <span className="note">{money(totalOf(coming))}</span>
        </div>
        <ItemList
          rows={toRows(pick(screen, coming), { ...screen.extras, showCategory: true })}
          empty="No amounts dated in the next 30 days."
        />
      </div>
    </>
  );
}
