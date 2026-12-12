import React, { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Users, MessageCircle, Phone } from "lucide-react";
import {
  Workspace, Toolbar, SearchField, Segmented, SummaryStrip,
  List, ListRow, Detail, DetailSection, DetailRow,
  Tag, Empty, Primary, Quiet, useDeskTokens, useListKeys, useScrollIntoView,
} from "./kit";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";
import { customerKey, saleOwed, repairTotal, repairOwed } from "@techdesk/core";

const MONTH = 30 * 86400000;
const EMPTY = { sales: 0, repairs: 0, spent: 0, owed: 0, lastAt: null };

function since(iso) {
  if (!iso) return "never been in";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "in today";
  if (days === 1) return "in yesterday";
  if (days < 30) return `${days} days ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  return `${Math.round(days / 365)} years ago`;
}

/**
 * Customers, as a desktop shows it.
 *
 * The old page was a list of names with a pencil and a bin on each, and
 * one line of figures underneath. What it could never answer is the
 * question anyone actually opens this page with -- "what has this person
 * bought from me?" -- because the sales and the repairs they are in live
 * on two other pages and nothing here joined them up.
 *
 * Here the left is the book of names and the right is one customer in
 * full: how to reach them, what they have spent, what they still owe,
 * and every sale and repair with their name on it, newest first.
 */
export default function DeskCustomers({
  customers = [],
  totals = new Map(),
  sales = [],
  repairs = [],
  canSeeMoney = false,
  onNew,
  onEdit,
  onDelete,
  onMessage,
}) {
  const d = useDeskTokens();
  const { settings } = useSettings();
  const fmt = (n) => money(n || 0, settings);
  const [view, setView] = useState("all");
  const [sort, setSort] = useState(canSeeMoney ? "spent" : "recent");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(null);

  const row = (c) => totals.get(customerKey(c)) || EMPTY;

  const views = useMemo(() => {
    const owing = customers.filter((c) => row(c).owed > 0).length;
    const fresh = customers.filter((c) => {
      const t = new Date(c.createdAt || 0).getTime();
      return Number.isFinite(t) && t > Date.now() - MONTH;
    }).length;
    return [
      { value: "all", label: "Everyone", count: customers.length },
      { value: "owing", label: "Owing", count: owing },
      { value: "new", label: "New", count: fresh },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, totals]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (view === "owing" && row(c).owed <= 0) return false;
      if (view === "new") {
        const t = new Date(c.createdAt || 0).getTime();
        if (!Number.isFinite(t) || t <= Date.now() - MONTH) return false;
      }
      if (!q) return true;
      return [c.name, c.phone, c.email, c.address]
        .filter(Boolean)
        .some((x) => String(x).toLowerCase().includes(q));
    });
    const by = {
      spent: (a, b) => row(b).spent - row(a).spent,
      owed: (a, b) => row(b).owed - row(a).owed,
      recent: (a, b) => new Date(row(b).lastAt || 0) - new Date(row(a).lastAt || 0),
      name: (a, b) => (a.name || "").localeCompare(b.name || ""),
    };
    return [...list].sort(by[sort] || by.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, totals, view, query, sort]);

  useEffect(() => {
    if (!shown.length) { setOpenId(null); return; }
    if (!shown.some((c) => c.id === openId)) setOpenId(shown[0].id);
  }, [shown, openId]);

  const open = shown.find((c) => c.id === openId) || null;
  useListKeys(shown, openId, (c) => setOpenId(c.id));
  useScrollIntoView(openId);

  // Everything with this person's name on it, from both pages at once.
  // This is the thing the old screen could not do.
  const history = useMemo(() => {
    if (!open) return [];
    const key = customerKey(open);
    if (!key) return [];
    const out = [];
    for (const s of sales) {
      if (customerKey(s) !== key) continue;
      out.push({
        id: `s-${s.id}`,
        kind: "Sale",
        at: s.createdAt,
        what: (s.items || []).map((i) => i.name).join(", ") || s.invoice || "Sale",
        total: s.total || 0,
        owed: saleOwed(s),
      });
    }
    for (const r of repairs) {
      if (customerKey(r) !== key) continue;
      out.push({
        id: `r-${r.id}`,
        kind: "Repair",
        at: r.createdAt,
        what: [r.device, r.problem].filter(Boolean).join(" — ") || r.ticket || "Repair",
        total: repairTotal(r),
        owed: repairOwed(r),
      });
    }
    return out.sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [open, sales, repairs]);

  const shownOwed = shown.reduce((n, c) => n + row(c).owed, 0);
  const shownSpent = shown.reduce((n, c) => n + row(c).spent, 0);
  const owingCount = shown.filter((c) => row(c).owed > 0).length;
  const best = shown.reduce((m, c) => Math.max(m, row(c).spent), 0);

  return (
    <Workspace
      toolbar={
        <Toolbar
          title="Customers"
          sub={`${shown.length} ${shown.length === 1 ? "person" : "people"} in view`}
          action={<Primary icon={Plus} onClick={onNew} data-tour="new-customer">Add customer</Primary>}
        >
          <Segmented items={views} value={view} onChange={setView} />
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Name, phone, email or address"
            data-tour="page-search"
          />
        </Toolbar>
      }
      summary={
        <SummaryStrip
          items={[
            { label: "People in view", value: shown.length },
            canSeeMoney
              ? { label: "Spent with you", value: fmt(shownSpent) }
              : { label: "Owing you", value: owingCount },
            {
              label: "Owe you",
              value: canSeeMoney ? fmt(shownOwed) : owingCount,
              tone: shownOwed > 0 ? "text-amber-500" : undefined,
            },
            canSeeMoney
              ? { label: "Best customer", value: fmt(best) }
              : { label: "In this month", value: views.find((v) => v.value === "new")?.count ?? 0 },
          ]}
        />
      }
      list={
        <List
          head={
            <div className="flex items-center gap-2">
              <span className="mr-auto">
                {shown.length} {shown.length === 1 ? "person" : "people"}
              </span>
              <select
                value={sort}
                aria-label="Sort"
                onChange={(e) => setSort(e.target.value)}
                className={`h-7 rounded-full pl-2.5 pr-7 text-[12px] font-medium outline-none ${d.field} ${d.body}`}
              >
                {canSeeMoney && <option value="spent">Spent the most</option>}
                <option value="owed">Owes the most</option>
                <option value="recent">Last seen</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
          }
          footer={
            <div className={`flex items-center justify-between text-[12px] ${d.muted}`}>
              <span>Arrow keys walk the book</span>
              {shownOwed > 0 && canSeeMoney && (
                <span className="tabular-nums font-semibold text-amber-500">{fmt(shownOwed)} owed</span>
              )}
            </div>
          }
        >
          {shown.length === 0 ? (
            <Empty
              icon={Users}
              title={query ? "Nobody matches that" : "Nobody here yet"}
              hint={query ? "Try part of the name, or the phone number." : "Add a customer and they appear here."}
            />
          ) : (
            shown.map((c) => {
              const r = row(c);
              const visits = r.sales + r.repairs;
              return (
                <ListRow
                  key={c.id}
                  selected={c.id === openId}
                  onClick={() => setOpenId(c.id)}
                  title={c.name}
                  sub={`${c.phone || "No number"} · ${visits} visit${visits === 1 ? "" : "s"}`}
                  meta={r.owed > 0 ? <Tag tone="warn">owes</Tag> : null}
                  right={canSeeMoney ? fmt(r.spent) : `${visits}`}
                  rightSub={since(r.lastAt)}
                />
              );
            })
          )}
        </List>
      }
      detail={
        open ? (
          <Detail
            eyebrow={row(open).owed > 0 ? "Owes you money" : "Customer"}
            title={open.name}
            sub={[open.phone, open.email].filter(Boolean).join(" · ") || "No contact details"}
            chips={
              <>
                <Tag>
                  {row(open).sales + row(open).repairs} visit
                  {row(open).sales + row(open).repairs === 1 ? "" : "s"}
                </Tag>
                {canSeeMoney && <Tag tone="good">{fmt(row(open).spent)} spent</Tag>}
                {row(open).owed > 0 && <Tag tone="warn">{fmt(row(open).owed)} owed</Tag>}
                <Tag>{row(open).lastAt ? `Last ${since(row(open).lastAt)}` : "Never been in"}</Tag>
              </>
            }
            actions={
              <div className="flex items-center gap-1.5 flex-wrap">
                {open.phone && onMessage && (
                  <Quiet icon={MessageCircle} onClick={() => onMessage(open)}>WhatsApp</Quiet>
                )}
                {open.phone && (
                  <Quiet as="a" icon={Phone} href={`tel:${open.phone}`}>Call</Quiet>
                )}
                <Quiet icon={Pencil} onClick={() => onEdit(open)}>Edit</Quiet>
                <Quiet icon={Trash2} danger onClick={() => onDelete(open.id)}>Delete</Quiet>
              </div>
            }
            footer={
              <div className="flex items-baseline justify-between">
                <span className={`text-[13px] ${d.muted}`}>
                  {row(open).owed > 0 ? "Still owes" : canSeeMoney ? "Spent with you" : "Visits"}
                </span>
                <span className={`text-[24px] font-bold tabular-nums tracking-[-0.02em] ${
                  row(open).owed > 0 ? "text-amber-500" : d.title
                }`}>
                  {row(open).owed > 0
                    ? fmt(row(open).owed)
                    : canSeeMoney
                      ? fmt(row(open).spent)
                      : row(open).sales + row(open).repairs}
                </span>
              </div>
            }
          >
            <DetailSection title="How to reach them">
              <DetailRow label="Phone">{open.phone || "Not taken"}</DetailRow>
              <DetailRow label="Email">{open.email || "Not taken"}</DetailRow>
              <DetailRow label="Address">{open.address || "Not taken"}</DetailRow>
            </DetailSection>

            {canSeeMoney && (
              <DetailSection title="What they are worth">
                <DetailRow label="Sales">{row(open).sales}</DetailRow>
                <DetailRow label="Repairs">{row(open).repairs}</DetailRow>
                <DetailRow label="Spent in total">{fmt(row(open).spent)}</DetailRow>
                <DetailRow
                  label="Still owed"
                  tone={row(open).owed > 0 ? "text-amber-500 font-semibold" : undefined}
                >
                  {fmt(row(open).owed)}
                </DetailRow>
              </DetailSection>
            )}

            {/* Their sales and their repairs, in one column. Finding
                this used to mean searching their name on two other
                pages and reading the two lists side by side. */}
            <DetailSection title="Everything with their name on it" right={
              <span className={`text-[11px] tabular-nums ${d.faint}`}>{history.length}</span>
            }>
              {history.length === 0 ? (
                <p className={`text-[13.5px] ${d.muted}`}>
                  Nothing yet. Sales and repairs booked under this name appear here.
                </p>
              ) : (
                <div className={`rounded-xl border ${d.hairline} overflow-hidden`}>
                  {history.map((h) => (
                    <div
                      key={h.id}
                      className={`flex items-start gap-3 px-3.5 py-2.5 border-b last:border-0 ${d.hairlineSoft}`}
                    >
                      <Tag tone={h.kind === "Sale" ? "info" : "plain"} className="mt-0.5">{h.kind}</Tag>
                      <div className="min-w-0 flex-1">
                        <div className={`text-[13.5px] truncate ${d.body}`}>{h.what}</div>
                        <div className={`text-[11.5px] ${d.faint}`}>
                          {new Date(h.at).toLocaleDateString(undefined, {
                            day: "numeric", month: "short", year: "numeric",
                          })}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`text-[13.5px] font-semibold tabular-nums ${d.title}`}>{fmt(h.total)}</div>
                        {h.owed > 0 && (
                          <div className="text-[11.5px] tabular-nums text-amber-500">{fmt(h.owed)} owed</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </DetailSection>
          </Detail>
        ) : (
          <Empty
            icon={Users}
            title="Nobody open"
            hint="Pick a name on the left, or add someone new."
            action={<Primary icon={Plus} onClick={onNew}>Add customer</Primary>}
          />
        )
      }
    />
  );
}
