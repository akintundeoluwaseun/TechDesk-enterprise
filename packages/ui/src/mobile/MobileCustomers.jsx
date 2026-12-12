import React, { useMemo, useState } from "react";
import { Search, Plus, Users, Pencil, Trash2, Phone, MessageCircle } from "lucide-react";
import { Screen, ScreenTitle, Chip, FilterRow, BottomAction, FadeOut, Empty, Sheet, SheetAction, useMobileTokens } from "./kit";
import { TAP } from "../lib/icons";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";
import { customerKey } from "@techdesk/core";

const initials = (name) =>
  (name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

const ago = (iso) => {
  if (!iso) return null;
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  return months <= 1 ? "a month ago" : `${months} months ago`;
};

/**
 * The customer list, as a phone shows it.
 *
 * The desktop row is a name, a phone number, an email, a visit count, a
 * spend, an amount owed and two icon buttons, laid out across the width.
 * At 412px the email wraps under the phone number, the figures run to a
 * third line and the pencil and the bin end up 16px apart at the right
 * edge -- two destructive-adjacent controls under one thumb.
 *
 * So the phone shows the three things a shop looks a customer up for:
 * who they are, when they last came, and whether they owe. Owing first,
 * because that is the list a shop actually works through. Calling,
 * messaging, editing and deleting are in the sheet, one per row.
 */
export default function MobileCustomers({ customers, totals, onNew, onEdit, onDelete, canSeeMoney = true }) {
  const m = useMobileTokens();
  const { settings } = useSettings();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);

  const rows = useMemo(
    () =>
      customers.map((c) => {
        const row = totals.get(customerKey(c)) || { sales: 0, repairs: 0, spent: 0, owed: 0, lastAt: null };
        return { ...c, visits: row.sales + row.repairs, spent: row.spent, owed: row.owed, lastAt: row.lastAt };
      }),
    [customers, totals]
  );

  const owingCount = rows.filter((c) => c.owed > 0).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((c) => (filter === "owing" ? c.owed > 0 : true))
      .filter(
        (c) =>
          !q ||
          c.name?.toLowerCase().includes(q) ||
          (c.phone || "").includes(q) ||
          c.email?.toLowerCase().includes(q) ||
          c.address?.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if ((b.owed > 0) !== (a.owed > 0)) return b.owed - a.owed;
        return new Date(b.lastAt || 0) - new Date(a.lastAt || 0);
      });
  }, [rows, query, filter]);

  const current = shown.find((c) => c.id === open) || null;

  return (
    <Screen>
      <FadeOut />
      <ScreenTitle
        title="Customers"
        sub={
          canSeeMoney && owingCount > 0
            ? `${customers.length} customer${customers.length === 1 ? "" : "s"} · ${owingCount} ${owingCount === 1 ? "owes" : "owe"} you`
            : `${customers.length} customer${customers.length === 1 ? "" : "s"}`
        }
      />

      <div className="px-5 pb-3">
        <div className={`flex items-center gap-2.5 rounded-2xl px-4 ${m.sunk}`} style={{ minHeight: TAP + 4 }}>
          <Search className={`w-[18px] h-[18px] shrink-0 ${m.muted}`} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="A name or a phone number"
            aria-label="Search customers"
            className={`bg-transparent outline-none text-[15px] flex-1 min-w-0 self-stretch ${m.title}`}
          />
        </div>
      </div>

      {canSeeMoney && owingCount > 0 && (
        <FilterRow
          items={[
            { value: "all", label: "Everyone", count: rows.length },
            { value: "owing", label: "Owing", count: owingCount },
          ]}
          value={filter}
          onChange={setFilter}
          className="pb-1"
        />
      )}

      <div className="px-5 pt-1">
        {shown.length === 0 ? (
          <Empty
            icon={Users}
            title={query ? "Nobody matches that" : customers.length === 0 ? "No customers yet" : "Nobody here"}
            hint={
              query
                ? "Try part of a name, or the phone number."
                : customers.length === 0
                  ? "Every sale and repair with a name on it puts the customer here, so you can find them again and chase what they owe."
                  : "Nobody in this list at the moment."
            }
            action={!query && customers.length === 0 ? { label: "Add someone", onClick: onNew } : undefined}
          />
        ) : (
          shown.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpen(c.id)}
              style={{ minHeight: 68 }}
              className={`w-full flex items-center gap-3.5 py-3 text-left ${i === shown.length - 1 ? "" : `border-b ${m.hairline}`}`}
            >
              <span className={`grid place-items-center w-11 h-11 shrink-0 rounded-full text-[13px] font-bold ${m.sunk} ${m.body}`}>
                {initials(c.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[15px] font-semibold truncate ${m.title}`}>{c.name}</span>
                <span className={`block text-[13px] truncate ${m.muted}`}>
                  {c.visits > 0
                    ? `${c.visits} visit${c.visits === 1 ? "" : "s"}${c.lastAt ? ` · last ${ago(c.lastAt)}` : ""}`
                    : c.phone || "no number yet"}
                </span>
              </span>
              {canSeeMoney && c.owed > 0 ? (
                <Chip tone="warn">{money(c.owed, settings)} owed</Chip>
              ) : canSeeMoney && c.spent > 0 ? (
                <span className={`text-[13px] tabular-nums shrink-0 ${m.muted}`}>{money(c.spent, settings)}</span>
              ) : null}
            </button>
          ))
        )}
      </div>

      {/* One call to action, not two: the first-run empty state
          already carries the button. */}
      {customers.length > 0 && (
        <BottomAction onClick={onNew} icon={Plus}>
          Add a customer
        </BottomAction>
      )}

      {current && (
        <Sheet
          title={current.name}
          sub={[current.phone, current.email].filter(Boolean).join(" · ") || "No number on file"}
          onClose={() => setOpen(null)}
        >
          {canSeeMoney && (
            <div className={`rounded-2xl px-4 py-3 mb-3 flex items-center justify-between ${m.sunk}`}>
              <span>
                <span className={`block text-[11px] uppercase tracking-wider ${m.muted}`}>Spent with you</span>
                <span className={`block text-[17px] font-bold tabular-nums ${m.title}`}>{money(current.spent, settings)}</span>
              </span>
              {current.owed > 0 && (
                <span className="text-right">
                  <span className={`block text-[11px] uppercase tracking-wider ${m.muted}`}>Still owes</span>
                  <span className="block text-[17px] font-bold tabular-nums text-amber-500">{money(current.owed, settings)}</span>
                </span>
              )}
            </div>
          )}
          {current.address && <p className={`text-sm px-1 pb-2 ${m.muted}`}>{current.address}</p>}
          {current.phone && (
            <>
              <SheetAction icon={Phone} href={`tel:${current.phone}`}>
                Call {current.name.split(/\s+/)[0]}
              </SheetAction>
              <SheetAction
                icon={MessageCircle}
                href={`https://wa.me/${String(current.phone).replace(/[^0-9]/g, "")}`}
              >
                Message on WhatsApp
              </SheetAction>
            </>
          )}
          <SheetAction icon={Pencil} onClick={() => { setOpen(null); onEdit(current); }}>
            Edit their details
          </SheetAction>
          <SheetAction icon={Trash2} danger onClick={() => { setOpen(null); onDelete(current.id); }}>
            Remove from the list
          </SheetAction>
        </Sheet>
      )}
    </Screen>
  );
}
