import React from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Toolbar, Segmented, SummaryStrip, Panel, Quiet, useDeskTokens, HEADER_H } from "./kit";
import { useSettings } from "../lib/SettingsContext";
import { money, currencySymbol } from "../lib/currency";

const PERIODS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "month", label: "This month" },
];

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

/**
 * A real table.
 *
 * The old page drew its tables out of nested grids, which meant the
 * header and the rows each declared their own column counts and only
 * agreed by accident -- and at some widths they did not, so "Qty" sat
 * over a revenue figure. One <table> cannot do that: the columns are
 * the columns.
 */
function Table({ columns, rows, empty }) {
  const d = useDeskTokens();
  if (!rows.length) {
    return <p className={`text-[14.5px] py-3 ${d.muted}`}>{empty}</p>;
  }
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          {columns.map((c) => (
            <th
              key={c.key}
              scope="col"
              className={`text-[12px] font-semibold uppercase tracking-[0.08em] pb-2 border-b ${d.hairline} ${d.faint} ${
                c.align === "right" ? "text-right" : "text-left"
              }`}
            >
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          // The rule belongs to the row. On the cells, `last:` meant the
          // last cell in each row, so every row kept its underline --
          // including the last one, which then had a line under nothing.
          <tr key={r.key ?? i} className={`border-b last:border-0 ${d.hairlineSoft}`}>
            {columns.map((c) => (
              <td
                key={c.key}
                className={`text-[14.5px] py-2 ${
                  c.align === "right" ? "text-right tabular-nums" : "text-left"
                } ${c.key === columns[0].key ? `font-medium ${d.title}` : d.body}`}
              >
                {r[c.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Reports, as a desktop shows it.
 *
 * The old page was eight stacked cards down the middle of the window:
 * three big figures, then five small ones, then a chart, then four
 * tables, every one of them full width and none of them next to the
 * thing it explains. On a 1440px monitor the chart -- the one object
 * on the page that genuinely wants width -- got the same column as a
 * two-column list of payment methods.
 *
 * Here the figures are one strip across the top, the chart takes the
 * width it needs, and the four tables sit beside and under it where
 * they can be read against each other.
 */
export default function DeskReports({ report, period, onPeriod, onPdf, onCsv }) {
  const d = useDeskTokens();
  const { settings } = useSettings();
  const fmt = (n) => money(n || 0, settings);
  const label = PERIODS.find((p) => p.value === period)?.label || "";

  return (
    <div
      className={`hidden md:flex flex-col ${d.ground}`}
      style={{ height: `calc(100vh - ${HEADER_H}px)` }}
    >
      <Toolbar
        title="Reports"
        sub={`What the shop did over ${label.toLowerCase()}`}
        action={
          <div className="flex items-center gap-2">
            <Quiet icon={FileSpreadsheet} onClick={onCsv}>Export CSV</Quiet>
            <Quiet icon={Download} onClick={onPdf} data-tour="report-download">Download report</Quiet>
          </div>
        }
      >
        <div data-tour="report-period">
          <Segmented items={PERIODS} value={period} onChange={onPeriod} />
        </div>
      </Toolbar>

      <SummaryStrip
        items={[
          { label: `Revenue · ${label.toLowerCase()}`, value: fmt(report.revenue + report.repairRevenue) },
          {
            label: "Profit",
            value: fmt(report.profit),
            tone: report.profit < 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400",
          },
          { label: "Cost of goods", value: fmt(report.cost) },
          { label: "Discounts given", value: fmt(report.discount) },
          {
            label: "Still outstanding",
            value: fmt(report.outstanding),
            tone: report.outstanding > 0 ? "text-amber-500" : undefined,
          },
        ]}
      />

      {/* The one region that scrolls. A report is a document, so it is
          longer than a window -- but the period buttons and the five
          figures stay where they were put, instead of scrolling off the
          top the moment you look at the staff table. */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 lg:px-8 pb-10">
        <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: "1.5fr 1fr" }}>
          <Panel>
            <div className="flex items-baseline justify-between gap-3 mb-3">
              <h2 className={`text-[15px] font-bold ${d.title}`}>What came in, day by day</h2>
              <div className="flex items-center gap-4">
                <span className={`flex items-center gap-1.5 text-[13px] ${d.muted}`}>
                  <span className="w-2 h-2 rounded-full" style={{ background: "#2E6BFF" }} /> Sales
                </span>
                <span className={`flex items-center gap-1.5 text-[13px] ${d.muted}`}>
                  <span className="w-2 h-2 rounded-full bg-neutral-400" /> Repairs
                </span>
              </div>
            </div>
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer>
                <AreaChart data={report.dailyRevenue} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="tdDeskSalesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2E6BFF" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#2E6BFF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={d.dark ? "#262626" : "#eef0f3"} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={AXIS_DAY}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: d.dark ? "#8a8a8a" : "#94a3b8" }}
                    minTickGap={28}
                    dy={6}
                  />
                  <YAxis
                    tickFormatter={axisMoney(currencySymbol(settings))}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                    tick={{ fontSize: 11, fill: d.dark ? "#8a8a8a" : "#94a3b8" }}
                  />
                  <Tooltip
                    labelFormatter={AXIS_DAY}
                    formatter={(v, name) => [fmt(Number(v) || 0), name]}
                    cursor={{ stroke: d.dark ? "#3f3f46" : "#cbd5e1", strokeDasharray: "4 4" }}
                    contentStyle={{
                      background: d.dark ? "#0d0d0d" : "#fff",
                      border: d.dark ? "1px solid #2a2a2a" : "1px solid #e8eaee",
                      borderRadius: 14,
                      boxShadow: "0 10px 30px rgba(0,0,0,.10)",
                      fontSize: 12,
                    }}
                  />
                  <Area type="monotone" dataKey="sales" stroke="#2E6BFF" strokeWidth={2.2} fill="url(#tdDeskSalesFill)" name="Sales" />
                  <Area type="monotone" dataKey="repairs" stroke="#94a3b8" strokeWidth={2} fill="none" name="Repairs" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel>
            <h2 className={`text-[15px] font-bold mb-3 ${d.title}`}>What sold</h2>
            <Table
              empty="Nothing has sold in this period."
              columns={[
                { key: "name", label: "Product" },
                { key: "qty", label: "Qty", align: "right" },
                { key: "revenue", label: "Revenue", align: "right" },
                { key: "profit", label: "Profit", align: "right" },
              ]}
              rows={report.topProducts.map((p) => ({
                key: p.name,
                name: p.name,
                qty: p.qty,
                revenue: fmt(p.revenue),
                profit: fmt(p.profit),
              }))}
            />
          </Panel>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Panel>
            <h2 className={`text-[15px] font-bold mb-3 ${d.title}`}>How people paid</h2>
            <Table
              empty="No sales in this period."
              columns={[
                { key: "method", label: "Method" },
                { key: "sales", label: "Sales", align: "right" },
                { key: "total", label: "Total", align: "right" },
              ]}
              rows={report.paymentMethods.map((m) => ({
                key: m.method,
                method: m.method,
                sales: m.sales,
                total: fmt(m.total),
              }))}
            />
          </Panel>

          <Panel>
            <h2 className={`text-[15px] font-bold mb-3 ${d.title}`}>Where the jobs are</h2>
            <Table
              empty="No repairs in this period."
              columns={[
                { key: "status", label: "Stage" },
                { key: "count", label: "Jobs", align: "right" },
              ]}
              rows={report.repairStatus.map((s) => ({ key: s.status, status: s.status, count: s.count }))}
            />
          </Panel>

          <Panel>
            <h2 className={`text-[15px] font-bold mb-3 ${d.title}`}>Who did the work</h2>
            <Table
              empty="Nobody has rung anything up yet."
              columns={[
                { key: "staff", label: "Staff" },
                { key: "sales", label: "Sales", align: "right" },
                { key: "revenue", label: "Revenue", align: "right" },
                { key: "repairs", label: "Repairs", align: "right" },
              ]}
              rows={report.staffPerformance.map((s) => ({
                key: s.staff,
                staff: s.staff,
                sales: s.sales,
                revenue: fmt(s.revenue),
                repairs: `${s.repairs} (${s.done} done)`,
              }))}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
