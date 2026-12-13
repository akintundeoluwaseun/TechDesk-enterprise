import React, { useEffect, useState } from "react";
import { ArrowLeft, ShoppingBag, Wrench, Package, Loader2 } from "lucide-react";
import { api } from "../api";
import { Chip, Empty, Figure, FilterRow, Row, Spark, Surface, TAP } from "../kit";
import { series, sum, trend } from "../insights";
import { ago } from "../format";
import { money } from "../currency";

const TABS = [
  { value: "sale", label: "Sales", Icon: ShoppingBag },
  { value: "repair", label: "Repairs", Icon: Wrench },
  { value: "product", label: "Stock", Icon: Package },
];

/** A line of detail per kind, so each list reads like the thing it is. */
function line(kind, p) {
  if (kind === "sale") {
    return {
      title: p.invoice || "Sale",
      detail: p.customerName || p.customer || "Walk-in",
      right: p.total != null ? money(p.total) : "",
      tone: "good",
    };
  }
  if (kind === "repair") {
    return {
      title: p.device || p.ticket || "Repair",
      detail: p.ticket || "",
      right: p.status || "",
      chip: p.status,
      tone: "info",
    };
  }
  return {
    title: p.name || "Item",
    detail: p.category || "",
    right: p.stock != null ? `${p.stock} left` : "",
    tone: Number(p.stock) <= 0 ? "bad" : "warn",
  };
}

export default function BranchScreen({ token, branch, insights, onBack }) {
  const [kind, setKind] = useState("sale");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const live = insights?.ok;
  const today = live ? sum(insights, "today", branch.id) : null;
  const how = live ? trend(insights, "today", branch.id) : null;
  const days = live ? series(insights, 14, branch.id) : [];

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setError("");
    api.branch(token, branch.id, kind, 50).then((res) => {
      if (cancelled) return;
      if (!res.ok) return setError(res.message || "Couldn't load that.");
      setRows(res.records || []);
    });
    return () => { cancelled = true; };
  }, [token, branch.id, kind]);

  const Tab = TABS.find((t) => t.value === kind);

  return (
    <div className="lg:max-w-3xl">
      <div className="px-4 lg:px-0 mb-4">
        <button
          type="button"
          onClick={onBack}
          style={{ minHeight: TAP }}
          className="inline-flex items-center gap-1.5 -ml-1 pr-3 text-ink-soft hover:text-ink text-[15px] font-medium"
        >
          <ArrowLeft size={19} /> All branches
        </button>
      </div>

      <div className="px-4 lg:px-0 mb-5">
        <h1 className="text-[30px] lg:text-[36px] leading-[1.08] font-bold tracking-[-0.03em] m-rise">{branch.name}</h1>
        <p className="text-sm text-ink-soft mt-1.5">What this shop has been doing.</p>
      </div>

      {today && (
        <div className="px-4 lg:px-0 mb-2">
          <Surface band>
            <div className="p-5 pb-4 flex items-end gap-6 flex-wrap">
              <Figure
                value={money(today.revenue)}
                label={`taken today · ${today.sales} sale${today.sales === 1 ? "" : "s"}`}
              />
              <Figure size="sm" value={money(today.profit)} label="profit today" />
              {how && (
                <div className="pb-0.5">
                  <Chip tone={how.startsWith("up") ? "good" : how.startsWith("down") ? "warn" : "plain"}>
                    {how} yesterday
                  </Chip>
                </div>
              )}
            </div>
            {days.length > 1 && (
              <div className="px-1 pb-1">
                <Spark days={days} />
                <div className="flex items-center justify-between px-4 pb-3 -mt-1">
                  <span className="text-[11px] text-ink-faint">14 days ago</span>
                  <span className="text-[11px] text-ink-faint">today</span>
                </div>
              </div>
            )}
          </Surface>
        </div>
      )}

      <FilterRow items={TABS} value={kind} onChange={setKind} className="mt-6 mb-3" />

      <div className="px-4 lg:px-0">
        <Surface>
          {error ? (
            <Empty icon={Tab.Icon} title="Couldn't load that" hint={error} />
          ) : rows === null ? (
            <div className="px-5 py-12 text-center text-ink-faint">
              <Loader2 size={22} className="animate-spin inline-block" />
              <p className="text-sm mt-3">Asking {branch.name}…</p>
            </div>
          ) : rows.length === 0 ? (
            <Empty
              icon={Tab.Icon}
              title="Nothing here yet"
              hint={`This branch hasn't sent any ${kind === "product" ? "stock" : kind === "repair" ? "repairs" : "sales"} up to you.`}
            />
          ) : (
            rows.map((r, i) => {
              const l = line(kind, r.payload || {});
              return (
                <Row
                  key={r.id}
                  icon={Tab.Icon}
                  tone={l.tone}
                  title={l.title}
                  sub={[l.detail, ago(r.at)].filter(Boolean).join(" · ")}
                  right={
                    l.chip
                      ? <Chip tone="info">{l.chip}</Chip>
                      : <span className="text-[15px] font-semibold tabular-nums">{l.right}</span>
                  }
                  last={i === rows.length - 1}
                />
              );
            })
          )}
        </Surface>
      </div>
    </div>
  );
}
