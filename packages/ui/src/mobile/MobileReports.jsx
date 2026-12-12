import React from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { Screen, ScreenTitle, Surface, FilterRow, FadeOut, ACCENT, useMobileTokens } from "./kit";
import { TAP } from "../lib/icons";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";

const PERIODS = [
  { value: "today", label: "Today", of: "today", when: "today", headline: "How the shop has done today" },
  { value: "7d", label: "7 days", of: "the last 7 days", when: "in the last 7 days", headline: "How the shop has done this week" },
  { value: "30d", label: "30 days", of: "the last 30 days", when: "in the last 30 days", headline: "How the shop has done this past month" },
  { value: "month", label: "This month", of: "this month", when: "this month", headline: "How the shop has done this month" },
];

/** 2026-12-11 is not how a shop reads a date off a chart. */
const shortDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/**
 * The reports, as a phone shows them.
 *
 * The desktop page is six cards of four-column tables. Every one of those
 * grids is `grid-cols-1` below md, which means each row becomes four
 * stacked lines with no labels on them: "Oraimo 20W charger", "12",
 * "72,000", "31,200", one under another, and nothing says which number is
 * which. A table that collapses into a column is not a mobile table, it
 * is a list of orphaned numbers.
 *
 * So the phone gets the same figures written as sentences and rows: one
 * hero for what came in, one line per day drawn as a bar, and each
 * breakdown as a label on the left and its number on the right, which is
 * the one table shape that survives at 390px.
 */
