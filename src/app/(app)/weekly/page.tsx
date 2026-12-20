import { loadScreen, pick } from "@/lib/page-data";
import { getMeeting } from "@/lib/db/queries";
import { FINANCE_FIRST, groupByCategory, openInSlot, totalOf } from "@/lib/domain/plan";
import { money } from "@/lib/domain/money";
import {
  daysUntil, formatLongDate, formatWeekRange, nextWeeklyMeeting, today, weekStart,
} from "@/lib/domain/week";
import { toRows } from "@/lib/view";
import { AddLink, ItemList } from "@/components/Row";
import { MeetingNotes } from "@/components/Meeting";

export const dynamic = "force-dynamic";

const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);

/**
 * W — the weekly meeting. Week-to-week task management: everything set for This
 * week, finance first and then life. Next week's items wait underneath and roll in
 * on their own when their week arrives.
 */
export default async function WeeklyMeeting() {
  const screen = await loadScreen();
  const now = today();
  const start = weekStart(now);
  const meeting = await getMeeting(screen.householdId, "week", start);

  const thisWeek = openInSlot(screen.likes, "This week", now);
  const nextWeek = openInSlot(screen.likes, "Next week", now);
  const groups = groupByCategory(thisWeek, FINANCE_FIRST);
  const doneThisWeek = screen.items.filter(
    (item) => item.doneAt && item.doneAt >= start && item.kind !== "decision",
  );
  const date = nextWeeklyMeeting(now);
  const total = totalOf(thisWeek);

  return (
    <>
      <div className="ph">
        <div>
          <h1>Weekly meeting</h1>
          <p>Week to week: {formatWeekRange(now)}</p>
        </div>
        <AddLink kind="task" label="+ Task for this week" className="btn acc" extra={{ slot: "This week" }} />
      </div>

      <div className="meetbar">
        <div className="badge">W</div>
        <div className="when">
          <b>{daysUntil(date, now) === 0 ? "Today" : formatLongDate(date)}</b>
          <span>
            Next weekly meeting{daysUntil(date, now) ? `, ${inDays(daysUntil(date, now))}` : ""}.
            Next-week items roll in automatically.
          </span>
        </div>
        <div className="fig">
          <b>{money(total)}</b>
          <span>
            {thisWeek.length} item{thisWeek.length === 1 ? "" : "s"} this week
          </span>
        </div>
      </div>

      {groups.length ? (
        groups.map(({ category, items }) => (
          <div className="block" key={category.key}>
            <div className="bh">
              <h2 className="st">{category.title}</h2>
              <span className="note">
                {items.length} item{items.length === 1 ? "" : "s"}
                {totalOf(items) ? ` · ${money(totalOf(items))}` : ""}
              </span>
            </div>
            <ItemList rows={toRows(pick(screen, items), screen.extras)} />
          </div>
        ))
      ) : (
        <ItemList
          rows={[]}
          empty="Nothing set for this week. Use This wk on any item to bring it here."
        />
      )}

      {nextWeek.length ? (
        <details className="more block">
          <summary>
            Lined up for next week ({nextWeek.length}) · {money(totalOf(nextWeek))}
          </summary>
          <ItemList
            rows={toRows(
              pick(
                screen,
                [...groupByCategory(nextWeek, FINANCE_FIRST)].flatMap((g) => g.items),
              ),
              { ...screen.extras, showCategory: true },
            )}
          />
        </details>
      ) : null}

      {doneThisWeek.length ? (
        <details className="more block">
          <summary>Done this week ({doneThisWeek.length})</summary>
          <ItemList rows={toRows(doneThisWeek, { ...screen.extras, showCategory: true })} />
        </details>
      ) : null}

      <MeetingNotes
        periodType="week"
        periodStart={start}
        notes={meeting?.notes ?? ""}
        label="Weekly meeting notes"
      />
    </>
  );
}
