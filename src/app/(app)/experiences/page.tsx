import { loadScreen, pick } from "@/lib/page-data";
import { isDone } from "@/lib/domain/kinds";
import { EXPERIENCE_WINDOWS, experienceWindow } from "@/lib/domain/week";
import type { ItemLike } from "@/lib/domain/rules";
import { toRows } from "@/lib/view";
import { AddLink, ItemList } from "@/components/Row";

export const dynamic = "force-dynamic";

const byDate = (a: ItemLike, b: ItemLike) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");

/**
 * Holidays, weekends away and the things you are looking forward to, listed by
 * when they happen: this month, next month, this year and next year.
 */
export default async function ExperiencesPage() {
  const screen = await loadScreen();
  const mine = screen.likes.filter((item) => !item.archivedAt && item.kind === "experience");
  const open = mine.filter((item) => !isDone(item)).sort(byDate);
  const done = mine
    .filter((item) => isDone(item))
    .sort((a, b) => (b.dueDate ?? "").localeCompare(a.dueDate ?? ""));
  const later = open.filter((item) => experienceWindow(item.dueDate) === null);

  return (
    <div className="life">
      <div className="ph">
        <div>
          <h1>Experiences</h1>
          <p>Holidays, weekends away and the things you are looking forward to.</p>
        </div>
        <AddLink kind="experience" label="+ Experience" className="btn acc" />
      </div>

      {EXPERIENCE_WINDOWS.map((window) => {
        const slice = open.filter((item) => experienceWindow(item.dueDate) === window);
        return (
          <div key={window}>
            <div className="subh">{window}</div>
            <ItemList rows={toRows(pick(screen, slice), screen.extras)} empty="Nothing planned." />
          </div>
        );
      })}

      {later.length ? (
        <div>
          <div className="subh">Later or no date yet</div>
          <ItemList rows={toRows(pick(screen, later), screen.extras)} />
        </div>
      ) : null}

      {done.length ? (
        <details className="more">
          <summary>Done ({done.length})</summary>
          <ItemList rows={toRows(pick(screen, done), screen.extras)} />
        </details>
      ) : null}
    </div>
  );
}
