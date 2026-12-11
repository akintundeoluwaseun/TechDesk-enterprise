import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingCart, Wrench, CheckCircle2, AlertTriangle, PackageOpen,
  ChevronRight, ArrowUpRight, ArrowDownRight,
} from "lucide-react";
import { Screen, Surface, Chip, Row, useMobileTokens, ACCENT } from "./kit";
import { useAuth } from "../lib/AuthContext";
import { useSettings } from "../lib/SettingsContext";
import { db } from "../lib/db";
import { money } from "../lib/currency";
import { saleOwed, repairTotal } from "@techdesk/core";

const DAY_MS = 86400000;
const sameDay = (iso, day) => new Date(iso).toDateString() === day;

/**
 * Today -- what a phone opens to.
 *
 * The desktop dashboard answers eight questions at once: four stat tiles,
 * three sparklines, a quick-actions strip, a recent-activity list. On a
 * 390px screen that becomes eight stacked cards, and the shop scrolls past
 * all of them looking for the one number it came for.
 *
 * A shop opens the app to ask one thing -- how is today going -- so that is
 * the whole top of the screen and everything below it is a consequence:
 * what you would do next (two actions), and what is waiting on you (one
 * list, longest-overdue first). The week behind the number is there to say
 * whether today is good or bad, which a number alone cannot.
 */
