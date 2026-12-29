import React, { useMemo, useState } from "react";
import { Search, Plus, Box, Pencil, Trash2, AlertTriangle } from "lucide-react";
import { Screen, ScreenTitle, Surface, Chip, FilterRow, BottomAction, FadeOut, Empty, Sheet, SheetAction, useMobileTokens } from "./kit";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";

const units = (p) => Number(p?.stock || 0);
const isLow = (p) => units(p) > 0 && units(p) <= Number(p?.lowStockThreshold || 5);
const isOut = (p) => units(p) <= 0;

/**
 * Stock, as a phone shows them.
 *
 * The desktop page is a table: name, category, cost, price, margin, stock,
 * value, and a row of buttons. On a phone that table does not become a
 * list, it becomes a horizontal scroll -- which is exactly what it was
 * doing: 457px of content in a 412px viewport.
 *
 * A phone needs two things from stock: what is about to run out, and what
 * something costs when a customer asks. So the count is the right-hand
 * column and everything else moves into the sheet.
 */
export default function MobileStock({ products, onNew, onEdit, onDelete, canSeeValue = true }) {
  const m = useMobileTokens();
  const { settings } = useSettings();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(null);

  const categories = useMemo(() => {
    const seen = [];
    for (const p of products) if (p.category && !seen.includes(p.category)) seen.push(p.category);
    return seen.slice(0, 6);
  }, [products]);

  const low = products.filter(isLow);
  const out = products.filter(isOut);
  const shelfValue = products.reduce((n, p) => n + Number(p.price || 0) * units(p), 0);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) =>
        filter === "all" ? true : filter === "low" ? isLow(p) || isOut(p) : p.category === filter
      )
      .filter((p) => !q || (p.name || "").toLowerCase().includes(q) || (p.sku || "").toLowerCase().includes(q))
      .sort((a, b) => {
        // What is about to run out comes first, because that is the only
        // thing on this screen that needs doing today.
        const ra = isOut(a) ? 0 : isLow(a) ? 1 : 2;
        const rb = isOut(b) ? 0 : isLow(b) ? 1 : 2;
        if (ra !== rb) return ra - rb;
        return (a.name || "").localeCompare(b.name || "");
      });
  }, [products, filter, query]);

  const product = open && products.find((p) => p.id === open);

  return (
    <>
      <Screen>
        <ScreenTitle
          title="Stock"
          sub={
            canSeeValue
              ? `${products.length} items · ${money(shelfValue, settings)} on the shelf`
              : `${products.length} items`
          }
        />

        <div className="px-4 pb-3">
          <div className={`flex items-center gap-2.5 px-4 rounded-[16px] ${m.surface}`} style={{ minHeight: 48 }}>
            <Search className={`w-5 h-5 shrink-0 ${m.muted}`} strokeWidth={1.9} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${products.length} items`}
              aria-label="Search stock"
              className={`bg-transparent outline-none text-[15px] flex-1 min-w-0 self-stretch ${m.title}`}
            />
          </div>
        </div>

        {/* The one thing on this page that is urgent, said once at the top
            rather than as a red dot on seven rows you have to find. */}
        {(low.length > 0 || out.length > 0) && filter !== "low" && (
          <div className="px-4 pb-3">
            <Surface tone="warn" onClick={() => setFilter("low")} className="p-4 flex items-center gap-3.5">
              <span
                className={`shrink-0 grid place-items-center w-11 h-11 rounded-[15px] ${
                  m.dark ? "bg-amber-500/18 text-amber-300" : "bg-amber-100 text-amber-700"
                }`}
              >
                <AlertTriangle className="w-[22px] h-[22px]" strokeWidth={1.9} />
              </span>
              <span className="min-w-0">
                <span className={`block text-[15px] font-semibold ${m.title}`}>
                  {out.length > 0
                    ? `${out.length} finished, ${low.length} nearly out`
                    : `${low.length} item${low.length === 1 ? " is" : "s are"} nearly finished`}
                </span>
                <span className={`block text-[13px] mt-0.5 truncate ${m.muted}`}>
                  {[...out, ...low].slice(0, 2).map((p) => p.name).join(", ")}
                  {out.length + low.length > 2 ? `, ${out.length + low.length - 2} more` : ""}
                </span>
              </span>
            </Surface>
          </div>
        )}

        <FilterRow
          items={[
            { value: "all", label: "All", count: products.length },
            { value: "low", label: "Running out", count: low.length + out.length },
            ...categories.map((c) => ({ value: c, label: c })),
          ]}
          value={filter}
          onChange={setFilter}
          className="pb-1"
        />

        <div className="px-5 pt-1">
          {shown.length === 0 ? (
            <Empty
              icon={Box}
              title={query ? "Nothing matches that" : products.length === 0 ? "Your shelf is empty" : "Nothing here yet"}
              hint={
                query
                  ? "Try part of the name."
                  : products.length === 0
                    ? "Add what you sell, with the price and how many you have. Every sale takes from it by itself."
                    : "Add what you sell and it lands here."
              }
              action={!query && products.length === 0 ? { label: "Add your first product", onClick: onNew, tour: "new-product-mobile" } : undefined}
            />
          ) : (
            shown.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setOpen(p.id)}
                style={{ minHeight: 68 }}
                className={`w-full flex items-center gap-3.5 py-3 text-left ${
                  i === shown.length - 1 ? "" : `border-b ${m.hairline}`
                }`}
              >
                <span
                  className={`shrink-0 grid place-items-center w-11 h-11 rounded-[15px] ${
                    isOut(p)
                      ? m.dark ? "bg-red-500/15 text-red-300" : "bg-red-50 text-red-600"
                      : isLow(p)
                        ? m.dark ? "bg-amber-500/15 text-amber-300" : "bg-amber-100 text-amber-700"
                        : m.dark ? "bg-white/[0.06] text-neutral-300" : "bg-neutral-100 text-neutral-600"
                  }`}
                >
                  <Box className="w-[22px] h-[22px]" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] font-semibold truncate ${m.title}`}>{p.name}</span>
                  <span className={`block text-[13px] mt-0.5 truncate ${m.muted}`}>
                    {money(Number(p.price || 0), settings)} each
                  </span>
                </span>
                <span className="shrink-0">
                  {isOut(p) ? (
                    <Chip tone="warn">Finished</Chip>
                  ) : isLow(p) ? (
                    <Chip tone="warn">{units(p)} left</Chip>
                  ) : (
                    <Chip tone="plain">{units(p)}</Chip>
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </Screen>

      <FadeOut />
      {/* One call to action, not two: the first-run empty state
          already carries the button. */}
      {products.length > 0 && (
        <BottomAction icon={Plus} onClick={onNew} data-tour="new-product-mobile">
          Add an item
        </BottomAction>
      )}

      {product && (
        <Sheet
          title={product.name}
          sub={[product.category, product.sku].filter(Boolean).join(" · ")}
          onClose={() => setOpen(null)}
        >
          <Surface className="p-4">
            <div className="flex items-baseline justify-between gap-3 py-1">
              <span className={`text-[14px] ${m.body}`}>Sells for</span>
              <span className={`text-[15px] font-bold tabular-nums ${m.title}`}>
                {money(Number(product.price || 0), settings)}
              </span>
            </div>
            {canSeeValue && product.costPrice != null && (
              <div className="flex items-baseline justify-between gap-3 py-1">
                <span className={`text-[14px] ${m.body}`}>Cost you</span>
                <span className={`text-[15px] font-semibold tabular-nums ${m.muted}`}>
                  {money(Number(product.costPrice || 0), settings)}
                </span>
              </div>
            )}
            <div className={`flex items-baseline justify-between gap-3 py-1 mt-1 pt-2 border-t ${m.hairline}`}>
              <span className={`text-[14px] ${m.body}`}>On the shelf</span>
              <span className={`text-[15px] font-bold tabular-nums ${m.title}`}>
                {units(product)} {units(product) === 1 ? "unit" : "units"}
              </span>
            </div>
          </Surface>

          <div className="mt-4 flex flex-col gap-2">
            <SheetAction icon={Pencil} onClick={() => { setOpen(null); onEdit?.(product); }}>
              Edit this item
            </SheetAction>
            <SheetAction icon={Trash2} danger onClick={() => { setOpen(null); onDelete?.(product); }}>
              Delete this item
            </SheetAction>
          </div>
        </Sheet>
      )}
    </>
  );
}
