import React, { useEffect, useMemo, useState } from "react";
import { ShoppingCart, Plus, Pencil, Trash2, Undo2, Receipt } from "lucide-react";
import {
  Workspace, Toolbar, SearchField, Segmented, SummaryStrip,
  List, ListGroup, ListRow, Detail, DetailSection, DetailRow,
  Tag, Empty, Primary, Quiet, useDeskTokens, useListKeys, useScrollIntoView,
} from "./kit";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";
import { salePaymentStatus, saleOwed } from "@techdesk/core";

const DAY = 86400000;
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayKey = (iso) => new Date(iso).toISOString().slice(0, 10);
const clock = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function dayLabel(key) {
  const t0 = startOfToday();
  const d = new Date(`${key}T12:00:00`).getTime();
  if (d >= t0) return "Today";
  if (d >= t0 - DAY) return "Yesterday";
  return new Date(`${key}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long", day: "numeric", month: "long",
  });
}

const TONE = { Paid: "good", Partial: "warn", Pending: "bad", Unpaid: "bad" };

/**
 * Sales, as a desktop shows them.
 *
 * The old page was a phone layout on a wide screen: one column of cards
 * down the middle of a 1440px window, each card carrying every control
 * it has -- two dropdowns and seven buttons -- repeated for every sale
 * in the day. Forty sales meant forty copies of the same seven buttons
 * and three hundred pixels of empty grey either side.
 *
 * Here the day is a list you walk with the arrow keys, dense enough to
 * scan forty rows at once: who, when, how much, and whether the money
 * came in. One sale is open beside it in full, and it is the open sale
 * that carries the receipt buttons, the dropdowns and the delete -- once
 * each, acting on the record you are actually looking at.
 */
export default function DeskSales({
  sales = [],
  hiddenCount = 0,
  statuses = [],
  methods = [],
  onNew,
  onEdit,
  onReturn,
  onDelete,
  onSetStatus,
  onSetMethod,
  renderActions,
}) {
  const d = useDeskTokens();
  const { settings } = useSettings();
  const fmt = (n) => money(n || 0, settings);
  const [range, setRange] = useState("today");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(null);

  const ranges = useMemo(() => {
    const t0 = startOfToday();
    const since = (from) => sales.filter((s) => new Date(s.createdAt).getTime() >= from).length;
    return [
      { value: "today", label: "Today", count: since(t0) },
      { value: "week", label: "7 days", count: since(t0 - 6 * DAY) },
      { value: "all", label: "All", count: sales.length },
    ];
  }, [sales]);

  const inRange = useMemo(() => {
    const t0 = startOfToday();
    const from = range === "today" ? t0 : range === "week" ? t0 - 6 * DAY : 0;
    return sales.filter((s) => new Date(s.createdAt).getTime() >= from);
  }, [sales, range]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return inRange;
    return inRange.filter((s) =>
      [s.invoice, s.customerName, s.customerPhone, ...(s.items || []).map((i) => i.name)]
        .filter(Boolean)
        .some((x) => String(x).toLowerCase().includes(q)),
    );
  }, [inRange, query]);

  // The open sale follows the list: narrowing it until the open one is
  // gone used to leave the detail pane showing a sale you could no
  // longer see, and acting on it from there was a way to edit a record
  // you thought you had filtered away.
  useEffect(() => {
    if (!shown.length) { setOpenId(null); return; }
    if (!shown.some((s) => s.id === openId)) setOpenId(shown[0].id);
  }, [shown, openId]);

  const open = shown.find((s) => s.id === openId) || null;
  useListKeys(shown, openId, (s) => setOpenId(s.id));
  useScrollIntoView(openId);

  const groups = useMemo(() => {
    const by = new Map();
    for (const s of shown) {
      const k = dayKey(s.createdAt);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(s);
    }
    return [...by.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [shown]);

  const took = shown.reduce((n, s) => n + (s.total || 0), 0);
  const owed = shown.reduce((n, s) => n + saleOwed(s), 0);
  const label = ranges.find((r) => r.value === range)?.label || "";

  return (
    <Workspace
      toolbar={
        <Toolbar
          title="Sales"
          sub={
            hiddenCount > 0
              ? `${shown.length} shown · ${hiddenCount} older ${hiddenCount === 1 ? "sale is" : "sales are"} the owner's to see`
              : `${shown.length} ${shown.length === 1 ? "sale" : "sales"} in view`
          }
          action={<Primary icon={Plus} onClick={onNew} data-tour="new-sale">New sale</Primary>}
        >
          <Segmented items={ranges} value={range} onChange={setRange} />
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Invoice, customer or item"
            data-tour="page-search"
          />
        </Toolbar>
      }
      summary={
        <SummaryStrip
          items={[
            { label: `Taken · ${label.toLowerCase()}`, value: fmt(took) },
            { label: "Sales", value: shown.length },
            { label: "Still owed", value: fmt(owed), tone: owed > 0 ? "text-amber-500" : undefined },
            { label: "Average sale", value: fmt(shown.length ? Math.round(took / shown.length) : 0) },
          ]}
        />
      }
      list={
        <List
          head={`${shown.length} ${shown.length === 1 ? "sale" : "sales"}`}
          footer={
            <div className={`flex items-center justify-between text-[12px] ${d.muted}`}>
              <span>Arrow keys walk the list</span>
              <span className="tabular-nums font-semibold">{fmt(took)}</span>
            </div>
          }
        >
          {groups.length === 0 ? (
            <Empty
              icon={ShoppingCart}
              title={query ? "Nothing matches that" : "No sales in this range"}
              hint={query ? "Try the invoice number, or part of the customer's name." : "Ring one up and it appears here."}
            />
          ) : (
            groups.map(([key, rows]) => (
              <React.Fragment key={key}>
                <ListGroup
                  label={dayLabel(key)}
                  right={fmt(rows.reduce((n, s) => n + (s.total || 0), 0))}
                />
                {rows.map((s) => {
                  const status = salePaymentStatus(s);
                  return (
                    <ListRow
                      key={s.id}
                      selected={s.id === openId}
                      onClick={() => setOpenId(s.id)}
                      title={s.customerName || "Walk-in"}
                      sub={`${s.invoice ? `${s.invoice} · ` : ""}${clock(s.createdAt)} · ${(s.items || []).length} item${(s.items || []).length === 1 ? "" : "s"}`}
                      meta={status !== "Paid" ? <Tag tone={TONE[status] || "warn"}>{status}</Tag> : null}
                      right={fmt(s.total)}
                    />
                  );
                })}
              </React.Fragment>
            ))
          )}
        </List>
      }
      detail={
        open ? (
          <Detail
            eyebrow={open.invoice || "Sale"}
            title={open.customerName || "Walk-in"}
            sub={[
              open.customerPhone,
              new Date(open.createdAt).toLocaleString(undefined, {
                weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
              }),
            ].filter(Boolean).join(" · ")}
            chips={
              <>
                <Tag tone={TONE[salePaymentStatus(open)] || "plain"}>{salePaymentStatus(open)}</Tag>
                {open.paymentMethod && <Tag>{open.paymentMethod}</Tag>}
                {saleOwed(open) > 0 && <Tag tone="warn">{fmt(saleOwed(open))} owed</Tag>}
              </>
            }
            actions={
              <div data-tour="sale-actions" className="flex items-center gap-1.5 flex-wrap">
                {renderActions?.(open)}
                <Quiet icon={Pencil} onClick={() => onEdit(open)}>Edit</Quiet>
                {(open.items || []).length > 0 && (
                  <Quiet icon={Undo2} onClick={() => onReturn(open)}>Return</Quiet>
                )}
                <Quiet icon={Trash2} danger onClick={() => onDelete(open)}>Delete</Quiet>
              </div>
            }
            footer={
              <div className="flex items-baseline justify-between">
                <span className={`text-[13px] ${d.muted}`}>Total</span>
                <span className={`text-[24px] font-bold tabular-nums tracking-[-0.02em] ${d.title}`}>
                  {fmt(open.total)}
                </span>
              </div>
            }
          >
            <DetailSection title="What was sold">
              {(open.items || []).map((it, i) => (
                <DetailRow key={i} label={`${it.name} × ${it.qty}`}>
                  {fmt((it.price || 0) * (it.qty || 0))}
                </DetailRow>
              ))}
              {(open.items || []).length === 0 && (
                <p className={`text-[13px] ${d.muted}`}>Nothing was itemised on this sale.</p>
              )}
            </DetailSection>

            <DetailSection title="The money">
              <div data-tour="sale-status" className="flex items-center gap-2 mb-3">
                <label className="flex-1">
                  <span className={`block text-[11px] mb-1 ${d.faint}`}>Status</span>
                  <select
                    value={salePaymentStatus(open)}
                    onChange={(e) => onSetStatus(open, e.target.value)}
                    className={`w-full h-10 rounded-xl pl-3 text-[13.5px] outline-none ${d.field} ${d.title}`}
                  >
                    {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="flex-1">
                  <span className={`block text-[11px] mb-1 ${d.faint}`}>Paid by</span>
                  <select
                    value={open.paymentMethod}
                    onChange={(e) => onSetMethod(open, e.target.value)}
                    className={`w-full h-10 rounded-xl pl-3 text-[13.5px] outline-none ${d.field} ${d.title}`}
                  >
                    {methods.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </label>
              </div>
              <DetailRow label="Sale total">{fmt(open.total)}</DetailRow>
              <DetailRow label="Received">{fmt((open.total || 0) - saleOwed(open))}</DetailRow>
              <DetailRow
                label="Still owed"
                tone={saleOwed(open) > 0 ? "text-amber-500 font-semibold" : undefined}
              >
                {fmt(saleOwed(open))}
              </DetailRow>
            </DetailSection>

            {(open.customerName || open.customerPhone) && (
              <DetailSection title="Customer">
                <DetailRow label="Name">{open.customerName || "Walk-in"}</DetailRow>
                {open.customerPhone && <DetailRow label="Phone">{open.customerPhone}</DetailRow>}
              </DetailSection>
            )}
          </Detail>
        ) : (
          <Empty
            icon={Receipt}
            title="Nothing open"
            hint="Pick a sale on the left, or ring up a new one."
            action={<Primary icon={Plus} onClick={onNew}>New sale</Primary>}
          />
        )
      }
    />
  );
}
