"use client";

import { useOptimistic, useTransition } from "react";
import { setSlot, toggleDone } from "@/lib/actions/items";
import { SLOTS } from "@/lib/domain/kinds";
import { useDrawer } from "@/components/DrawerContext";
import type { RowData } from "@/lib/view";
import { formatDate } from "@/lib/domain/week";

export function Row({ row }: { row: RowData }) {
  const { openItem } = useDrawer();
  const [, startTransition] = useTransition();

  // The tick moves immediately and stays moved while the server catches up.
  // React reverts it on its own if the write fails.
  const [done, setDone] = useOptimistic(row.done);
  const [slot, setSlotOptimistic] = useOptimistic(row.slot);

  function open() {
    openItem(row.id);
  }

  function check(nextDone: boolean) {
    startTransition(async () => {
      setDone(nextDone);
      await toggleDone(row.id, nextDone);
    });
  }

  function move(next: string) {
    if (next === slot) return;
    startTransition(async () => {
      setSlotOptimistic(next);
      await setSlot(row.id, next);
    });
  }

  return (
    <div
      className={`row${done ? " isdone" : ""}`}
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
    >
      <div className="r-check">
        {row.checkable ? (
          <input
            type="checkbox"
            checked={done}
            aria-label={`Mark ${row.title} done`}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => check(event.currentTarget.checked)}
          />
        ) : null}
      </div>
      <div className="r-main">
        <div className="r-title">{row.title}</div>
        {row.carried || row.sub || row.markers || row.category ? (
          <div className="r-sub">
            {row.category ? <span className="cat">{row.category}</span> : null}
            {row.category && (row.carried || row.sub) ? " · " : ""}
            {row.carried ? <span className="carry">{row.carried}</span> : null}
            {row.carried && row.sub ? " · " : ""}
            {row.sub}
            {row.markers ? (
              <span className="muted">
                {row.sub || row.carried ? " · " : ""}
                {row.markers}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="r-meta">
        <div className="r-who">{row.who}</div>
        <div className={`r-date${row.late ? " late" : ""}`}>{formatDate(row.date)}</div>
      </div>
      <div className="r-amt">{row.amount}</div>
      <div className="r-status">
        {row.status ? <span className={`pill ${row.tone}`}>{row.status}</span> : null}
      </div>
      {row.slotted ? (
        <div
          className="r-slot seg"
          role="group"
          aria-label={`When to deal with ${row.title}`}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          {SLOTS.map((option) => (
            <button
              key={option}
              type="button"
              className={`${slot === option ? "on" : ""}${option === "This week" ? " tw" : ""}`}
              aria-pressed={slot === option}
              onClick={() => move(option)}
            >
              {option === "This week" ? "This wk" : option === "Next week" ? "Next wk" : "Monthly"}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ListHead() {
  return (
    <div className="lh">
      <span />
      <span>What</span>
      <span>Who</span>
      <span>When</span>
      <span>How much</span>
      <span style={{ textAlign: "right" }}>Status</span>
      <span style={{ textAlign: "right" }}>When we deal with it</span>
    </div>
  );
}

export function ItemList({
  rows,
  empty = "Nothing here yet.",
  addKind,
  head = true,
  children,
}: {
  rows: RowData[];
  empty?: string;
  addKind?: string;
  head?: boolean;
  children?: React.ReactNode;
}) {
  if (!rows.length) {
    return (
      <div className="list">
        <div className="empty">
          {empty} {addKind ? <AddLink kind={addKind} label="Add one" /> : null}
        </div>
        {children}
      </div>
    );
  }
  return (
    <div className="list">
      {head ? <ListHead /> : null}
      {rows.map((row) => (
        <Row key={row.id} row={row} />
      ))}
      {children}
    </div>
  );
}

export function AddLink({
  kind,
  label,
  className = "link",
  extra,
}: {
  kind: string;
  label: string;
  className?: string;
  extra?: Record<string, string>;
}) {
  const { createItem } = useDrawer();

  return (
    <button
      type="button"
      className={className}
      onClick={() => createItem(kind, extra ?? {})}
    >
      {label}
    </button>
  );
}