export default function MobileReports({ report, period, onPeriod, onPdf, onCsv }) {
  const m = useMobileTokens();
  const { settings } = useSettings();

  const p = PERIODS.find((x) => x.value === period);
  const label = p?.of || "this period";
  const when = p?.when || "in this period";
  const headline = p?.headline || "How the shop has done";
  const earned = report.revenue + report.repairRevenue;
  const days = report.dailyRevenue || [];
  const peak = Math.max(1, ...days.map((d) => (d.sales || 0) + (d.repairs || 0)));

  return (
    <Screen>
      <FadeOut />
      <ScreenTitle title="Reports" sub={headline} />

      <FilterRow items={PERIODS} value={period} onChange={onPeriod} className="pb-2" />

      <div className="px-5 flex flex-col gap-3">
        <Surface tone="accent" className="px-5 py-5">
          <p className={`text-sm ${m.muted}`}>Money in, {label}</p>
          <p className={`text-[40px] leading-none font-bold tabular-nums mt-1.5 ${m.title}`}>
            {money(earned, settings)}
          </p>
          <p className={`text-[13px] mt-2 tabular-nums ${m.muted}`}>
            {money(report.revenue, settings)} from sales &middot; {money(report.repairRevenue, settings)} from repairs
          </p>
        </Surface>

        <div className="grid grid-cols-2 gap-3">
          <Surface className="px-4 py-4">
            <p className={`text-[13px] ${m.muted}`}>Profit</p>
            <p className={`text-[22px] font-bold tabular-nums mt-1 ${report.profit < 0 ? "text-red-500" : m.title}`}>
              {money(report.profit, settings)}
            </p>
            <p className={`text-[12px] mt-1 tabular-nums ${m.muted}`}>after {money(report.cost, settings)} of stock</p>
          </Surface>
          <Surface className="px-4 py-4" tone={report.outstanding > 0 ? "warn" : undefined}>
            <p className={`text-[13px] ${m.muted}`}>Still owed</p>
            <p className={`text-[22px] font-bold tabular-nums mt-1 ${report.outstanding > 0 ? "text-amber-500" : m.title}`}>
              {money(report.outstanding, settings)}
            </p>
            <p className={`text-[12px] mt-1 ${m.muted}`}>sales and repairs unpaid</p>
          </Surface>
        </div>

        {days.length > 1 && (
          <Surface className="px-5 py-4">
            <p className={`text-sm font-semibold ${m.title}`}>Day by day</p>
            <div className="flex items-end gap-[3px] h-24 mt-3">
              {days.map((d, i) => {
                const v = (d.sales || 0) + (d.repairs || 0);
                return (
                  <span
                    key={d.date + i}
                    title={`${shortDate(d.date)}: ${money(v, settings)}`}
                    className="flex-1 rounded-t-[3px] min-h-[2px]"
                    style={{
                      height: `${Math.max(2, (v / peak) * 100)}%`,
                      background: i === days.length - 1 ? ACCENT : m.dark ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.14)",
                    }}
                  />
                );
              })}
            </div>
            <div className={`flex justify-between text-[12px] mt-2 ${m.muted}`}>
              <span>{shortDate(days[0]?.date)}</span>
              <span>{shortDate(days[days.length - 1]?.date)}</span>
            </div>
          </Surface>
        )}

        <Figures
          title="The rest of it"
          rows={[
            ["Sales made", report.salesCount],
            ["Repairs booked", report.repairsCount],
            ["Repairs finished", report.completed],
            ["Discounts given", money(report.discount, settings)],
            ["Cost of what you sold", money(report.cost, settings)],
          ]}
        />

        <Figures
          title="What sold best"
          empty={`Nothing sold ${when}.`}
          rows={(report.topProducts || []).map((p) => [
            p.name,
            money(p.revenue, settings),
            `${p.qty} sold · ${money(p.profit, settings)} profit`,
          ])}
        />

        <Figures
          title="How they paid"
          empty={`No sales ${when}.`}
          rows={(report.paymentMethods || []).map((p) => [
            p.method,
            money(p.total, settings),
            `${p.sales} sale${p.sales === 1 ? "" : "s"}`,
          ])}
        />

        <Figures
          title="Repairs on the bench"
          empty={`No repairs ${when}.`}
          rows={(report.repairStatus || []).map((s) => [s.status, s.count])}
        />

        <Figures
          title="Who did the work"
          empty="Nobody has made a sale yet."
          rows={(report.staffPerformance || []).map((s) => [
            s.staff,
            money(s.revenue, settings),
            `${s.sales} sale${s.sales === 1 ? "" : "s"} · ${s.repairs} repair${s.repairs === 1 ? "" : "s"}, ${s.done} done`,
          ])}
        />

        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onPdf}
            style={{ minHeight: 50 }}
            className={`flex-1 flex items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold ${m.surface} ${m.title}`}
          >
            <Download className="w-[18px] h-[18px]" /> Save as PDF
          </button>
          <button
            type="button"
            onClick={onCsv}
            style={{ minHeight: 50 }}
            className={`flex-1 flex items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold ${m.surface} ${m.title}`}
          >
            <FileSpreadsheet className="w-[18px] h-[18px]" /> Spreadsheet
          </button>
        </div>
      </div>
    </Screen>
  );
}

/** A label on the left, its number on the right: the one table shape that survives at 390px. */
function Figures({ title, rows, empty }) {
  const m = useMobileTokens();
  return (
    <Surface className="px-5 py-4">
      <p className={`text-sm font-semibold mb-1 ${m.title}`}>{title}</p>
      {rows.length === 0 ? (
        <p className={`text-[13px] py-2 ${m.muted}`}>{empty}</p>
      ) : (
        rows.map(([name, value, sub], i) => (
          <div
            key={String(name) + i}
            style={{ minHeight: TAP }}
            className={`flex items-center gap-3 py-2 ${i === rows.length - 1 ? "" : `border-b ${m.hairline}`}`}
          >
            <span className="min-w-0 flex-1">
              <span className={`block text-[14px] truncate ${m.body}`}>{name}</span>
              {sub && <span className={`block text-[12px] truncate tabular-nums ${m.muted}`}>{sub}</span>}
            </span>
            <span className={`shrink-0 text-[15px] font-semibold tabular-nums ${m.title}`}>{value}</span>
          </div>
        ))
      )}
    </Surface>
  );
}
