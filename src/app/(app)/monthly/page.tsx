import { loadScreen, pick } from "@/lib/page-data";
import { getMeeting } from "@/lib/db/queries";
import { monthlyBudget } from "@/lib/domain/finance";
import {
  CATEGORIES, categoryOf, groupByCategory, openInCategory, openInSlot, totalOf, type CategoryKey,
} from "@/lib/domain/plan";
import { HORIZONS, normalizeHorizon } from "@/lib/domain/kinds";
import { money } from "@/lib/domain/money";
import {
  addDays, daysUntil, formatLongDate, formatMonth, monthBeingSet, monthKey, monthStart,
  nextMonthlyMeeting, today,
} from "@/lib/domain/week";
import type { ItemLike } from "@/lib/domain/rules";
import { toRows } from "@/lib/view";
import { AddLink, ItemList } from "@/components/Row";
import { MeetingNotes } from "@/components/Meeting";
import type { ScreenData } from "@/lib/page-data";

export const dynamic = "force-dynamic";

const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
const ADD_KIND: Partial<Record<CategoryKey, string>> = {
  goals: "lifegoal", experiences: "experience", prayer: "prayer",
};

function Step({
  n, title, hint, right, children,
}: {
  n: number; title: string; hint: string; right?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section className="mstep">
      <div className="bh">
        <div className="head">
          <span className="n">{n}</span>
          <div>
            <h2 className="st">{title}</h2>
            <div className="note">{hint}</div>
          </div>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

/** Items split by category, life first, each with its own small heading. */
function Grouped({ screen, items, empty }: { screen: ScreenData; items: ItemLike[]; empty: string }) {
  const groups = groupByCategory(items, CATEGORIES);
  if (!groups.length) return <ItemList rows={[]} empty={empty} />;
  return (
    <>
      {groups.map(({ category, items: its }) => (
        <div className="block" key={category.key}>
          <div className="bh">
            <h2 className="st">{category.title}</h2>
            <span className="note">
              {its.length} item{its.length === 1 ? "" : "s"}
              {totalOf(its) ? ` · ${money(totalOf(its))}` : ""}
            </span>
          </div>
          <ItemList rows={toRows(pick(screen, its), screen.extras)} />
        </div>
      ))}
    </>
  );
}

/**
 * M — the monthly meeting, on the 26th. Life first: a review of goals,
 * experiences and prayer. Then the weekly, as it stands. Then finance, and the
 * month ahead is set: everything marked Monthly, read against the budget.
 */
export default async function MonthlyMeeting() {
  const screen = await loadScreen();
  const now = today();
  const meetingDate = nextMonthlyMeeting(now);
  const periodStart = monthStart(meetingDate);
  const nextMonth = monthBeingSet(now);
  const nextMonthName = formatMonth(monthKey(nextMonth)).split(" ")[0];
  const meeting = await getMeeting(screen.householdId, "month", periodStart);

  const { likes } = screen;
  const since = addDays(meetingDate, -31);
  const doneSince = (key: CategoryKey) =>
    screen.items.filter(
      (item) => item.doneAt && item.doneAt >= since && categoryOf(likes.find((l) => l.id === item.id)!) === key,
    );

  const thisWeek = openInSlot(likes, "This week", now);
  const nextWeek = openInSlot(likes, "Next week", now);
  const monthly = openInSlot(likes, "Monthly", now);
  const budget = monthlyBudget(screen.household?.budget ?? null);
  const hasIncome = Boolean((screen.household?.budget?.income ?? "").trim());

  const review = (key: CategoryKey, n: number, hint: string, doneLabel: string) => {
    const open = openInCategory(likes, key);
    const done = doneSince(key);
    const title = CATEGORIES.find((c) => c.key === key)!.title;
    const goals = key === "goals" ? open.filter((item) => item.kind === "lifegoal") : [];
    const rest = key === "goals" ? open.filter((item) => item.kind !== "lifegoal") : open;
    return (
      <Step
        n={n}
        title={`${title} review`}
        hint={hint}
        right={
          ADD_KIND[key] ? (
            <AddLink kind={ADD_KIND[key]!} label={`+ ${title.replace(/s$/, "")}`} extra={{ slot: "Monthly" }} />
          ) : null
        }
      >
        {HORIZONS.map((horizon) => {
          const slice = goals.filter((goal) => normalizeHorizon(goal.horizon) === horizon);
          if (!slice.length) return null;
          return (
            <div key={horizon}>
              <div className="subh">{horizon}</div>
              <ItemList rows={toRows(pick(screen, slice), screen.extras)} />
            </div>
          );
        })}
        {rest.length || !goals.length ? (
          <>
            {goals.length ? <div className="subh">Actions on goals</div> : null}
            <ItemList rows={toRows(pick(screen, rest), screen.extras)} empty="Nothing open." />
          </>
        ) : null}
        {done.length ? (
          <details className="more">
            <summary>
              {doneLabel} this past month ({done.length})
            </summary>
            <ItemList rows={toRows(done, screen.extras)} />
          </details>
        ) : null}
      </Step>
    );
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>Monthly meeting</h1>
          <p>On the 26th of every month: life first, then the weekly and the finances for {nextMonthName}</p>
        </div>
        <AddLink kind="task" label={`+ Task for ${nextMonthName}`} className="btn acc" extra={{ slot: "Monthly" }} />
      </div>

      <div className="meetbar">
        <div className="badge">M</div>
        <div className="when">
          <b>{formatLongDate(meetingDate)}</b>
          <span>Next monthly meeting, {inDays(daysUntil(meetingDate, now))}</span>
        </div>
        <div className="fig">
          <b>{monthly.length}</b>
          <span>
            item{monthly.length === 1 ? "" : "s"} set for {nextMonthName}
          </span>
        </div>
      </div>

      {review("goals", 1, "Where each 1, 2 and 3 year goal stands. Anything that needs action, set it for this week or next week.", "Achieved")}
      {review("experiences", 2, "What is coming up, what to book, and what we want to do next.", "Done")}
      {review("prayer", 3, "What we are still praying for, and what has been answered.", "Answered")}

      <Step
        n={4}
        title="The weekly"
        hint="This week and next week, life first and then finance."
        right={<span className="note">{money(totalOf(thisWeek))}</span>}
      >
        <Grouped screen={screen} items={thisWeek} empty="Nothing set for this week." />
        {nextWeek.length ? (
          <details className="more">
            <summary>
              Next week ({nextWeek.length}) · {money(totalOf(nextWeek))}
            </summary>
            <ItemList
              rows={toRows(
                pick(screen, groupByCategory(nextWeek, CATEGORIES).flatMap((g) => g.items)),
                { ...screen.extras, showCategory: true },
              )}
            />
          </details>
        ) : null}
      </Step>

      <Step
        n={5}
        title={`Finance: setting ${nextMonthName}`}
        hint="The month ahead against the budget, and everything set for Monthly, life first and then finance."
        right={<span className="note">{money(totalOf(monthly))}</span>}
      >
        <div className="trio">
          <div>
            <div className="l">Income</div>
            <div className="v">{hasIncome ? money(budget.income) : "—"}</div>
            <div className="x">a month, from the budget</div>
          </div>
          <div>
            <div className="l">Committed</div>
            <div className="v">{budget.committed ? money(budget.committed) : "—"}</div>
            <div className="x">
              {money(budget.investments)} investments · {money(budget.needs)} needs ·{" "}
              {money(budget.wants)} wants · {money(budget.kids)} kids
            </div>
          </div>
          <div>
            <div className="l">{hasIncome && budget.leftOver < 0 ? "Short" : "Left over"}</div>
            <div className={`v${hasIncome && budget.leftOver < 0 ? " neg" : ""}`}>
              {hasIncome ? money(budget.leftOver) : "—"}
            </div>
            <div className="x">
              {budget.complete ? "Income less what is committed" : "Some sections have no budget figure yet"}
            </div>
          </div>
        </div>
        <Grouped
          screen={screen}
          items={monthly}
          empty={`Nothing set for ${nextMonthName} yet. Use Monthly on any item to bring it here.`}
        />
      </Step>

      <MeetingNotes
        periodType="month"
        periodStart={periodStart}
        notes={meeting?.notes ?? ""}
        label={`Monthly meeting notes for ${formatMonth(monthKey(meetingDate))}`}
      />
    </>
  );
}
