import React, { useState } from "react";
import { Wrench, Wallet, Package, TrendingUp, FileText } from "lucide-react";
import { Chip, Empty, Figure, FilterRow, Meter, Row, ScreenTitle, SectionLabel, Spark, Surface } from "../kit";
import { series, sum, trend } from "../insights";
import { ago } from "../format";
import { money } from "../currency";

const PERIODS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "30d", label: "30 days" },
];

const WORDS = {
  today: "today",
  yesterday: "yesterday",
  week: "this week",
  month: "this month",
  "30d": "in the last 30 days",
};

export default function ReportsScreen({ data, insights }) {
  const [period, setPeriod] = useState("today");
  const branches = data?.branches || [];
  const live = insights?.ok;

  // Reports used to show one number -- a count of sales today -- and a bar
  // per branch. The figures behind the assistant knew the money all along,
  // so the screen asks them instead.
  const t = live ? sum(insights, period) : { revenue: 0, profit: 0, sales: 0, repairs: 0 };
  const how = live ? trend(insights, period) : null;
  const days = live ? series(insights, 14) : [];
  const rows = branches
    .map((b) => ({ ...b, t: live ? sum(insights, period, b.id) : { revenue: 0, profit: 0, sales: 0 } }))
    .sort((a, z) => z.t.revenue - a.t.revenue);
  const best = Math.max(1, ...rows.map((r) => r.t.revenue));
  const top = insights?.top || [];
  const repairs = insights?.repairs || [];
  const owed = insights?.owed || [];
  const owedSum = owed.reduce((n, o) => n + (Number(o.amount) || 0), 0);
  const branchName = (id) => branches.find((b) => b.id === id)?.name || (insights?.branches || []).find((b) => b.id === id)?.name || "A branch";

  if (!live) {
    return (
      <div>
        <ScreenTitle title="Reports" sub="What your branches took, and where it came from." />
        <div className="px-4 lg:px-0">
          <Surface>
            <Empty icon={FileText} title="Getting the figures" hint="Monitor is asking your branches for their numbers. Pull down to refresh if this stays." />
          </Surface>
        </div>
      </div>
    );
  }

  return (
    <div className="lg:max-w-3xl">
      <ScreenTitle title="Reports" sub="What your branches took, and where it came from." />

      <FilterRow items={PERIODS} value={period} onChange={setPeriod} className="mb-4" />

      <div className="px-4 lg:px-0">
        <Surface band>
          <div className="p-5">
            <Figure
              value={money(t.revenue)}
              label={`taken ${WORDS[period]} · ${t.sales} sale${t.sales === 1 ? "" : "s"}${t.repairs ? `, ${t.repairs} repair${t.repairs === 1 ? "" : "s"}` : ""}`}
            />
            <div className="mt-4 flex items-end gap-6 flex-wrap">
              <Figure size="sm" value={money(t.profit)} label="profit" />
              <Figure
                size="sm"
                value={t.sales ? money(Math.round(t.revenue / t.sales)) : money(0)}
                label="average sale"
              />
              {how && (
                <div className="pb-0.5">
                  <Chip tone={how.startsWith("up") ? "good" : how.startsWith("down") ? "warn" : "plain"}>
                    {how} the period before
                  </Chip>
                </div>
              )}
            </div>
          </div>
          {days.length > 1 && (
            <div className="px-1 pb-1">
              <Spark days={days} height={56} />
              <div className="flex items-center justify-between px-4 pb-3 -mt-1">
                <span className="text-[11px] text-ink-faint">takings, 14 days ago</span>
                <span className="text-[11px] text-ink-faint">today</span>
              </div>
            </div>
          )}
        </Surface>
      </div>

      <SectionLabel count={rows.length}>Branch by branch</SectionLabel>
      <div className="px-4 lg:px-0">
        <Surface>
          {rows.length === 0 ? (
            <Empty icon={TrendingUp} title="No branches yet" hint="Once a branch connects and starts selling, its numbers show up here." />
          ) : (
            rows.map((b, i) => (
              <div key={b.id} className={`px-4 py-3.5 ${i === rows.length - 1 ? "" : "border-b border-line"}`}>
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold tracking-[-0.01em] truncate">{b.name}</div>
                    <div className="text-[13px] text-ink-faint mt-0.5">
                      {b.t.sales} sale{b.t.sales === 1 ? "" : "s"} · profit {money(b.t.profit)}
                    </div>
                  </div>
                  <div className="text-[15px] font-semibold tabular-nums shrink-0">{money(b.t.revenue)}</div>
                </div>
                <div className="mt-2.5"><Meter value={b.t.revenue} max={best} /></div>
              </div>
            ))
          )}
        </Surface>
      </div>

      {top.length > 0 && (
        <>
          <SectionLabel>Best sellers, last 30 days</SectionLabel>
          <div className="px-4 lg:px-0">
            <Surface>
              {top.slice(0, 8).map((p, i) => (
                <Row
                  key={`${p.name}-${i}`}
                  icon={Package}
                  tone={i === 0 ? "good" : "plain"}
                  title={p.name}
                  sub={`${p.qty} sold across every branch`}
                  right={<span className="text-[15px] font-semibold tabular-nums">{money(p.revenue)}</span>}
                  last={i === Math.min(top.length, 8) - 1}
                />
              ))}
            </Surface>
          </div>
        </>
      )}

      {repairs.length > 0 && (
        <>
          <SectionLabel>On the bench</SectionLabel>
          <div className="px-4 lg:px-0">
            <Surface>
              {repairs.map((r, i) => (
                <Row
                  key={r.branch}
                  icon={Wrench}
                  tone={Number(r.ready) > 0 ? "warn" : "info"}
                  title={branchName(r.branch)}
                  sub={`${r.open} open · ${r.today} booked today`}
                  right={
                    <Chip tone={Number(r.ready) > 0 ? "warn" : "plain"}>
                      {r.ready} ready
                    </Chip>
                  }
                  last={i === repairs.length - 1}
                />
              ))}
            </Surface>
          </div>
        </>
      )}

      {owed.length > 0 && (
        <>
          <SectionLabel count={owed.length}>Owed to you</SectionLabel>
          <div className="px-4 lg:px-0">
            <Surface tone="warn">
              <div className="px-4 pt-4 pb-3 border-b border-line">
                <Figure
                  value={money(owedSum)}
                  label={`owed by ${owed.length} customer${owed.length === 1 ? "" : "s"}`}
                />
              </div>
              {owed.slice(0, 6).map((o, i) => (
                <Row
                  key={`${o.customer}-${o.since}-${i}`}
                  icon={Wallet}
                  tone="warn"
                  title={o.customer || (o.kind === "repair" ? "A repair customer" : "Walk-in")}
                  sub={[branchName(o.branch), `unpaid ${ago(o.since)}`].filter(Boolean).join(" · ")}
                  right={<span className="text-[15px] font-semibold tabular-nums">{money(Number(o.amount) || 0)}</span>}
                  last={i === Math.min(owed.length, 6) - 1}
                />
              ))}
            </Surface>
            {owed.length > 6 && <p className="text-[13px] text-ink-faint mt-2 px-1">and {owed.length - 6} more</p>}
          </div>
        </>
      )}

      <p className="text-xs text-ink-faint mt-6 px-5 lg:px-1 leading-relaxed">
        Read only. Nothing here changes what is on a branch&rsquo;s computer.
      </p>
    </div>
  );
}
