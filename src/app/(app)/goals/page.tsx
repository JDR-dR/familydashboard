import { loadScreen, pick } from "@/lib/page-data";
import { HORIZONS, isDone } from "@/lib/domain/kinds";
import { toRows } from "@/lib/view";
import { AddLink, ItemList } from "@/components/Row";

export const dynamic = "force-dynamic";

/**
 * Where you are heading over one, two and three years, one list per horizon.
 * A goal's agreed steps and any capex live in its drawer.
 */
export default async function GoalsPage() {
  const screen = await loadScreen();
  const mine = screen.likes.filter((item) => !item.archivedAt && item.kind === "lifegoal");
  const open = mine.filter((item) => !isDone(item));
  const done = mine.filter((item) => isDone(item));

  return (
    <div className="life">
      <div className="ph">
        <div>
          <h1>Goals</h1>
          <p>
            Where you are heading over one, two and three years — and the steps you
            agreed to get there. Reviewed at the monthly meeting.
          </p>
        </div>
        <AddLink kind="lifegoal" label="+ Goal" className="btn acc" />
      </div>

      {HORIZONS.map((horizon) => {
        const slice = open.filter((item) => (item.horizon ?? HORIZONS[0]) === horizon);
        return (
          <div key={horizon}>
            <div className="subh">{horizon}</div>
            <ItemList
              rows={toRows(pick(screen, slice), screen.extras)}
              empty="No goals here yet."
              addKind="lifegoal"
            />
          </div>
        );
      })}

      {done.length ? (
        <details className="more">
          <summary>Achieved ({done.length})</summary>
          <ItemList rows={toRows(pick(screen, done), screen.extras)} />
        </details>
      ) : null}
    </div>
  );
}
