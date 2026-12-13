import React, { useEffect, useState } from "react";
import {
  Wrench, CheckCircle2, AlertTriangle, Info, Package, Wallet, PackageCheck,
  Phone, ChevronRight, Unplug, Building2, ShoppingBag,
} from "lucide-react";
import { Chip, Empty, Figure, Meter, Row, SectionLabel, Spark, Surface, TAP } from "../kit";
import { series, sum, trend } from "../insights";
import { ago, firstName, greeting, time } from "../format";
import { money } from "../currency";

const ACTIVITY_LOOK = {
  sale: { tone: "good", Icon: CheckCircle2 },
  repair: { tone: "info", Icon: Wrench },
  inventory: { tone: "warn", Icon: Package },
  customer: { tone: "plain", Icon: Info },
  alert: { tone: "bad", Icon: AlertTriangle },
};

/** "Live · just now", ticking, so the owner can see the figures are fresh. */
function Live({ at }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(id);
  }, []);
  const secs = at ? Math.max(0, Math.round((Date.now() - at) / 1000)) : null;
  return (
    <Chip tone="good" dot live>
      {secs === null ? "Live" : secs < 20 ? "Live · just now" : `Live · ${secs < 60 ? `${secs}s` : ago(at)}`}
    </Chip>
  );
}

function itemLine(s) {
  if (!s.firstItem) return null;
  return `${Number(s.firstQty) > 1 ? `${s.firstQty} × ` : ""}${s.firstItem}${s.itemCount > 1 ? ` +${s.itemCount - 1}` : ""}`;
}

/**
 * The sentence at the top.
 *
 * The old banner printed a count of sales and the room's mood. An owner
 * opening this app wants one line that says how the business is doing, so
 * this is that line: yesterday's takings, where they came from, and whether
 * that is better or worse than the day before.
 */
function theRead(insights, branchCount) {
  if (!insights?.ok) return "Monitor is fetching the branches' figures.";
  const y = sum(insights, "yesterday");
  const t = trend(insights, "yesterday");
  if (branchCount === 0) {
    return "No branches are reporting to you yet. Connect one and its takings show up here.";
  }
  const where = branchCount === 1 ? "at your branch" : `across ${branchCount} branches`;
  if (y.revenue <= 0) {
    return `Nothing was recorded yesterday ${where}. Today's takings will show up here as they happen.`;
  }
  return `Yesterday you took ${money(y.revenue)} ${where}${t ? `, ${t} the day before` : ""}.`;
}

/**
 * What needs the owner, in one ranked list.
 *
 * This replaces a tile that read "Need your attention: 6" -- low stock,
 * offline machines and unpaid customers added together, which is not a
 * number anybody can act on -- and the two separate lists under it. Each
 * row is a sentence about one thing, in the order it matters: a machine
 * that stopped reporting first, because while it is quiet every other
 * figure on this screen is wrong; then money, oldest debt first; then
 * repairs nobody has come for; then the shelf.
 */
function whatNeedsYou(data, insights) {
  const out = [];

  for (const b of data?.branches || []) {
    for (const d of b.devices || []) {
      if (d.online) continue;
      out.push({
        key: `d:${d.id}`,
        tone: "bad",
        Icon: Unplug,
        title: `${b.name} has stopped reporting in`,
        sub: `${d.role === "manager" ? "Manager's computer" : "Shop floor"} · last seen ${ago(d.lastSeenAt)}`,
      });
    }
  }

  const byAge = (a, z) => new Date(a.since) - new Date(z.since);
  for (const o of [...(data?.owed || [])].sort(byAge)) {
    out.push({
      key: `o:${o.id}`,
      tone: "warn",
      Icon: Wallet,
      title: `${o.customer || "A customer"} owes ${money(Number(o.amount) || 0)}`,
      sub: [`unpaid ${ago(o.since)}`, o.branch].filter(Boolean).join(" · "),
      phone: o.phone,
      who: o.customer,
    });
  }

  for (const u of [...(data?.uncollected || [])].sort(byAge)) {
    out.push({
      key: `u:${u.id}`,
      tone: "info",
      Icon: PackageCheck,
      title: `${u.customer || "A customer"} hasn't collected their ${u.device || "device"}`,
      sub: [`ready ${ago(u.since)}`, u.branch].filter(Boolean).join(" · "),
      phone: u.phone,
      who: u.customer,
    });
  }

  // The shelf is one row, not one per product: an owner acts on "six things
  // are running low", and the list of six belongs on the branch's own till.
  const low = insights?.lowStock || [];
  if (low.length) {
    const out_of = low.filter((s) => Number(s.stock) <= 0).length;
    out.push({
      key: "low",
      tone: "warn",
      Icon: Package,
      title: `${low.length} product${low.length === 1 ? "" : "s"} running low`,
      sub: `${out_of ? `${out_of} already out · ` : ""}${low.slice(0, 3).map((s) => s.name).join(", ")}${low.length > 3 ? "…" : ""}`,
    });
  }

  return out;
}

