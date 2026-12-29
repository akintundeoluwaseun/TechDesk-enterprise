import React, { useMemo, useState } from "react";
import { Search, Plus, ShoppingCart, Pencil, Trash2, Undo2, Lock } from "lucide-react";
import { Screen, ScreenTitle, Surface, Chip, FilterRow, BottomAction, FadeOut, Empty, Sheet, SheetAction, useMobileTokens } from "./kit";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";
import { salePaymentStatus, saleOwed } from "@techdesk/core";

const DAY_MS = 86400000;
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

const initials = (name) =>
  (name || "Walk-in")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

const clock = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/**
 * Sales, as a phone shows them.
 *
 * The desktop card is right for a desktop: invoice, customer, every line
 * item, two dropdowns and seven buttons, all open at once, because there
 * is room for it and a mouse to aim with. Reflowed to 390px it becomes a
 * stack of 34px pills under a wall of small text, repeated for every sale
 * in the day -- you scroll past twenty rows of controls looking for one
 * number.
 *
 * So the list answers only what a shop scans for: who, when, how much, and
 * whether the money came in. Everything you can do to a sale is one tap
 * away in a sheet, one action per row, delete last and in red.
 */
export default function MobileSales({ sales, hiddenCount = 0, onNew, onEdit, onReturn, onDelete, onSetStatus, renderActions, statuses = [] }) {
  const m = useMobileTokens();
  const { settings } = useSettings();
  const [range, setRange] = useState("today");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(null);

  const ranges = useMemo(() => {
    const t0 = startOfToday();
    const count = (from) => sales.filter((s) => new Date(s.createdAt).getTime() >= from).length;
    return [
      { value: "today", label: "Today", count: count(t0) },
      { value: "week", label: "This week", count: count(t0 - 6 * DAY_MS) },
      { value: "all", label: "All", count: sales.length },
    ];
  }, [sales]);

  const shown = useMemo(() => {
    const t0 = startOfToday();
    const from = range === "today" ? t0 : range === "week" ? t0 - 6 * DAY_MS : 0;
    const q = query.trim().toLowerCase();
    return sales
      .filter((s) => new Date(s.createdAt).getTime() >= from)
      .filter(
        (s) =>
          !q ||
          (s.customerName || "").toLowerCase().includes(q) ||
          (s.invoice || "").toLowerCase().includes(q) ||
          (s.items || []).some((i) => (i.name || "").toLowerCase().includes(q))
      )
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [sales, range, query]);

  const taken = shown.reduce((n, s) => n + Number(s.total || 0), 0);
  const sale = open && sales.find((s) => s.id === open);

  return (
    <>
      <Screen>
        <ScreenTitle
          title="Sales"
          sub={`${shown.length} ${shown.length === 1 ? "sale" : "sales"} · ${money(taken, settings)} taken`}
        />

        <div className="px-4 pb-3">
          <div className={`flex items-center gap-2.5 px-4 rounded-[16px] ${m.surface}`} style={{ minHeight: 48 }}>
            <Search className={`w-5 h-5 shrink-0 ${m.muted}`} strokeWidth={1.9} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a customer or receipt"
              aria-label="Search sales"
              className={`bg-transparent outline-none text-[15px] flex-1 min-w-0 self-stretch ${m.title}`}
            />
          </div>
        </div>

        <FilterRow items={ranges} value={range} onChange={setRange} className="pb-1" />

        <div className="px-5">
          {shown.length === 0 ? (
            <Empty
              icon={ShoppingCart}
              title={query ? "Nothing matches that" : sales.length === 0 ? "No sales yet" : "No sales in this period"}
              hint={
                query
                  ? "Try a customer's name or a receipt number."
                  : sales.length === 0
                    ? "Ring up your first sale and it lands here, with a receipt you can print or send on WhatsApp."
                    : "Ring one up and it lands here."
              }
              action={!query && sales.length === 0 ? { label: "Make the first sale", onClick: onNew, tour: "new-sale-mobile" } : undefined}
            />
          ) : (
            shown.map((s, i) => {
              const owed = saleOwed(s);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setOpen(s.id)}
                  style={{ minHeight: 68 }}
                  className={`w-full flex items-center gap-3.5 py-3 text-left ${
                    i === shown.length - 1 ? "" : `border-b ${m.hairline}`
                  }`}
                >
                  <span
                    className={`shrink-0 grid place-items-center w-11 h-11 rounded-full text-[13px] font-bold ${
                      m.dark ? "bg-white/[0.07] text-neutral-300" : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {initials(s.customerName)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] font-semibold truncate ${m.title}`}>
                      {s.customerName || "Walk-in"}
                    </span>
                    <span className={`block text-[13px] mt-0.5 truncate ${m.muted}`}>
                      {clock(s.createdAt)} · {(s.items || []).length} item{(s.items || []).length === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={`block text-[15px] font-bold tabular-nums ${m.title}`}>
                      {money(Number(s.total || 0), settings)}
                    </span>
                    <span className="block mt-1">
                      {owed > 0 ? (
                        <Chip tone="warn">{money(owed, settings)} left</Chip>
                      ) : (
                        <Chip tone="good">Paid</Chip>
                      )}
                    </span>
                  </span>
                </button>
              );
            })
          )}

          {hiddenCount > 0 && (
            <p className={`flex items-center justify-center gap-2 mt-5 text-[12px] ${m.muted}`}>
              <Lock className="w-3.5 h-3.5 shrink-0" />
              {hiddenCount} older sale{hiddenCount === 1 ? "" : "s"}{" "}
              {hiddenCount === 1 ? "is" : "are"} kept for the owner. Nothing is lost.
            </p>
          )}
        </div>
      </Screen>

      <FadeOut />
      {/* One call to action, not two: the first-run empty state
          already carries the button. */}
      {sales.length > 0 && (
        <BottomAction icon={Plus} onClick={onNew} data-tour="new-sale-mobile">
          New sale
        </BottomAction>
      )}

      {sale && (
        <Sheet
          title={money(Number(sale.total || 0), settings)}
          sub={`${sale.customerName || "Walk-in"} · ${sale.invoice || ""} · ${clock(sale.createdAt)}`}
          onClose={() => setOpen(null)}
        >
          {/* What was sold, plainly, before anything can be done about it. */}
          <Surface className="p-4">
            {(sale.items || []).map((item, idx) => (
              <div key={idx} className="flex items-baseline justify-between gap-3 py-1">
                <span className={`text-[14px] min-w-0 truncate ${m.body}`}>
                  {item.name} <span className={m.muted}>&times;{item.qty}</span>
                </span>
                <span className={`text-[14px] font-semibold tabular-nums shrink-0 ${m.title}`}>
                  {money(Number(item.price || 0) * Number(item.qty || 0), settings)}
                </span>
              </div>
            ))}
            {saleOwed(sale) > 0 && (
              <div className={`flex items-baseline justify-between gap-3 mt-2 pt-2 border-t ${m.hairline}`}>
                <span className={`text-[14px] font-semibold ${m.dark ? "text-amber-300" : "text-amber-700"}`}>
                  Still owed
                </span>
                <span className={`text-[14px] font-bold tabular-nums ${m.dark ? "text-amber-300" : "text-amber-700"}`}>
                  {money(saleOwed(sale), settings)}
                </span>
              </div>
            )}
          </Surface>

          {/* Paid or not is the one thing a shop changes from this screen
              fifty times a day, so it is a segmented control and not a
              12px <select> that opens the system picker. */}
          {statuses.length > 0 && (
            <div className="mt-4">
              <p className={`text-[13px] font-semibold mb-2 ${m.muted}`}>Payment</p>
              <div className={`flex gap-1 p-1 rounded-[16px] ${m.sunk}`}>
                {statuses.map((s) => {
                  const active = salePaymentStatus(sale) === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onSetStatus?.(sale, s)}
                      style={{ minHeight: 44 }}
                      className={`flex-1 rounded-[12px] text-[14px] font-semibold ${
                        active
                          ? m.dark ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"
                          : m.body
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2">
            {renderActions?.(sale)}
            <SheetAction icon={Pencil} onClick={() => { setOpen(null); onEdit?.(sale); }}>
              Edit this sale
            </SheetAction>
            {(sale.items || []).length > 0 && (
              <SheetAction icon={Undo2} onClick={() => { setOpen(null); onReturn?.(sale); }}>
                Take a return
              </SheetAction>
            )}
            <SheetAction icon={Trash2} danger onClick={() => { setOpen(null); onDelete?.(sale); }}>
              Delete this sale
            </SheetAction>
          </div>
        </Sheet>
      )}
    </>
  );
}
