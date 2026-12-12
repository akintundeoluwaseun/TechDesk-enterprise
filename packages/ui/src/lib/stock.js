// What the shop's stock figures mean, in one place.
//
// These lived inside InventoryPage, which was fine while the page was the
// only thing that counted stock. The desktop screen counts the same things,
// and the CSV export has to agree with what is on the screen to the naira,
// so the two cannot each keep their own copy of "what is a low stock item".

/** Running out, but not gone. Zero is sold out, which is a different thing. */
export function isLowStock(p) {
  return p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5);
}

/** How many to order so the shelf ends up at twice its low-stock point. */
export function suggestedReorder(p) {
  if (!isLowStock(p)) return 0;
  const threshold = p.lowStockThreshold ?? 5;
  return Math.max(1, threshold * 2 - p.stock);
}

/**
 * How many are actually on the shelf.
 *
 * Negative stock happens -- a sale rung up twice, a count corrected later --
 * and letting it subtract would quietly report less stock, and less value,
 * than the shop has.
 */
export function units(p) {
  return Math.max(0, Number(p.stock) || 0);
}

/** What this line is worth at the price it sells for. */
export function valueOf(p) {
  return (Number(p.price) || 0) * units(p);
}

/** What one of these makes, if the shop recorded what it cost. */
export function marginOf(p) {
  const cost = Number(p.costPrice) || 0;
  if (!cost) return null;
  return (Number(p.price) || 0) - cost;
}

export const SORTS = {
  recent: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  "name-asc": (a, b) => (a.name || "").localeCompare(b.name || ""),
  "name-desc": (a, b) => (b.name || "").localeCompare(a.name || ""),
  "price-desc": (a, b) => Number(b.price || 0) - Number(a.price || 0),
  "price-asc": (a, b) => Number(a.price || 0) - Number(b.price || 0),
  "stock-asc": (a, b) => Number(a.stock || 0) - Number(b.stock || 0),
  "stock-desc": (a, b) => Number(b.stock || 0) - Number(a.stock || 0),
};
