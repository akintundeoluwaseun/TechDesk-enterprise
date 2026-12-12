import React, { useMemo, useState } from "react";
import { Search, History } from "lucide-react";
import { Screen, ScreenTitle, FilterRow, Empty, useMobileTokens } from "./kit";

/**
 * What has happened, on a phone.
 *
 * The desktop page opens with seven counter tiles -- Sale, Repair,
 * Inventory, Customer, Transfer, Auth, Settings -- which at phone width
 * became four rows of boxes before a single line of the log, the thing
 * the page is for. Then every entry was a card five rows tall, each
 * repeating its own category twice (an icon and a pill) and its own time
 * twice ("13 Nov 2026, 14:20 · 2 hours ago").
 *
 * Here the counters are the filter -- one scrolling row of chips, each
 * with its number on it, so counting and filtering are the same control
 * instead of two -- and the log is grouped under the day it happened,
 * which is how someone looking for "what did we do yesterday" reads it.
 * Each entry says what happened and who did it, once.
 */

function dayKey(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toDateString();
}

function dayLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Some time ago";
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}

function clockTime(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export default function MobileActivity({ activity = [], categories = [], titleFor }) {
  const m = useMobileTokens();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const counts = useMemo(() => {
    const map = {};
    for (const a of activity) map[a.type] = (map[a.type] || 0) + 1;
    return map;
  }, [activity]);

  // Only the kinds this shop has actually done: a chip reading "Transfer 0"
  // is a filter that can only ever empty the screen.
  const chips = useMemo(
    () => [
      { value: "all", label: "Everything", count: activity.length },
      ...categories
        .filter((c) => counts[c.key])
        .map((c) => ({ value: c.key, label: c.label, count: counts[c.key] })),
    ],
    [categories, counts, activity.length],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activity.filter((a) => {
      if (category !== "all" && a.type !== category) return false;
      if (!q) return true;
      return (
        (titleFor?.(a) || "").toLowerCase().includes(q) ||
        (a.message || "").toLowerCase().includes(q) ||
        (a.actor || "").toLowerCase().includes(q)
      );
    });
  }, [activity, category, query, titleFor]);

  const days = useMemo(() => {
    const out = [];
    for (const a of shown) {
      const key = dayKey(a.createdAt);
      const last = out[out.length - 1];
      if (last && last.key === key) last.items.push(a);
      else out.push({ key, label: dayLabel(a.createdAt), items: [a] });
    }
    return out;
  }, [shown]);

  return (
    <Screen>
      <ScreenTitle
        title="What has happened"
        sub={
          activity.length === 0
            ? "Every change, and who made it"
            : `${shown.length} ${shown.length === 1 ? "thing" : "things"}${
                category === "all" ? "" : " of this kind"
              }`
        }
      />

      {activity.length > 0 && (
        <>
          <div className="px-4 pb-3">
            <div className={`flex items-center gap-2.5 px-4 rounded-[16px] ${m.surface}`} style={{ minHeight: 48 }}>
              <Search className={`w-5 h-5 shrink-0 ${m.muted}`} strokeWidth={1.9} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search what happened, or who"
                aria-label="Search what has happened"
                className={`bg-transparent outline-none text-[15px] flex-1 min-w-0 self-stretch ${m.title}`}
              />
            </div>
          </div>

          <FilterRow items={chips} value={category} onChange={setCategory} className="pb-1" />
        </>
      )}

      <div className="px-5 pt-3">
        {shown.length === 0 ? (
          <Empty
            icon={History}
            title={activity.length === 0 ? "Nothing yet" : "Nothing matches that"}
            hint={
              activity.length === 0
                ? "Every sale, repair and change to your stock is written down here, with who did it."
                : "Try another word, or tap Everything."
            }
          />
        ) : (
          days.map((day) => (
            <section key={day.key} className="mb-5">
              <h2 className={`text-[11px] font-bold uppercase tracking-[0.12em] mb-2 ${m.muted}`}>
                {day.label}
              </h2>
              <div className={`rounded-[22px] px-4 ${m.surface}`}>
                {day.items.map((a, i) => {
                  const cat =
                    categories.find((c) => c.key === a.type) || categories[categories.length - 1] || {};
                  const Icon = cat.icon;
                  return (
                    <div
                      key={a.id || `${day.key}-${i}`}
                      className={`flex items-start gap-3 py-3 ${
                        i === day.items.length - 1 ? "" : `border-b ${m.hairline}`
                      }`}
                    >
                      <span
                        className={`grid place-items-center w-9 h-9 shrink-0 rounded-full mt-0.5 ${cat.bg || ""}`}
                      >
                        {Icon && <Icon className={`w-[18px] h-[18px] ${cat.color || m.muted}`} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[15px] font-semibold leading-snug ${m.title}`}>
                          {titleFor?.(a) || cat.label || "Activity"}
                        </span>
                        {a.message && (
                          <span className={`block text-[13px] leading-snug mt-0.5 ${m.body}`}>{a.message}</span>
                        )}
                        <span className={`block text-[12px] mt-1 ${m.muted}`}>
                          {a.actor || "Admin"} &middot; {clockTime(a.createdAt)}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </Screen>
  );
}