export default function MobileToday() {
  const m = useMobileTokens();
  const { user } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const labels = settings.labels;

  const { sales, repairs, inventory } = useMemo(
    () => ({ sales: db.getSales(), repairs: db.getRepairs(), inventory: db.getInventory() }),
    []
  );

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(Date.now() - (6 - i) * DAY_MS);
        return { key: d.toDateString(), label: d.toLocaleDateString("en-GB", { weekday: "short" }) };
      }),
    []
  );
  const byDay = days.map((d) =>
    sales.filter((s) => sameDay(s.createdAt, d.key)).reduce((n, s) => n + Number(s.total || 0), 0)
  );
  const todayTotal = byDay[6];
  const todayCount = sales.filter((s) => sameDay(s.createdAt, days[6].key)).length;
  const peak = Math.max(...byDay, 1);
  const hasHistory = byDay.some((v) => v > 0);

  // Against the same weekday last week, not against yesterday: a Sunday is
  // not a bad Monday, and a shop comparing the two learns nothing.
  const lastWeekSame = sales
    .filter((s) => sameDay(s.createdAt, new Date(Date.now() - 7 * DAY_MS).toDateString()))
    .reduce((n, s) => n + Number(s.total || 0), 0);
  const delta = lastWeekSame > 0 ? Math.round(((todayTotal - lastWeekSame) / lastWeekSame) * 100) : null;

  const ready = repairs.filter((r) => r.status === "completed");
  const owing = sales.filter((s) => saleOwed(s) > 0);
  const owed = owing.reduce((n, s) => n + saleOwed(s), 0);
  const low = inventory.filter((p) => Number(p.stock) <= Number(p.lowStockThreshold || 5));

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLine = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const firstName = (user?.name || "").split(" ")[0];

  const needs = [
    ready.length && {
      icon: CheckCircle2,
      tone: "good",
      title:
        ready.length === 1
          ? `${ready[0].device || labels.ticketSingular} is ready`
          : `${ready.length} ${labels.ticketPlural.toLowerCase()} ready`,
      sub:
        ready.length === 1
          ? [ready[0].customerName, money(repairTotal(ready[0]), settings) + " to collect"]
              .filter(Boolean)
              .join(" · ")
          : "Waiting to be collected",
      to: "/repairs",
    },
    owing.length && {
      icon: AlertTriangle,
      tone: "warn",
      title: `${owing.length} ${owing.length === 1 ? "sale" : "sales"} unpaid`,
      sub: `${money(owed, settings)} owed you`,
      to: "/sales",
    },
    low.length && {
      icon: PackageOpen,
      tone: "warn",
      title: low.length === 1 ? `${low[0].name} is running out` : `${low.length} items running out`,
      sub: low.length === 1 ? `${low[0].stock} left on the shelf` : "Reorder before the weekend",
      to: "/inventory",
    },
  ].filter(Boolean);

  return (
    <Screen>
      <div className="px-5 pt-1">
        <p className={`text-sm ${m.muted}`}>{dateLine}</p>
        <h1 className={`text-[26px] leading-tight font-bold tracking-[-0.03em] ${m.title}`}>
          {greeting}{firstName ? `, ${firstName}` : ""}
        </h1>
      </div>

      {/* The one number, and whether it is a good one. */}
      <div className="px-4 pt-4">
        <Surface className="p-5">
          <p className={`text-sm ${m.muted}`}>Took in today</p>
          <div className="flex items-end gap-3 mt-1">
            <span
              className={`text-[40px] leading-none font-bold tracking-[-0.035em] tabular-nums ${m.title}`}
            >
              {money(todayTotal, settings)}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-3">
            {delta != null ? (
              <Chip tone={delta >= 0 ? "good" : "warn"}>
                {delta >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.6} />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={2.6} />
                )}
                {Math.abs(delta)}% on last {days[6].label}
              </Chip>
            ) : (
              <Chip tone="plain">
                {todayCount} {todayCount === 1 ? "sale" : "sales"} today
              </Chip>
            )}
          </div>

          {/* Seven bars, today in the accent. Not a sparkline: a shop reads
              "Tuesday was better" off bars without being taught to. Drawn
              only once there is a week to draw: seven empty stubs under a
              zero is a chart of nothing, and it reads as broken. */}
          {hasHistory && (
          <div className="flex items-end gap-2 mt-5 h-[72px]" aria-hidden="true">
            {byDay.map((v, i) => (
              <div key={days[i].key} className="flex-1 flex flex-col items-center gap-2">
                <div className="w-full flex items-end" style={{ height: 54 }}>
                  <div
                    className={`w-full rounded-[7px] ${i === 6 ? "" : m.dark ? "bg-white/10" : "bg-neutral-200"}`}
                    style={{
                      height: `${Math.max(8, Math.round((v / peak) * 54))}px`,
                      background: i === 6 ? ACCENT : undefined,
                    }}
                  />
                </div>
                <span className={`text-[11px] ${i === 6 ? (m.dark ? "text-blue-400" : "text-blue-600") : m.muted}`}>
                  {i === 6 ? "Today" : days[i].label}
                </span>
              </div>
            ))}
          </div>
          )}
        </Surface>
      </div>

      {/* What you would do next. Two, not six: the dashboard's old strip of
          quick actions was six 34px buttons in a scroller. */}
      <div className="px-4 pt-3 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate("/sales?new=1")}
          data-tour="today-new-sale"
          style={{ background: ACCENT, minHeight: 104 }}
          className="rounded-[22px] p-4 flex flex-col justify-between text-left text-white active:scale-[0.99] transition-transform"
        >
          <ShoppingCart className="w-[26px] h-[26px]" strokeWidth={1.9} />
          <span className="text-[17px] font-semibold tracking-[-0.01em]">New sale</span>
        </button>
        <Surface onClick={() => navigate("/repairs?new=1")} className="p-4 flex flex-col justify-between" style={{ minHeight: 104 }}>
          <Wrench className={`w-[26px] h-[26px] ${m.title}`} strokeWidth={1.9} />
          <span className={`text-[17px] font-semibold tracking-[-0.01em] ${m.title}`}>
            Book {labels.ticketSingular.toLowerCase()}
          </span>
        </Surface>
      </div>

      {/* An empty app should say what to do first, not sit there at zero.
          This is the state every new shop sees, and the old dashboard met
          them with four tiles of 0 and two empty lists. */}
      {!hasHistory && needs.length === 0 && (
        <div className="px-4 pt-6">
          <Surface className="p-5">
            <h2 className={`text-[17px] font-bold tracking-[-0.02em] ${m.title}`}>Your first day</h2>
            <p className={`text-sm mt-1.5 leading-relaxed ${m.muted}`}>
              Ring up a sale or book {labels.ticketSingular.toLowerCase() === "ticket" ? "a repair" : `a ${labels.ticketSingular.toLowerCase()}`} and
              this screen fills in: what you took today, how it compares with last week, and
              anything waiting on you.
            </p>
          </Surface>
        </div>
      )}

      {/* Nothing waiting is worth saying out loud, once there is a shop to
          say it about. */}
      {hasHistory && needs.length === 0 && (
        <div className="px-4 pt-6">
          <Surface tone="good" className="p-4 flex items-center gap-3.5">
            <span className={`shrink-0 grid place-items-center w-11 h-11 rounded-[15px] ${m.dark ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-100 text-emerald-700"}`}>
              <CheckCircle2 className="w-[22px] h-[22px]" strokeWidth={1.9} />
            </span>
            <span>
              <span className={`block text-[15px] font-semibold ${m.title}`}>Nothing waiting on you</span>
              <span className={`block text-[13px] mt-0.5 ${m.muted}`}>No one owes you, nothing is ready to collect.</span>
            </span>
          </Surface>
        </div>
      )}

      {/* Everything that is waiting on a person, in one list. These used to
          be three separate tiles that each said a number and nothing about
          what to do with it. */}
      {needs.length > 0 && (
        <div className="px-5 pt-6">
          <div className="flex items-center justify-between">
            <h2 className={`text-[17px] font-bold tracking-[-0.02em] ${m.title}`}>Needs you</h2>
            <Chip tone="warn">{needs.length}</Chip>
          </div>
          <div className="mt-1">
            {needs.map((n, i) => (
              <Row
                key={n.to}
                icon={n.icon}
                tone={n.tone}
                title={n.title}
                sub={n.sub}
                last={i === needs.length - 1}
                onClick={() => navigate(n.to)}
                right={<ChevronRight className={`w-5 h-5 ${m.muted}`} />}
              />
            ))}
          </div>
        </div>
      )}
    </Screen>
  );
}
