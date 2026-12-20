"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { useDrawer } from "@/components/DrawerContext";

export interface NavLink {
  href: string;
  label: string;
  badge?: number;
  /** A one-letter mark: W for the weekly meeting, M for the monthly. */
  key?: string;
}

export interface NavGroup {
  title: string;
  links: NavLink[];
}

/**
 * Nothing else. The two meetings, then life, then money. Every item in Life and
 * Finance carries This week, Next week or Monthly, and the meetings are views
 * over those slots.
 */
export const NAV: NavGroup[] = [
  { title: "", links: [{ href: "/", label: "Overview" }] },
  {
    title: "Meetings",
    links: [
      { href: "/weekly", label: "Weekly meeting", key: "W" },
      { href: "/monthly", label: "Monthly meeting", key: "M" },
    ],
  },
  {
    title: "Life",
    links: [
      { href: "/goals", label: "Goals" },
      { href: "/experiences", label: "Experiences" },
      { href: "/prayer", label: "Prayer" },
    ],
  },
  {
    title: "Finance",
    links: [
      { href: "/finance/income", label: "Income" },
      { href: "/finance/investments", label: "Investments" },
      { href: "/finance/needs", label: "Needs" },
      { href: "/finance/wants", label: "Wants" },
    ],
  },
];

export function Nav({
  thisWeek,
  userName,
}: {
  thisWeek: number;
  userName: string;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const tabs = useRef<HTMLDivElement>(null);

  // On a phone the screens sit in a sideways strip; keep the current one in view.
  useEffect(() => {
    const strip = tabs.current;
    const on = strip?.querySelector<HTMLElement>("a.on");
    if (!strip || !on) return;
    strip.scrollTo({ left: on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2, behavior: "auto" });
  }, [pathname]);
  const badge = (href: string) => (href === "/weekly" ? thisWeek : 0);

  // Some links differ only by a query string — Needs and Wants are the same page
  // seen two ways — so the current link is matched on path and view together.
  const view = search.get("view") ?? "";
  const current = (href: string) => {
    const [path, query] = href.split("?");
    if (path !== pathname) return false;
    return (new URLSearchParams(query ?? "").get("view") ?? "") === view;
  };

  return (
    <>
      <nav className="nav">
        <div className="brand">
          Family Dashboard
          <small>Weekly and monthly, together</small>
        </div>
        <AddButton />
        {NAV.map((group) => (
          <div key={group.title}>
            {group.title ? <div className="ngroup">{group.title}</div> : null}
            {group.links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={current(link.href) ? "on" : ""}
              >
                <span>
                  {link.key ? <span className="key">{link.key}</span> : null}
                  {link.label}
                </span>
                {badge(link.href) ? <span className="ct">{badge(link.href)}</span> : null}
              </Link>
            ))}
          </div>
        ))}
        <div className="navfoot">
          <div style={{ marginBottom: 8 }}>Signed in as {userName}</div>
          <Link href="/settings">Settings</Link>
          <form action="/api/signout" method="post">
            <button type="submit">Sign out</button>
          </form>
        </div>
      </nav>

      <div className="mbar">
        <div className="top">
          <div className="brand">Family Dashboard</div>
          <AddButton />
        </div>
        <div className="mtabs" ref={tabs}>
          {NAV.map((group) => (
            <Fragment key={group.title}>
              <span className="g">{group.title}</span>
              {group.links.map((link) => (
                <Link key={link.href} href={link.href} className={current(link.href) ? "on" : ""}>
                  {link.key ? `${link.key} · ` : ""}
                  {link.label}
                </Link>
              ))}
            </Fragment>
          ))}
          {/* The sidebar's footer has no place on a phone; settings and sign-out live here. */}
          <span className="g">You</span>
          <Link href="/settings" className={current("/settings") ? "on" : ""}>
            Settings
          </Link>
        </div>
      </div>
    </>
  );
}

function AddButton() {
  const { createItem } = useDrawer();
  const [open, setOpen] = useState(false);

  /** One choice per category. Each lands on its screen with the right defaults. */
  const groups: Array<[string, Array<[string, string, string, Record<string, string>]>]> = [
    ["Life", [
      ["lifegoal", "Goal", "Where we are heading in 1 to 3 years", {}],
      ["experience", "Experience", "Who, what, when and how much", {}],
      ["prayer", "Prayer", "A person or situation", {}],
    ]],
    ["Finance", [
      ["income", "Income", "Money coming in", {}],
      ["saving", "Investment", "Money put to work", {}],
      ["bill", "Need", "An essential the household covers", { need: "Need" }],
      ["bill", "Want", "Something we choose on top", { need: "Want" }],
    ]],
  ];

  return (
    <>
      <button className="addbtn" onClick={() => setOpen(true)}>
        + Add
      </button>
      {open ? (
        <>
          <button className="scrim" aria-label="Close" onClick={() => setOpen(false)} />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="What are you adding?">
            <div className="dh">
              <h2>What are you adding?</h2>
              <button className="x" onClick={() => setOpen(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="db">
              {groups.map(([title, kinds]) => (
                <div key={title}>
                  <div className="kgroup">{title}</div>
                  <div className="kinds">
                    {kinds.map(([kind, label, hint, presets]) => (
                      <button
                        key={label}
                        onClick={() => {
                          setOpen(false);
                          createItem(kind, presets);
                        }}
                      >
                        <b>{label}</b>
                        <span>{hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </>
      ) : null}
    </>
  );
}