export default function HomeScreen({ data, insights, updatedAt, onOpenBranch, onSeeAll }) {
  const branches = data?.branches || [];
  const owner = firstName(data?.business?.ownerName);
  const sales = data?.recentSales || [];
  const needs = whatNeedsYou(data, insights);

  const today = sum(insights, "today");
  const week = sum(insights, "week");
  const days = series(insights, 14);
  const live = insights?.ok;

  const dayName = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

  // Takings per branch today, so the branch list is about money and not a
  // count of sales. Falls back to the summary's own count where the figures
  // haven't arrived yet.
  const branchRows = branches.map((b) => ({
    ...b,
    taken: live ? sum(insights, "today", b.id).revenue : 0,
    online: (b.devices || []).filter((d) => d.online).length,
    machines: (b.devices || []).length,
  }));
  const bestToday = Math.max(1, ...branchRows.map((b) => b.taken));

  // One feed, newest first. The old screen ran "Latest sales" and "Recent
  // activity" side by side, which showed the same sale twice in different
  // words.
  const feed = [
    ...sales.map((s) => ({
      key: `s:${s.id}`,
      at: s.at,
      tone: "good",
      Icon: ShoppingBag,
      title: itemLine(s) || "A sale",
      sub: [s.by, s.branch, s.customer && `to ${s.customer}`].filter(Boolean).join(" · "),
      right: (
        <span className="text-right block">
          <span className="block text-[15px] font-semibold tabular-nums">{money(Number(s.total) || 0)}</span>
          <span className="block text-[11px] text-ink-faint mt-0.5">{time(s.at)}</span>
        </span>
      ),
    })),
    ...(data?.activity || [])
      .filter((a) => !(sales.length && a.type === "sale"))
      .map((a) => {
        const look = ACTIVITY_LOOK[a.type] || ACTIVITY_LOOK.customer;
        return {
          key: `a:${a.id}`,
          at: a.at,
          tone: look.tone,
          Icon: look.Icon,
          title: a.message || "Activity",
          sub: a.branch,
          right: <span className="text-[11px] text-ink-faint tabular-nums">{time(a.at)}</span>,
        };
      }),
  ]
    .sort((a, z) => new Date(z.at) - new Date(a.at))
    .slice(0, 8);

  return (
    <div>
      {/* No dark banner and no orbiting glows: the greeting is the page's
          own title, in the page's own type, like every other screen. */}
      <div className="flex items-start justify-between gap-3 px-4 lg:px-0 mb-5">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint mb-1.5">{dayName}</div>
          <h1 className="text-[30px] lg:text-[36px] leading-[1.08] font-bold tracking-[-0.03em] m-rise">
            {greeting()}{owner ? `, ${owner}` : ""}
          </h1>
        </div>
        <div className="shrink-0 pt-1"><Live at={updatedAt} /></div>
      </div>

      {/* The read: one sentence, then today against yesterday and the week,
          then a fortnight of takings drawn to one scale. */}
      <div className="px-4 lg:px-0 mb-2">
        <Surface band data-tour="read" className="m-rise">
          <div className="p-5">
            <p className="text-[15px] lg:text-base leading-relaxed text-ink-soft">
              {theRead(insights, branches.length)}
            </p>

            <div className="mt-5 flex items-end gap-6 flex-wrap">
              <Figure
                value={live ? money(today.revenue) : "—"}
                label={`taken today · ${today.sales} sale${today.sales === 1 ? "" : "s"}${today.repairs ? `, ${today.repairs} repair${today.repairs === 1 ? "" : "s"}` : ""}`}
              />
              <div className="flex gap-6">
                <Figure size="sm" value={live ? money(today.profit) : "—"} label="profit today" />
                <Figure size="sm" value={live ? money(week.revenue) : "—"} label="this week" />
              </div>
            </div>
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

      <div className="lg:grid lg:grid-cols-[1.15fr_1fr] lg:gap-6 lg:items-start">
        <div>
          <SectionLabel count={needs.length}>Needs you</SectionLabel>
          <div className="px-4 lg:px-0">
            <Surface data-tour="chase">
              {needs.length === 0 ? (
                <Empty
                  icon={CheckCircle2}
                  title="Nothing needs you"
                  hint="Every machine is reporting in, nobody owes you money, and every finished repair has been collected."
                />
              ) : (
                needs.slice(0, 6).map((n, i) => (
                  <Row
                    key={n.key}
                    icon={n.Icon}
                    tone={n.tone}
                    title={n.title}
                    sub={n.sub}
                    wrap
                    last={i === Math.min(needs.length, 6) - 1}
                    right={
                      n.phone ? (
                        <a
                          href={`tel:${n.phone}`}
                          aria-label={`Call ${n.who || "customer"}`}
                          style={{ width: TAP, height: TAP }}
                          className="grid place-items-center rounded-full bg-ink/[0.07] text-ink hover:bg-ink/[0.12] transition-colors"
                        >
                          <Phone size={17} />
                        </a>
                      ) : null
                    }
                  />
                ))
              )}
            </Surface>
            {needs.length > 6 && (
              <p className="text-[13px] text-ink-faint mt-2 px-1">and {needs.length - 6} more</p>
            )}
          </div>

          <SectionLabel action={branches.length ? <>All branches <ChevronRight size={15} /></> : null} onAction={onSeeAll}>
            The branches
          </SectionLabel>
          <div className="px-4 lg:px-0">
            <Surface data-tour="devices">
              {branchRows.length === 0 ? (
                <Empty
                  icon={Building2}
                  title="No branches connected yet"
                  hint="On a shop's computer, open Settings → Connect to HQ and type your phone number. They'll ring you for the code."
                />
              ) : (
                branchRows.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onOpenBranch(b.id)}
                    className={`w-full px-4 py-3.5 text-left hover:bg-ink/[0.03] transition-colors ${
                      i === branchRows.length - 1 ? "" : "border-b border-line"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold tracking-[-0.01em] truncate">{b.name}</div>
                        <div className="text-[13px] text-ink-faint mt-0.5 truncate">
                          {b.machines === 0
                            ? "nothing connected here"
                            : `${b.online} of ${b.machines} reporting`}
                          {" · "}
                          {b.salesToday ?? 0} sale{(b.salesToday ?? 0) === 1 ? "" : "s"}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-[15px] font-semibold tabular-nums">{live ? money(b.taken) : "—"}</div>
                        {b.machines > 0 && b.online === 0 && (
                          <Chip tone="warn" className="mt-1">Quiet</Chip>
                        )}
                      </div>
                    </div>
                    {live && <div className="mt-2.5"><Meter value={b.taken} max={bestToday} /></div>}
                  </button>
                ))
              )}
            </Surface>
          </div>
        </div>

        <div>
          <SectionLabel>As it happened</SectionLabel>
          <div className="px-4 lg:px-0">
            <Surface data-tour="sales">
              {feed.length === 0 ? (
                <Empty
                  icon={ShoppingBag}
                  title="Nothing yet today"
                  hint="Every sale and repair your branches record shows up here, newest first, as it happens."
                />
              ) : (
                feed.map((f, i) => (
                  <Row
                    key={f.key}
                    icon={f.Icon}
                    tone={f.tone}
                    title={f.title}
                    sub={f.sub}
                    right={f.right}
                    last={i === feed.length - 1}
                  />
                ))
              )}
            </Surface>
          </div>
        </div>
      </div>
    </div>
  );
}
