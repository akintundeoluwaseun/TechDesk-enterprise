import React, { useMemo } from "react";
import {
  ShoppingCart, Wrench, CheckCircle2, Box, ArrowUpRight, ChevronRight,
  Plus, UserPlus, AlertTriangle, PackageMinus, Clock, HandCoins,
} from "lucide-react";
import { Panel, Tag, Primary, Quiet, useDeskTokens, HEADER_H, ACCENT } from "./kit";
import CountUp from "../components/CountUp";
import Sparkline from "../components/Sparkline";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";
import { salePaymentStatus, saleOwed, repairTotal, repairOwed } from "@techdesk/core";

const sameDay = (iso, day) => new Date(iso).toDateString() === day;
const isToday = (iso) => sameDay(iso, new Date().toDateString());
const clock = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/**
 * The dashboard, as a desktop shows it.
 *
 * The old one answered "how did today go" four times over and then
 * stopped: four tiles, two "Recent" lists that were not the same list,
 * and a Quick Actions panel repeating four links the sidebar already
 * has. Nothing on it said what the shop should actually do next, which
 * is the only question a dashboard is for.
 *
 * Here the top band is still the day's figures -- those were right --
 * and under it the screen splits in two: what is waiting on somebody,
 * written as jobs with a number and a way in, and one feed of what has
 * actually happened, sales and repairs in the same column in the order
 * they happened, because that is how the day happened.
 */
