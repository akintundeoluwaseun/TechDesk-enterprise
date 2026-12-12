import React, { useMemo, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import Topbar from "../components/Topbar";
import { useThemeTokens } from "../lib/ThemeContext";
import { computeReport, reportToCsv } from "../lib/reports";
import { generateReportPdf } from "../lib/generateReportPdf";
import { downloadCsv } from "../lib/csv";
import { money, currencySymbol } from "../lib/currency";
import { useSettings } from "../lib/SettingsContext";
import { useIsPhone } from "../lib/useIsPhone";
import MobileReports from "../mobile/MobileReports";

const FILTERS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "month", label: "This month" },
];

// The axes used to print the raw row: "2026-11-14" along the bottom and
// "140000" up the side. Neither is how a shop reads a date or an amount.
const AXIS_DAY = (iso) => {
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  return isNaN(d.getTime())
    ? String(iso)
    : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

const axisMoney = (symbol) => (n) => {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1_000_000) return `${symbol}${Math.round(v / 100_000) / 10}m`;
  if (Math.abs(v) >= 1_000) return `${symbol}${Math.round(v / 100) / 10}k`;
  return `${symbol}${v}`;
};

export default function ReportsPage() {
  const t = useThemeTokens();
  const phone = useIsPhone();
  const { settings } = useSettings();
  const [filter, setFilter] = useState("30d");
  const report = useMemo(() => computeReport(filter), [filter]);

  function handleDownload() {
    generateReportPdf(report, filter);
  }

  function handleDownloadCsv() {
    downloadCsv(`techdesk-report-${filter}-${new Date().toISOString().slice(0, 10)}.csv`, reportToCsv(report));
  }

  const statCards = [
    { label: `Revenue (${FILTERS.find((f) => f.key === filter)?.label})`, value: `${money(report.revenue, settings)}`, sub: `Sales ${money(report.revenue, settings)} \u00b7 Repairs ${money(report.repairRevenue, settings)}` },
    {
      label: "Profit",
      value: `${money(report.profit, settings)}`,
      // A profit that came out negative is a real answer, not a glitch, and
      // the shop should be able to see where it came from without opening a
      // spreadsheet: this is what the goods cost against what they sold for.
      sub: `Revenue ${money(report.revenue + report.repairRevenue, settings)} minus cost ${money(report.cost, settings)}`,
      negative: report.profit < 0,
    },
    { label: "Outstanding", value: `${money(report.outstanding, settings)}`, sub: "Unpaid sales & repairs" },
  ];

  const secondaryCards = [
    { label: "Cost of goods", value: money(report.cost, settings) },
    { label: "Discounts given", value: money(report.discount, settings) },
    { label: "Sales", value: report.salesCount },
    { label: "Repairs", value: report.repairsCount },
    { label: "Completed", value: report.completed },
  ];

  return (
    <>
      {/* A phone gets its own screen; see mobile/MobileReports.jsx. Every
          table on this page is grid-cols-1 below md, which turns each row
          into four unlabelled stacked numbers. */}
      {phone && (
        <MobileReports
          report={report}
          period={filter}
          onPeriod={setFilter}
          onPdf={handleDownload}
          onCsv={handleDownloadCsv}
        />
      )}

    {!phone && (
    <div className="flex-1 p-4 md:p-8">
      <Topbar
        title="Reports"
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadCsv}
              className={`flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full text-sm font-semibold ${t.pillBg}`}
            >
              <FileSpreadsheet className="w-4 h-4" /> Export CSV
            </button>
            <button
              data-tour="report-download"
              onClick={handleDownload}
              className={`flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full text-sm font-semibold ${t.pillBg}`}
            >
              <Download className="w-4 h-4" /> Download report
            </button>
          </div>
        }
      />

      <div data-tour="report-period" className="flex items-center gap-2 mb-6">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-medium ${
              filter === f.key
                ? t.dark
                  ? "bg-white text-black"
                  : "bg-neutral-900 text-white"
                : t.pillBg
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="td-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-5">
        {statCards.map((c) => (
          <div key={c.label} className={`rounded-2xl p-5 ${t.cardBg}`}>
            <div className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${t.textMuted}`}>{c.label}</div>
            <div className={`text-[30px] font-bold tabular-nums tracking-[-0.02em] leading-tight mt-1.5 ${c.negative ? "text-red-500" : t.textPrimary}`}>
              {c.value}
            </div>
            <div className={`text-[12px] mt-1.5 ${t.textMuted}`}>{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="td-stagger grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5 mb-5">
        {secondaryCards.map((c) => (
          <div key={c.label} className={`rounded-2xl p-4 ${t.cardBg}`}>
            <div className={`text-[12px] ${t.textMuted}`}>{c.label}</div>
            <div className={`text-[19px] font-semibold tabular-nums break-words mt-0.5 ${t.textPrimary}`}>{c.value}</div>
          </div>
        ))}
      </div>

      <div className={`rounded-2xl p-6 mb-5 ${t.cardBg}`}>
        <h3 className={`font-semibold mb-4 ${t.textPrimary}`}>Daily revenue</h3>
        <div style={{ width: "100%", height: 260 }}>
          <ResponsiveContainer>
            {/* A line on white with nothing under it reads as a diagram.
                The area is what makes it read as money taken, and the
                accent is the app's own blue rather than near-black. */}
            <AreaChart data={report.dailyRevenue} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="tdSalesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2E6BFF" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#2E6BFF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={t.dark ? "#262626" : "#eef0f3"} />
              <XAxis
                dataKey="date"
                tickFormatter={AXIS_DAY}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: t.dark ? "#8a8a8a" : "#94a3b8" }}
                minTickGap={28}
                dy={6}
              />
              <YAxis
                tickFormatter={axisMoney(currencySymbol(settings))}
                tickLine={false}
                axisLine={false}
                width={56}
                tick={{ fontSize: 11, fill: t.dark ? "#8a8a8a" : "#94a3b8" }}
              />
              <Tooltip
                labelFormatter={AXIS_DAY}
                formatter={(v, name) => [money(Number(v) || 0, settings), name]}
                cursor={{ stroke: t.dark ? "#3f3f46" : "#cbd5e1", strokeDasharray: "4 4" }}
                contentStyle={{
                  background: t.dark ? "#0d0d0d" : "#fff",
                  border: t.dark ? "1px solid #2a2a2a" : "1px solid #e8eaee",
                  borderRadius: 14,
                  boxShadow: "0 10px 30px rgba(0,0,0,.10)",
                  fontSize: 12,
                }}
              />
              <Area type="monotone" dataKey="sales" stroke="#2E6BFF" strokeWidth={2.2} fill="url(#tdSalesFill)" name="Sales" />
              <Area type="monotone" dataKey="repairs" stroke="#94a3b8" strokeWidth={2} fill="none" name="Repairs" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center justify-center mt-2">
          <div className="flex items-center gap-4">
            <span className={`flex items-center gap-1.5 text-xs ${t.textSecondary}`}>
              <span className="w-2 h-2 rounded-full" style={{ background: "#2E6BFF" }} /> Sales
            </span>
            <span className={`flex items-center gap-1.5 text-xs ${t.textSecondary}`}>
              <span className="w-2 h-2 rounded-full bg-neutral-400" /> Repairs
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
        <div className={`rounded-2xl p-6 ${t.cardBg}`}>
          <h3 className={`font-semibold mb-4 ${t.textPrimary}`}>Top products</h3>
          <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 text-xs font-medium ${t.textMuted} mb-2`}>
            <span>Product</span>
            <span>Qty</span>
            <span className="text-right">Revenue</span>
            <span className="text-right">Profit</span>
          </div>
          {report.topProducts.length === 0 ? (
            <div className={`text-sm py-4 ${t.textMuted}`}>No sales yet</div>
          ) : (
            report.topProducts.map((p) => (
              <div key={p.name} className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 text-sm py-2 ${t.textPrimary}`}>
                <span>{p.name}</span>
                <span>{p.qty}</span>
                <span className="text-right">{money(p.revenue, settings)}</span>
                <span className="text-right">{money(p.profit, settings)}</span>
              </div>
            ))
          )}
        </div>

        <div className={`rounded-2xl p-6 ${t.cardBg}`}>
          <h3 className={`font-semibold mb-4 ${t.textPrimary}`}>Payment methods</h3>
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 text-xs font-medium ${t.textMuted} mb-2`}>
            <span>Method</span>
            <span>Sales</span>
            <span className="text-right">Total</span>
          </div>
          {report.paymentMethods.length === 0 ? (
            <div className={`text-sm py-4 ${t.textMuted}`}>No sales yet</div>
          ) : (
            report.paymentMethods.map((m) => (
              <div key={m.method} className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 text-sm py-2 ${t.textPrimary}`}>
                <span className="font-medium">{m.method}</span>
                <span>{m.sales}</span>
                <span className="text-right">{money(m.total, settings)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className={`rounded-2xl p-6 ${t.cardBg}`}>
          <h3 className={`font-semibold mb-4 ${t.textPrimary}`}>Repair status</h3>
          <div className={`grid grid-cols-1 md:grid-cols-2 text-xs font-medium ${t.textMuted} mb-2`}>
            <span>Status</span>
            <span className="text-right">Count</span>
          </div>
          {report.repairStatus.length === 0 ? (
            <div className={`text-sm py-4 ${t.textMuted}`}>No repairs yet</div>
          ) : (
            report.repairStatus.map((s) => (
              <div key={s.status} className={`grid grid-cols-1 md:grid-cols-2 text-sm py-2 ${t.textPrimary}`}>
                <span>{s.status}</span>
                <span className="text-right">{s.count}</span>
              </div>
            ))
          )}
        </div>

        <div className={`rounded-2xl p-6 ${t.cardBg}`}>
          <h3 className={`font-semibold mb-4 ${t.textPrimary}`}>Staff performance</h3>
          <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 text-xs font-medium ${t.textMuted} mb-2`}>
            <span>Staff</span>
            <span>Sales</span>
            <span>Revenue</span>
            <span>Repairs</span>
          </div>
          {report.staffPerformance.map((s) => (
            <div key={s.staff} className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 text-sm py-2 ${t.textPrimary}`}>
              <span className="font-medium">{s.staff}</span>
              <span>{s.sales}</span>
              <span>{money(s.revenue, settings)}</span>
              <span>
                {s.repairs} ({s.done} done)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
    )}
    </>
  );
}
