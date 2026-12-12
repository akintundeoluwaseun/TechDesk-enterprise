import React, { useEffect, useMemo, useState } from "react";
import {
  Plus, Pencil, Trash2, FileSpreadsheet, PackageSearch, PackageMinus, Package, AlertTriangle,
} from "lucide-react";
import {
  Workspace, Toolbar, SearchField, Segmented, SummaryStrip,
  List, ListGroup, ListRow, Detail, DetailSection, DetailRow,
  Tag, Empty, Primary, Quiet, useDeskTokens, useListKeys, useScrollIntoView,
} from "./kit";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";
import { isLowStock, suggestedReorder, units, valueOf, marginOf, SORTS } from "../lib/stock";

/**
 * Stock, as a desktop shows it.
 *
 * The old page was a four-column table with the whole catalogue in it and
 * a pencil and a bin repeated on every line -- so the thing a shop most
 * often wants from stock, "tell me everything about this one item", was
 * the one thing the screen could not do without opening a modal over it.
 * Price, cost, what it makes, the low-stock point and what to reorder
 * were spread between a cramped cell, a tooltip and the edit form.
 *
 * Here the shelf is a list -- name, what it sells for, how many are
 * left -- and the item you are on is open beside it in full: what it
 * cost, what it makes, where the low-stock line sits and how many to
 * order. Editing is one button on the open item, not two icons on
 * eighty rows.
 */