export default function DeskToday({
  sales = [],
  repairs = [],
  inventory = [],
  labels = {},
  userName,
  canSeeMoney = false,
  onGo,
}) {
  const d = useDeskTokens();
  const { settings } = useSettings();
  const fmt = (n) => money(n || 0, settings);
  const one = labels.ticketSingular || "repair";
  const many = labels.ticketPlural || "Repairs";

  const salesToday = sales.filter((s) => isToday(s.createdAt));
  const tookToday = salesToday.reduce((n, s) => n + Number(s.total || 0), 0);
  const onBench = repairs.filter((r) => r.status !== "completed" && r.status !== "delivered");
  const doneToday = repairs.filter(
    (r) => (r.status === "completed" || r.status === "delivered") && isToday(r.createdAt),
  ).length;
  const low = inventory.filter((p) => p.stock > 0 && p.stock <= (p.lowStockThreshold || 5));
  const out = inventory.filter((p) => p.stock <= 0);
  const waitingParts = repairs.filter((r) => r.status === "awaiting parts");
  const toCollect = repairs.filter((r) => r.status === "completed");
  const unpaidSales = sales.filter((s) => salePaymentStatus(s) !== "Paid");
  const owedOnSales = unpaidSales.reduce((n, s) => n + saleOwed(s), 0);
  const owedOnRepairs = repairs.reduce((n, r) => n + repairOwed(r), 0);

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => {
      const x = new Date();
      x.setDate(x.getDate() - (6 - i));
      return x.toDateString();
    }),
    [],
  );
  const salesByDay = days.map((day) =>
    sales.filter((s) => sameDay(s.createdAt, day)).reduce((n, s) => n + Number(s.total || 0), 0));
  const benchByDay = days.map((day) => repairs.filter((r) => sameDay(r.createdAt, day)).length);
  const doneByDay = days.map((day) =>
    repairs.filter((r) => (r.status === "completed" || r.status === "delivered") && sameDay(r.createdAt, day)).length);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const line =
    salesToday.length || onBench.length
      ? [
          salesToday.length
            ? `${salesToday.length} sale${salesToday.length === 1 ? "" : "s"} today, ${fmt(tookToday)} taken`
            : "No sales yet today",
          onBench.length ? `${onBench.length} ${onBench.length === 1 ? one.toLowerCase() : many.toLowerCase()} on the bench` : null,
        ].filter(Boolean).join(" · ")
      : "A fresh day. Ring up your first sale whenever you're ready.";

  const stats = [
    {
      label: "Taken today", value: <CountUp value={tookToday} format={(n) => fmt(n)} />,
      sub: `${salesToday.length} sale${salesToday.length === 1 ? "" : "s"} rung up`,
      spark: salesByDay, color: "#2E6BFF", icon: ShoppingCart, go: "/sales",
    },
    {
      label: `On the bench`, value: <CountUp value={onBench.length} />,
      sub: `${waitingParts.length} waiting on parts`,
      spark: benchByDay, color: "#10b981", icon: Wrench, go: "/repairs",
    },
    {
      label: "Finished today", value: <CountUp value={doneToday} />,
      sub: `${toCollect.length} waiting to be collected`,
      spark: doneByDay, color: "#8b5cf6", icon: CheckCircle2, go: "/repairs",
    },
    {
      label: "Needs reordering", value: <CountUp value={low.length + out.length} />,
      sub: out.length ? `${out.length} already sold out` : "nothing sold out",
      color: "#f97316", icon: Box, go: "/inventory",
    },
  ];

  // What is actually waiting on somebody. Only the lines that have
  // something in them -- an empty to-do list should be empty, not four
  // rows of zero.
  const jobs = [
    toCollect.length && {
      icon: CheckCircle2, tone: "good", go: "/repairs",
      what: `${toCollect.length} finished ${toCollect.length === 1 ? one.toLowerCase() : many.toLowerCase()} waiting to be collected`,
      hint: "Ring the customer and get it off the shelf.",
      right: `${toCollect.length}`,
    },
    waitingParts.length && {
      icon: PackageMinus, tone: "bad", go: "/repairs",
      what: `${waitingParts.length} ${waitingParts.length === 1 ? "job is" : "jobs are"} stuck waiting on a part`,
      hint: "Nothing moves on these until the part lands.",
      right: `${waitingParts.length}`,
    },
    unpaidSales.length && canSeeMoney && {
      icon: HandCoins, tone: "warn", go: "/sales",
      what: `${fmt(owedOnSales)} not paid on ${unpaidSales.length} sale${unpaidSales.length === 1 ? "" : "s"}`,
      hint: "Money already out of the door.",
      right: fmt(owedOnSales),
    },
    owedOnRepairs > 0 && canSeeMoney && {
      icon: HandCoins, tone: "warn", go: "/repairs",
      what: `${fmt(owedOnRepairs)} still owed on repairs`,
      hint: "Collect before the device leaves.",
      right: fmt(owedOnRepairs),
    },
    (low.length || out.length) && {
      icon: AlertTriangle, tone: "warn", go: "/inventory",
      what: out.length
        ? `${out.length} product${out.length === 1 ? "" : "s"} sold out, ${low.length} running low`
        : `${low.length} product${low.length === 1 ? "" : "s"} running low`,
      hint: "Put them on the next supplier order.",
      right: `${low.length + out.length}`,
    },
  ].filter(Boolean);

  // One feed, in the order things happened. The old screen had "Recent
  // Repairs" and "Recent Sales" side by side, which looks like one list
  // split in two and is not: they are different lists at different
  // moments, and reading the morning off them meant interleaving two
  // columns by eye.
  const feed = useMemo(() => {
    const rows = [
      ...sales.map((s) => ({
        id: `s-${s.id}`, kind: "Sale", at: s.createdAt, go: "/sales",
        title: s.customerName || "Walk-in",
        sub: (s.items || []).map((i) => i.name).join(", ") || s.invoice || "Sale",
        amount: Number(s.total || 0),
        flag: salePaymentStatus(s) === "Paid" ? null : salePaymentStatus(s),
      })),
      ...repairs.map((r) => ({
        id: `r-${r.id}`, kind: one, at: r.createdAt, go: "/repairs",
        title: r.device || r.ticket,
        sub: [r.customerName, r.problem].filter(Boolean).join(" · "),
        amount: repairTotal(r),
        flag: r.status === "completed" ? "ready" : r.status === "awaiting parts" ? "parts" : null,
      })),
    ];
    return rows.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 25);
  }, [sales, repairs, one]);

  return (
    <div
      className={`hidden md:flex flex-col gap-4 px-6 lg:px-8 pt-6 pb-6 ${d.ground}`}
      style={{ height: `calc(100vh - ${HEADER_H}px)` }}
    >
      {/* One band, not a hero. What it has to say is a date, a name and
          one sentence, and that fits on a line -- the old one was eight
          centimetres of dark gradient with a planet orbiting in it. */}
      <div
        className="shrink-0 relative overflow-hidden rounded-2xl text-white px-6 py-5 flex items-center gap-6 flex-wrap"
        style={{ background: ACCENT }}
      >
        <div className="min-w-0 mr-auto">
          <div className="text-[12px] font-semibold tracking-[0.16em] uppercase text-white/70">{today}</div>
          <h1 className="text-[24px] font-bold tracking-[-0.02em] mt-0.5">
            {greeting}{userName ? `, ${userName}` : ""}
          </h1>
          <p className="text-[15px] text-white/85 mt-0.5">{line}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onGo("/sales?new=1")}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-white text-[#1D4FD8] text-[15px] font-semibold"
          >
            <ShoppingCart className="w-4 h-4" /> New sale
          </button>
          <button
            type="button"
            onClick={() => onGo("/repairs?new=1")}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-[15px] font-semibold"
          >
            <Wrench className="w-4 h-4" /> New {one.toLowerCase()}
          </button>
          <button
            type="button"
            onClick={() => onGo("/inventory?new=1")}
            title="Add a product"
            aria-label="Add a product"
            className="grid place-items-center w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onGo("/customers")}
            title="Add a customer"
            aria-label="Add a customer"
            className="grid place-items-center w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white"
          >
            <UserPlus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div data-tour="dash-stats" className="shrink-0 grid grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              onClick={() => onGo(s.go)}
              className={`group text-left rounded-2xl border ${d.hairline} ${d.panel} p-5 flex flex-col`}
            >
              <div className="flex items-start justify-between mb-3">
                <span
                  className="grid place-items-center w-9 h-9 rounded-full"
                  style={{ background: `${s.color}1f`, color: s.color }}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <ArrowUpRight
                  className={`w-4 h-4 shrink-0 ${d.faint} group-hover:text-neutral-900 dark:group-hover:text-white`}
                  aria-hidden="true"
                />
              </div>
              <div className={`text-[13px] font-semibold uppercase tracking-[0.07em] ${d.faint}`}>{s.label}</div>
              <div className={`text-[30px] font-bold tabular-nums leading-tight tracking-[-0.02em] truncate ${d.title}`}>
                {s.value}
              </div>
              <div className={`text-[14px] mt-0.5 truncate ${d.muted}`}>{s.sub}</div>
              <div className="mt-3 h-9">
                {s.spark && <Sparkline data={s.spark} color={s.color} className="w-full h-full" />}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 grid gap-4" style={{ gridTemplateColumns: "1.15fr 1fr" }}>
        <Panel pad="p-0" className="min-h-0 flex flex-col overflow-hidden">
          <div className={`shrink-0 px-5 py-3.5 border-b ${d.hairline}`}>
            <h2 className={`text-[15px] font-bold ${d.title}`}>Waiting on you</h2>
            <p className={`text-[13.5px] ${d.muted}`}>
              {jobs.length ? "Everything the shop is holding up on, in one place." : "Nothing is held up."}
            </p>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {jobs.length === 0 ? (
              <div className="h-full grid place-items-center p-8 text-center">
                <div>
                  <span className={`grid place-items-center w-12 h-12 rounded-2xl mx-auto mb-3 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400`}>
                    <CheckCircle2 className="w-5 h-5" />
                  </span>
                  <div className={`text-[15px] font-semibold ${d.title}`}>Nothing waiting</div>
                  <p className={`text-[14px] mt-1 ${d.muted}`}>
                    No unpaid sales, nothing stuck on parts, nothing to reorder.
                  </p>
                </div>
              </div>
            ) : (
              jobs.map((j) => {
                const Icon = j.icon;
                return (
                  <button
                    key={j.what}
                    type="button"
                    onClick={() => onGo(j.go)}
                    className={`w-full text-left px-5 py-3.5 flex items-center gap-3.5 border-b last:border-0 ${d.hairlineSoft} ${d.hover}`}
                  >
                    <span className={`grid place-items-center w-9 h-9 rounded-full shrink-0 ${
                      j.tone === "good" ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                        : j.tone === "bad" ? "bg-rose-500/12 text-rose-500"
                        : "bg-amber-500/14 text-amber-600 dark:text-amber-400"
                    }`}>
                      <Icon className="w-[17px] h-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[15px] font-semibold ${d.title}`}>{j.what}</span>
                      <span className={`block text-[13.5px] ${d.muted}`}>{j.hint}</span>
                    </span>
                    <ChevronRight className={`w-4 h-4 shrink-0 ${d.faint}`} />
                  </button>
                );
              })
            )}
          </div>
        </Panel>

        <Panel pad="p-0" className="min-h-0 flex flex-col overflow-hidden">
          <div className={`shrink-0 px-5 py-3.5 border-b ${d.hairline} flex items-center justify-between gap-3`}>
            <div>
              <h2 className={`text-[15px] font-bold ${d.title}`}>As it happened</h2>
              <p className={`text-[13.5px] ${d.muted}`}>Sales and {many.toLowerCase()}, newest first.</p>
            </div>
            <Quiet icon={Clock} onClick={() => onGo("/activity")}>Full log</Quiet>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto pb-14">
            {feed.length === 0 ? (
              <div className="h-full grid place-items-center p-8 text-center">
                <div>
                  <span className={`grid place-items-center w-12 h-12 rounded-2xl mx-auto mb-3 ${d.sunk} ${d.faint}`}>
                    <ShoppingCart className="w-5 h-5" />
                  </span>
                  <div className={`text-[15px] font-semibold ${d.title}`}>Nothing yet</div>
                  <p className={`text-[14px] mt-1 ${d.muted}`}>Sales and jobs show up here as they are rung up.</p>
                </div>
              </div>
            ) : (
              feed.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onGo(f.go)}
                  className={`w-full text-left px-5 py-2.5 flex items-center gap-3 border-b last:border-0 ${d.hairlineSoft} ${d.hover}`}
                >
                  <Tag tone={f.kind === "Sale" ? "info" : "plain"}>{f.kind}</Tag>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[14.5px] font-semibold truncate ${d.title}`}>{f.title}</span>
                    <span className={`block text-[13px] truncate ${d.muted}`}>{f.sub}</span>
                  </span>
                  {f.flag && <Tag tone={f.flag === "ready" ? "good" : "warn"}>{f.flag}</Tag>}
                  <span className="shrink-0 text-right">
                    <span className={`block text-[14.5px] font-semibold tabular-nums ${d.title}`}>
                      {f.amount ? fmt(f.amount) : "—"}
                    </span>
                    <span className={`block text-[12.5px] tabular-nums ${d.faint}`}>{clock(f.at)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
