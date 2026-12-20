import { loadScreen, pick } from "@/lib/page-data";
import { isDone } from "@/lib/domain/kinds";
import { categoryOf } from "@/lib/domain/plan";
import { toRows } from "@/lib/view";
import { AddLink, ItemList } from "@/components/Row";

export const dynamic = "force-dynamic";

/**
 * People and situations you are praying for, and what came of them. Sowing and
 * unbelief no longer have screens of their own; their records are listed here.
 */
export default async function PrayerPage() {
  const screen = await loadScreen();
  const mine = screen.likes.filter((item) => !item.archivedAt && categoryOf(item) === "prayer");
  const open = mine.filter((item) => !isDone(item));
  const answered = mine.filter((item) => isDone(item));

  return (
    <div className="life">
      <div className="ph">
        <div>
          <h1>Prayer</h1>
          <p>People and situations we are praying for, reviewed at the monthly meeting.</p>
        </div>
        <AddLink kind="prayer" label="+ Prayer" className="btn acc" />
      </div>

      <ItemList rows={toRows(pick(screen, open), screen.extras)} empty="No open prayer items." addKind="prayer" />

      {answered.length ? (
        <details className="more">
          <summary>Answered ({answered.length})</summary>
          <ItemList rows={toRows(pick(screen, answered), screen.extras)} />
        </details>
      ) : null}
    </div>
  );
}