export default function DeskStock({
  products = [],
  categories = ["All"],
  canSeeValue = false,
  onNew,
  onEdit,
  onDelete,
  onRestock,
  onSendBack,
  onExport,
}) {
  const d = useDeskTokens();
  const { settings } = useSettings();
  const fmt = (n) => money(n || 0, settings);
  const [tab, setTab] = useState("in-stock");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("recent");
  const [openId, setOpenId] = useState(null);

  const counts = useMemo(() => ({
    all: products.length,
    "in-stock": products.filter((p) => p.stock > 0).length,
    "sold-out": products.filter((p) => p.stock <= 0).length,
    "low-stock": products.filter(isLowStock).length,
  }), [products]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => {
        if (tab === "in-stock" && p.stock <= 0) return false;
        if (tab === "sold-out" && p.stock > 0) return false;
        if (tab === "low-stock" && !isLowStock(p)) return false;
        if (category !== "All" && p.category !== category) return false;
        if (q && !(`${p.name} ${p.sku || ""}`.toLowerCase().includes(q))) return false;
        return true;
      })
      .sort(SORTS[sort] || SORTS.recent);
  }, [products, tab, category, query, sort]);

  useEffect(() => {
    if (!shown.length) { setOpenId(null); return; }
    if (!shown.some((p) => p.id === openId)) setOpenId(shown[0].id);
  }, [shown, openId]);

  const open = shown.find((p) => p.id === openId) || null;
  useListKeys(shown, openId, (p) => setOpenId(p.id));
  useScrollIntoView(openId);

  // Grouped by category, because that is how a shelf is actually laid
  // out -- and sorting by name or price inside a flat list of eighty
  // lines gives you no idea where you are in it.
  const groups = useMemo(() => {
    const by = new Map();
    for (const p of shown) {
      const k = p.category || "Uncategorised";
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(p);
    }
    return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [shown]);

  const shownUnits = shown.reduce((n, p) => n + units(p), 0);
  const shownValue = shown.reduce((n, p) => n + valueOf(p), 0);
  const lowHere = shown.filter(isLowStock).length;

  return (
    <Workspace
      listWidth="minmax(400px, 38%)"
      toolbar={
        <Toolbar
          title="Inventory"
          sub={`${shown.length} ${shown.length === 1 ? "product" : "products"} · ${shownUnits} on the shelf`}
          action={
            <div className="flex items-center gap-2">
              <Quiet icon={PackageSearch} onClick={onRestock}>Restock planner</Quiet>
              <Quiet icon={PackageMinus} onClick={onSendBack}>Send back</Quiet>
              <Primary icon={Plus} onClick={onNew} data-tour="new-product">Add product</Primary>
            </div>
          }
        >
          <Segmented
            items={[
              { value: "in-stock", label: "In stock", count: counts["in-stock"] },
              { value: "low-stock", label: "Low", count: counts["low-stock"] },
              { value: "sold-out", label: "Sold out", count: counts["sold-out"] },
              { value: "all", label: "All", count: counts.all },
            ]}
            value={tab}
            onChange={setTab}
          />
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Product or SKU"
            width="w-60"
            data-tour="page-search"
          />
        </Toolbar>
      }
      summary={
        <SummaryStrip
          items={[
            { label: "Products in view", value: shown.length },
            { label: "Items on the shelf", value: shownUnits },
            {
              label: "Running low",
              value: lowHere,
              tone: lowHere > 0 ? "text-orange-500" : undefined,
            },
            canSeeValue
              ? { label: "What it is worth", value: fmt(shownValue) }
              : { label: "Sold out", value: counts["sold-out"] },
          ]}
        />
      }
      list={
        <List
          head={
            <div data-tour="inventory-filters" className="flex items-center gap-2">
              <span className="mr-auto">
                {shown.length} {shown.length === 1 ? "product" : "products"}
              </span>
              <select
                value={category}
                aria-label="Category"
                onChange={(e) => setCategory(e.target.value)}
                className={`h-7 rounded-full pl-2.5 pr-7 text-[12px] font-medium outline-none ${d.field} ${d.body}`}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c === "All" ? "All categories" : c}</option>
                ))}
              </select>
              <select
                value={sort}
                aria-label="Sort"
                onChange={(e) => setSort(e.target.value)}
                className={`h-7 rounded-full pl-2.5 pr-7 text-[12px] font-medium outline-none ${d.field} ${d.body}`}
              >
                <option value="recent">Newest first</option>
                <option value="name-asc">Name (A–Z)</option>
                <option value="name-desc">Name (Z–A)</option>
                <option value="price-desc">Price (high to low)</option>
                <option value="price-asc">Price (low to high)</option>
                <option value="stock-asc">Stock (low to high)</option>
                <option value="stock-desc">Stock (high to low)</option>
              </select>
            </div>
          }
          footer={
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                data-tour="page-export"
                onClick={() => onExport(shown, tab)}
                className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${d.muted} hover:underline`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {tab === "low-stock" ? "Export this restock list" : "Export this list"}
              </button>
              {canSeeValue && (
                <span className={`text-[12px] tabular-nums font-semibold ${d.body}`}>{fmt(shownValue)}</span>
              )}
            </div>
          }
        >
          {groups.length === 0 ? (
            <Empty
              icon={Package}
              title={query ? "Nothing matches that" : "Nothing on this shelf"}
              hint={query ? "Try part of the name, or the SKU." : "Add a product and it appears here."}
            />
          ) : (
            groups.map(([key, rows]) => (
              <React.Fragment key={key}>
                <ListGroup
                  label={key}
                  right={`${rows.reduce((n, p) => n + units(p), 0)} on the shelf`}
                />
                {rows.map((p) => {
                  const low = isLowStock(p);
                  const out = p.stock <= 0;
                  return (
                    <ListRow
                      key={p.id}
                      selected={p.id === openId}
                      onClick={() => setOpenId(p.id)}
                      title={p.name}
                      sub={`${p.sku || "No SKU"}${p.sharedFrom ? ` · synced from ${p.sharedFrom}` : ""}`}
                      meta={
                        out ? <Tag tone="bad">sold out</Tag> : low ? <Tag tone="warn">low</Tag> : null
                      }
                      right={fmt(p.price)}
                      rightSub={out ? "none left" : `${units(p)} left`}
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
            eyebrow={open.category || "Uncategorised"}
            title={open.name}
            sub={[open.sku || "No SKU", open.sharedFrom ? `synced from ${open.sharedFrom}` : null]
              .filter(Boolean)
              .join(" · ")}
            chips={
              <>
                {open.stock <= 0 ? (
                  <Tag tone="bad">Sold out</Tag>
                ) : isLowStock(open) ? (
                  <Tag tone="warn">Running low</Tag>
                ) : (
                  <Tag tone="good">In stock</Tag>
                )}
                <Tag>{units(open)} on the shelf</Tag>
                {canSeeValue && marginOf(open) != null && (
                  <Tag tone={marginOf(open) > 0 ? "good" : "bad"}>
                    {fmt(marginOf(open))} a sale
                  </Tag>
                )}
              </>
            }
            actions={
              <div className="flex items-center gap-1.5 flex-wrap">
                <Quiet icon={Pencil} onClick={() => onEdit(open)}>Edit</Quiet>
                <Quiet icon={PackageSearch} onClick={onRestock}>Plan a restock</Quiet>
                <Quiet icon={Trash2} danger onClick={() => onDelete(open)}>Delete</Quiet>
              </div>
            }
            footer={
              // Zero times anything is zero, and "0 x N6,500 on the
              // shelf = N0" is noise on every sold-out line. With none
              // left there is only one number worth printing.
              <div className="flex items-baseline justify-between">
                <span className={`text-[13px] ${d.muted}`}>
                  {canSeeValue && units(open) > 0
                    ? `${units(open)} × ${fmt(open.price)} on the shelf`
                    : "Sells for"}
                </span>
                <span className={`text-[24px] font-bold tabular-nums tracking-[-0.02em] ${d.title}`}>
                  {fmt(canSeeValue && units(open) > 0 ? valueOf(open) : open.price)}
                </span>
              </div>
            }
          >
            {/* A low-stock item is the only reason most shops open this
                screen, so what to do about it is said in words at the
                top rather than left as a number in a column. */}
            {isLowStock(open) && (
              <div className={`flex items-start gap-3 rounded-xl p-3.5 mb-6 bg-orange-500/[0.09]`}>
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-orange-500" />
                <p className={`text-[13.5px] leading-relaxed ${d.body}`}>
                  Only {units(open)} left, and you restock at {open.lowStockThreshold ?? 5}.
                  Order about <strong className={d.title}>{suggestedReorder(open)} more</strong> to
                  get back to a full shelf.
                </p>
              </div>
            )}

            <DetailSection title="The money">
              <DetailRow label="Sells for">{fmt(open.price)}</DetailRow>
              {canSeeValue && (
                <>
                  <DetailRow label="Cost">
                    {Number(open.costPrice) ? fmt(open.costPrice) : "Not recorded"}
                  </DetailRow>
                  <DetailRow
                    label="Makes on each"
                    tone={marginOf(open) != null && marginOf(open) <= 0 ? "text-rose-500 font-semibold" : undefined}
                  >
                    {marginOf(open) == null ? "—" : fmt(marginOf(open))}
                  </DetailRow>
                  <DetailRow label="This line is worth">{fmt(valueOf(open))}</DetailRow>
                </>
              )}
            </DetailSection>

            <DetailSection title="The shelf">
              <DetailRow
                label="On the shelf"
                tone={open.stock <= 0 ? "text-rose-500 font-semibold" : isLowStock(open) ? "text-orange-500 font-semibold" : undefined}
              >
                {open.stock}
              </DetailRow>
              <DetailRow label="Restock at">{open.lowStockThreshold ?? 5}</DetailRow>
              <DetailRow label="Suggested order">
                {suggestedReorder(open) ? `+${suggestedReorder(open)}` : "Nothing needed"}
              </DetailRow>
            </DetailSection>

            {open.description && (
              <DetailSection title="Notes">
                <p className={`text-[14px] leading-relaxed ${d.body}`}>{open.description}</p>
              </DetailSection>
            )}

            {open.sharedFrom && (
              <DetailSection title="Where it lives">
                <p className={`text-[13.5px] leading-relaxed ${d.muted}`}>
                  This is {open.sharedFrom}'s stock, shown here because the branches are
                  synced. It cannot be rung up on a sale or fitted to a repair from this
                  shop -- the units physically sit with them.
                </p>
              </DetailSection>
            )}
          </Detail>
        ) : (
          <Empty
            icon={Package}
            title="Nothing open"
            hint="Pick a product on the left, or add a new one."
            action={<Primary icon={Plus} onClick={onNew}>Add product</Primary>}
          />
        )
      }
    />
  );
}
