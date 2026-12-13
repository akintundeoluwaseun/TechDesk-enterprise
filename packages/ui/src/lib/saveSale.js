import { db } from "./db";
import { salePaymentStatus, cleanSerials, joinSerials } from "@techdesk/core";

/**
 * Saving a sale, once, for every screen that can make one.
 *
 * There are two ways into this now -- the desktop dialogue and the phone's
 * ring-up sheet -- and a sale is the one record in TechDesk that has to be
 * exactly right: it moves stock, it sets what a customer owes, and it
 * carries the cost price that every profit figure is later worked out
 * from. Two copies of this would drift, and the drift would show up months
 * later as a report that does not add up.
 */

export function saleTotals(cart, discount) {
  const subtotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const total = Math.max(0, subtotal - (Number(discount) || 0));
  return { subtotal, total };
}

export function saleItemsPayload(cart) {
  return cart.map((i) => ({
    productId: i.productId,
    name: i.name,
    price: i.price,
    // Carried through, or the report falls back to today's cost.
    costPrice: Number(i.costPrice || 0),
    qty: i.qty,
    imeis: cleanSerials(i.imeis, i.qty),
    // Kept alongside the list, holding the same serials joined up, so that
    // everything already reading a line's `imei` -- the invoice column, the
    // WhatsApp {{imei}} token, search -- goes on working, and a sale saved
    // by this version can still be read by an older one.
    imei: joinSerials(i.imeis, i.qty),
    fromInventory: i.fromInventory,
  }));
}

/**
 * Write the sale. `sale` is the one being edited, or null for a new one.
 * Returns the saved record.
 */
export function saveSale({ sale = null, cart, customer: cust = {}, discount = 0, amountPaid = 0, payment = "Cash", signature = null, actor, onMatch = "use" }) {
  if (!cart || cart.length === 0) return null;
  const { subtotal, total } = saleTotals(cart, discount);
  // `onMatch` is the shop's answer when that number is already on somebody
  // else -- see SamePhoneModal. "use" keeps the saved customer, which is what
  // happened before the question was asked, so a caller that does not pass
  // anything cannot rename a customer by accident.
  const customer = db.findOrCreateCustomer({
    name: cust.name || "Walk-in",
    phone: cust.phone,
    email: cust.email,
    address: cust.address,
    onMatch,
  });

  const payload = {
    items: saleItemsPayload(cart),
    customerId: customer?.id || null,
    customerName: customer?.name || "Walk-in",
    customerPhone: customer?.phone || "",
    customerEmail: customer?.email || "",
    customerAddress: customer?.address || "",
    subtotal,
    discount: Number(discount) || 0,
    total,
    amountPaid: Number(amountPaid) || 0,
    paymentMethod: payment,
    // Worked out by the same rule the sales list reads its badge from, so
    // the two cannot disagree.
    paymentStatus: salePaymentStatus({ total, amountPaid: Number(amountPaid) || 0 }),
    signature,
  };

  if (sale) {
    db.reconcileInventoryForEdit(sale.items, payload.items);
    const updated = db.updateSale(sale.id, payload);
    db.logActivity({ type: "sale", message: `Sale ${sale.invoice} edited`, refId: sale.id, actor });
    return updated;
  }

  const record = db.createSale(payload);
  db.logActivity({ type: "sale", message: `New sale ${record.invoice} created`, refId: record.id, actor });
  return record;
}
