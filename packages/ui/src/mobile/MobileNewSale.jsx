import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Search, Plus, Minus, Trash2, Check, ChevronRight, X, Delete } from "lucide-react";
import { ACCENT, ACCENT_SHADOW, useMobileTokens } from "./kit";
import { TAP } from "../lib/icons";
import { useThemeTokens } from "../lib/ThemeContext";
import { useSettings } from "../lib/SettingsContext";
import { useAuth } from "../lib/AuthContext";
import { useCloseOnBack } from "../lib/useCloseOnBack";
import { markBusy } from "../lib/busy";
import { db } from "../lib/db";
import { money } from "../lib/currency";
import { serialSlots } from "@techdesk/core";
import { saveSale, saleTotals } from "../lib/saveSale";
import SignatureField from "../components/SignatureField";
import SamePhoneModal from "../components/SamePhoneModal";

const PAYMENT_METHODS = ["Cash", "Bank Transfer", "POS", "Transfer + Cash"];

/**
 * Ringing up a sale, on a phone.
 *
 * The desktop dialogue is right for a desk: two tabs, a scrolling stock
 * list, a cart, a customer search, discount, amount paid, signature and a
 * subtotal card, all open at once under a mouse. Squeezed to 390px it
 * becomes a single column eight screens long, where the thing you do
 * twenty times a day -- add one item, take the money -- is four scrolls
 * apart from the button that finishes it.
 *
 * So on a phone a sale is not a dialogue at all. It is the whole screen,
 * in two panes: what they are buying, and the money. The amount paid is a
 * number pad, because a shop keys in 74000 standing up, with one thumb,
 * and the phone keyboard is a comma away from 740000. Everything a sale
 * can also carry -- a serial, a discount, a signature, who the customer
 * is -- is here too, folded away until it is wanted, so the common sale
 * is four taps and the complete one is still possible.
 *
 * Nothing about what gets written down is new: the payload goes through
 * the same saveSale() as the desktop, so stock, cost price and the paid
 * badge cannot differ between the two.
 */
export default function MobileNewSale({ sale = null, onClose, onCompleted }) {
  const m = useMobileTokens();
  const t = useThemeTokens();
  const { settings } = useSettings();
  const { user } = useAuth();
  const isEdit = !!sale;

  // Hold the "who still owes you" reminders while this is open: on a phone
  // they land on top of the keypad and the Take button.
  useEffect(() => markBusy(), []);

  const [pane, setPane] = useState("cart"); // cart | pick | who
  const [clash, setClash] = useState(null);
  useCloseOnBack(true, () => (pane === "cart" ? onClose?.() : setPane("cart")));

  const inventory = useMemo(() => db.getInventory(), []);

  const [cart, setCart] = useState(() =>
    isEdit
      ? sale.items.map((i) => ({
          id: db.uid("item"),
          productId: i.productId,
          name: i.name,
          price: i.price,
          costPrice: Number(i.costPrice || 0),
          qty: i.qty,
          fromInventory: i.fromInventory,
          imeis: serialSlots(i.imeis || (i.imei ? [i.imei] : []), i.qty),
        }))
      : []
  );

  const [custName, setCustName] = useState(isEdit ? sale.customerName || "" : "");
  const [custPhone, setCustPhone] = useState(isEdit ? sale.customerPhone || "" : "");
  const [custEmail, setCustEmail] = useState(isEdit ? sale.customerEmail || "" : "");
  const [custAddress, setCustAddress] = useState(isEdit ? sale.customerAddress || "" : "");

  const [payment, setPayment] = useState(isEdit ? sale.paymentMethod || "Cash" : "Cash");
  const [discount, setDiscount] = useState(isEdit ? Number(sale.discount || 0) : 0);
  const [signature, setSignature] = useState(isEdit ? sale.signature || null : null);
  const [extras, setExtras] = useState(false); // discount + signature + method
  const [serials, setSerials] = useState(() => (isEdit ? sale.items.some((i) => i.imei || (i.imeis || []).some(Boolean)) : false));

  const { subtotal, total } = saleTotals(cart, discount);

  // Paid in full / part paid / owing. "full" follows the total as the cart
  // changes, which is what a shop means by it -- it should not go stale the
  // moment another item is added.
  const [how, setHow] = useState(() => {
    if (!isEdit) return "full";
    const paid = Number(sale.amountPaid || 0);
    if (paid <= 0) return "none";
    const { total: tot } = saleTotals(
      sale.items.map((i) => ({ price: i.price, qty: i.qty })),
      sale.discount
    );
    return paid >= tot ? "full" : "part";
  });
  const [part, setPart] = useState(isEdit ? String(Number(sale.amountPaid || 0) || "") : "");
  const amountPaid = how === "full" ? total : how === "part" ? Number(part) || 0 : 0;

  // What has already been claimed from the shelf by the sale being edited
  // is still this cart's to re-claim.
  const originalQty = useMemo(() => {
    if (!isEdit) return {};
    const map = {};
    (sale.items || []).forEach((i) => {
      if (i.fromInventory && i.productId) map[i.productId] = (map[i.productId] || 0) + Number(i.qty || 0);
    });
    return map;
  }, [isEdit, sale]);

  const availableStock = (productId) => {
    const p = inventory.find((x) => x.id === productId);
    if (!p) return 0;
    return Number(p.stock || 0) + (originalQty[productId] || 0);
  };

  function addProduct(product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if ((existing?.qty || 0) + 1 > availableStock(product.id)) return prev;
      if (existing) return prev.map((i) => (i.productId === product.id ? { ...i, qty: i.qty + 1, imeis: serialSlots(i.imeis, i.qty + 1) } : i));
      return [
        ...prev,
        {
          id: db.uid("item"),
          productId: product.id,
          name: product.name,
          price: product.price,
          costPrice: Number(product.costPrice || 0),
          qty: 1,
          fromInventory: true,
          imeis: [""],
        },
      ];
    });
  }

  function addOneOff({ name, price, qty }) {
    setCart((prev) => [
      ...prev,
      {
        id: db.uid("item"),
        productId: null,
        name,
        price: Number(price) || 0,
        qty: Number(qty) || 1,
        fromInventory: false,
        imeis: serialSlots([], Number(qty) || 1),
      },
    ]);
  }

  function bumpQty(itemId, delta) {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.id !== itemId) return i;
          const next = i.qty + delta;
          if (next < 1) return { ...i, qty: 0 };
          if (delta > 0 && i.fromInventory && next > availableStock(i.productId)) return i;
          return { ...i, qty: next, imeis: serialSlots(i.imeis, next) };
        })
        .filter((i) => i.qty > 0)
    );
  }

  function setSerial(itemId, index, value) {
    setCart((prev) =>
      prev.map((i) => {
        if (i.id !== itemId) return i;
        const imeis = serialSlots(i.imeis, i.qty);
        imeis[index] = value;
        return { ...i, imeis };
      })
    );
  }

  function finish() {
    // Editing keeps the customer the sale already has; only a new sale can
    // land on the wrong person.
    if (!isEdit) {
      const found = db.customerNameClash({ name: custName, phone: custPhone });
      if (found) { setClash(found); return; }
    }
    finishWith("use");
  }

  function finishWith(onMatch) {
    const record = saveSale({
      sale: isEdit ? sale : null,
      cart,
      customer: { name: custName, phone: custPhone, email: custEmail, address: custAddress },
      discount,
      amountPaid,
      payment,
      signature,
      actor: user?.name,
      onMatch,
    });
    if (record) onCompleted?.(record);
  }

  // Choosing "part paid" puts a number pad below the fold. Scroll to it,
  // or the shop taps the word and nothing appears to happen.
  const padRef = useRef(null);
  useEffect(() => {
    if (how !== "part") return;
    const id = setTimeout(() => padRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 60);
    return () => clearTimeout(id);
  }, [how]);

  const hasSerial = cart.some((i) => serialSlots(i.imeis, i.qty).some(Boolean));
  // "Part paid" with nothing keyed in is not a sale anyone means to save --
  // they would have chosen Owing. The button says so rather than quietly
  // writing down that they paid nothing.
  const ready = cart.length > 0 && !(how === "part" && amountPaid <= 0);
  const who = custName.trim() || "Walk-in";

  return (
    <div className={`td-sheet fixed inset-0 z-50 flex flex-col ${m.dark ? "bg-neutral-950" : "bg-neutral-100"}`}>
      <header className="flex items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 shrink-0">
        <button
          type="button"
          onClick={() => (pane === "cart" ? onClose?.() : setPane("cart"))}
          aria-label={pane === "cart" ? "Close" : "Back"}
          style={{ minWidth: TAP, minHeight: TAP }}
          className={`grid place-items-center rounded-full ${m.body}`}
        >
          {pane === "cart" ? <X className="w-6 h-6" strokeWidth={1.8} /> : <ArrowLeft className="w-6 h-6" strokeWidth={1.8} />}
        </button>
        <h1 className={`text-[17px] font-semibold ${m.title}`}>
          {pane === "pick" ? "Add an item" : pane === "who" ? "Who is buying?" : isEdit ? "Edit the sale" : "Ring up a sale"}
        </h1>
      </header>

      {pane === "pick" ? (
        <PickPane
          inventory={inventory}
          cart={cart}
          availableStock={availableStock}
          onAdd={(p) => { addProduct(p); setPane("cart"); }}
          onOneOff={(x) => { addOneOff(x); setPane("cart"); }}
        />
      ) : pane === "who" ? (
        <WhoPane
          name={custName} phone={custPhone} email={custEmail} address={custAddress}
          setName={setCustName} setPhone={setCustPhone} setEmail={setCustEmail} setAddress={setCustAddress}
          onDone={() => setPane("cart")}
        />
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <button
              type="button"
              onClick={() => setPane("who")}
              style={{ minHeight: TAP }}
              className={`w-full flex items-center justify-between rounded-2xl px-4 py-3 mb-3 text-left ${m.surface}`}
            >
              <span className="min-w-0">
                <span className={`block text-[11px] uppercase tracking-wider ${m.muted}`}>Customer</span>
                <span className={`block text-[15px] font-semibold truncate ${m.title}`}>{who}</span>
              </span>
              <ChevronRight className={`w-5 h-5 shrink-0 ${m.muted}`} />
            </button>

            {cart.length === 0 ? (
              <div className={`rounded-2xl px-5 py-9 text-center ${m.surface}`}>
                <p className={`text-[15px] font-semibold ${m.title}`}>Nothing on this sale yet</p>
                <p className={`text-sm mt-1 ${m.muted}`}>Add what they are buying.</p>
              </div>
            ) : (
              <div className={`rounded-2xl overflow-hidden ${m.surface}`}>
                {cart.map((i, idx) => (
                  <CartLine
                    key={i.id}
                    item={i}
                    first={idx === 0}
                    showSerials={serials}
                    onBump={(d) => bumpQty(i.id, d)}
                    onSerial={(n, v) => setSerial(i.id, n, v)}
                  />
                ))}
                {/* One link for the sale, not one under every line. Most of
                    what a shop sells -- a charger, a screen guard, a pouch --
                    has no serial, and a prompt for one on every row turned a
                    two-item sale into six rows of grey text. */}
                <button
                  type="button"
                  onClick={() => setSerials((v) => !v)}
                  style={{ minHeight: TAP }}
                  className={`w-full px-4 text-left text-[13px] font-medium border-t ${m.hairline} ${m.muted}`}
                >
                  {serials ? "Hide the serial numbers" : hasSerial ? "Serial numbers added" : "Add a serial or IMEI"}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPane("pick")}
              style={{ minHeight: TAP + 6 }}
              className={`w-full mt-3 flex items-center justify-center gap-2 rounded-2xl border border-dashed text-[15px] font-semibold ${
                m.dark ? "border-white/15 text-neutral-300" : "border-neutral-300 text-neutral-600"
              }`}
            >
              <Plus className="w-5 h-5" strokeWidth={2} /> Add item
            </button>

            <div className={`mt-4 rounded-2xl px-4 py-4 ${m.surface}`}>
              <div className="flex items-end justify-between">
                <span className={`text-sm ${m.muted}`}>Total</span>
                <span className={`text-[34px] leading-none font-bold tabular-nums ${m.title}`}>{money(total, settings)}</span>
              </div>
              {discount > 0 && (
                <div className={`flex items-center justify-between text-sm mt-2 ${m.muted}`}>
                  <span>Before the discount</span>
                  <span className="tabular-nums line-through">{money(subtotal, settings)}</span>
                </div>
              )}
            </div>

            <div className="mt-4">
              <div className={`flex gap-1 p-1 rounded-2xl ${m.sunk}`}>
                {[
                  { k: "full", label: "Paid in full" },
                  { k: "part", label: "Part paid" },
                  { k: "none", label: "Owing" },
                ].map((o) => (
                  <button
                    key={o.k}
                    type="button"
                    onClick={() => setHow(o.k)}
                    style={{ minHeight: TAP }}
                    className={`flex-1 rounded-[15px] text-[13px] font-semibold transition ${
                      how === o.k
                        ? m.dark ? "bg-white text-neutral-900" : "bg-white text-neutral-900 shadow-sm"
                        : m.muted
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            {how === "part" && (
              <div ref={padRef}>
                <Keypad value={part} onChange={setPart} settings={settings} max={total} m={m} />
              </div>
            )}

            <button
              type="button"
              onClick={() => setExtras((v) => !v)}
              style={{ minHeight: TAP + 6 }}
              className={`w-full mt-3 ${extras ? "mb-2" : ""} flex items-center justify-between rounded-2xl px-4 text-left ${m.surface}`}
            >
              <span className={`text-[15px] font-semibold ${m.title}`}>A discount, a signature, how they paid</span>
              <ChevronRight className={`w-5 h-5 shrink-0 transition-transform ${extras ? "rotate-90" : ""} ${m.muted}`} />
            </button>

            {extras && (
              <div className={`rounded-2xl p-4 flex flex-col gap-4 ${m.surface}`}>
                <div>
                  <label className={`block text-sm font-medium mb-1.5 ${m.title}`}>Discount</label>
                  <input
                    inputMode="numeric"
                    value={discount || ""}
                    onChange={(e) => setDiscount(Number(String(e.target.value).replace(/[^0-9]/g, "")) || 0)}
                    placeholder="0"
                    style={{ minHeight: TAP }}
                    className={`w-full rounded-xl px-4 text-[15px] tabular-nums outline-none ${t.inputBg}`}
                  />
                </div>
                <div>
                  <span className={`block text-sm font-medium mb-1.5 ${m.title}`}>How they paid</span>
                  <div className="flex flex-wrap gap-2">
                    {PAYMENT_METHODS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPayment(p)}
                        style={{ minHeight: TAP }}
                        className={`px-4 rounded-full text-[13px] font-semibold ${
                          payment === p
                            ? m.dark ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"
                            : `${m.sunk} ${m.body}`
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <SignatureField value={signature} onChange={setSignature} />
              </div>
            )}
          </div>

          <div
            className={`shrink-0 px-4 pt-3 border-t ${m.hairline} ${m.dark ? "bg-neutral-950" : "bg-neutral-100"}`}
            style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
          >
            <button
              type="button"
              onClick={finish}
              disabled={!ready}
              style={{ minHeight: 54, background: ready ? ACCENT : undefined, boxShadow: ready ? ACCENT_SHADOW : undefined }}
              className={`w-full rounded-2xl text-[16px] font-semibold text-white disabled:opacity-40 active:scale-[0.99] transition ${
                ready ? "" : m.dark ? "bg-neutral-800" : "bg-neutral-400"
              }`}
            >
              {isEdit
                ? "Save the changes"
                : how === "part" && amountPaid <= 0
                  ? "Key in what they are paying"
                  : amountPaid <= 0
                    ? "Save it, nothing paid yet"
                    : amountPaid >= total
                      ? `Take ${money(total, settings)}`
                      : `Take ${money(amountPaid, settings)} now`}
            </button>
          </div>
        </>
      )}

      {clash ? (
        <SamePhoneModal
          clash={clash}
          onPick={(how) => { setClash(null); finishWith(how); }}
          onClose={() => setClash(null)}
        />
      ) : null}
    </div>
  );
}

function CartLine({ item, first, onBump, onSerial, showSerials }) {
  const m = useMobileTokens();
  const t = useThemeTokens();
  const { settings } = useSettings();
  const slots = serialSlots(item.imeis, item.qty);

  return (
    <div className={first ? "" : `border-t ${m.hairline}`}>
      <div className="px-4 py-3">
        {/* The name gets the width. A stepper and two amounts beside it left
            "Samsung A14 scr..." on a 412px phone, and the name is the one
            thing on the row a shop reads to check it rang up the right
            item. */}
        <p className={`text-[15px] font-semibold leading-snug ${m.title}`}>{item.name}</p>
        <div className="flex items-center gap-3 mt-1.5">
          <span className={`text-[13px] tabular-nums ${m.muted}`}>
            {money(item.price, settings)} each{!item.fromInventory && " \u00b7 one-off"}
          </span>
          <span className="flex-1" />
          <div className={`flex items-center rounded-full ${m.sunk}`}>
            <button type="button" aria-label="One fewer" onClick={() => onBump(-1)} style={{ minWidth: TAP, minHeight: TAP }} className={`grid place-items-center ${m.body}`}>
              {item.qty === 1 ? <Trash2 className="w-[18px] h-[18px]" /> : <Minus className="w-[18px] h-[18px]" />}
            </button>
            <span className={`w-7 text-center text-[15px] font-semibold tabular-nums ${m.title}`}>{item.qty}</span>
            <button type="button" aria-label="One more" onClick={() => onBump(1)} style={{ minWidth: TAP, minHeight: TAP }} className={`grid place-items-center ${m.body}`}>
              <Plus className="w-[18px] h-[18px]" />
            </button>
          </div>
          <span className={`text-[15px] font-semibold tabular-nums ${m.title}`}>
            {money(item.price * item.qty, settings)}
          </span>
        </div>
        {showSerials && (
          <div className="flex flex-col gap-2 mt-3">
            {slots.map((v, i) => (
              <input
                key={i}
                value={v}
                onChange={(e) => onSerial(i, e.target.value)}
                placeholder={item.qty > 1 ? `Serial for unit ${i + 1} of ${item.qty}` : "Serial or IMEI"}
                style={{ minHeight: TAP }}
                className={`w-full rounded-xl px-3 text-sm outline-none ${t.inputBg}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** The number pad. A shop keys an amount standing up, with one thumb. */
function Keypad({ value, onChange, settings, max, m }) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "del"];
  const press = (k) => {
    if (k === "del") return onChange(value.slice(0, -1));
    const next = (value + k).replace(/^0+(?=\d)/, "");
    if (next.length > 12) return;
    onChange(next);
  };
  return (
    <div className="mt-3">
      <div className={`rounded-2xl px-4 py-3 mb-2 flex items-baseline justify-between ${m.surface}`}>
        <span className={`text-sm ${m.muted}`}>They are paying</span>
        <span className={`text-[26px] font-bold tabular-nums ${m.title}`}>{money(Number(value) || 0, settings)}</span>
      </div>
      {Number(value) > max && (
        <p className="text-[13px] text-amber-500 mb-2">That is more than the sale comes to. It will be recorded as paid in full.</p>
      )}
      <div className="grid grid-cols-3 gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            aria-label={k === "del" ? "Delete a digit" : k}
            style={{ minHeight: 54 }}
            className={`rounded-2xl text-[20px] font-semibold tabular-nums grid place-items-center active:scale-[0.97] transition ${m.surface} ${m.title}`}
          >
            {k === "del" ? <Delete className="w-5 h-5" strokeWidth={1.8} /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}

function PickPane({ inventory, cart, availableStock, onAdd, onOneOff }) {
  const m = useMobileTokens();
  const t = useThemeTokens();
  const { settings } = useSettings();
  const [q, setQ] = useState("");
  const [oneOff, setOneOff] = useState(null); // null | {name, price, qty}
  const box = useRef(null);
  useEffect(() => { box.current?.focus(); }, []);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return inventory;
    return inventory.filter((p) => p.name.toLowerCase().includes(s) || p.sku?.toLowerCase().includes(s));
  }, [inventory, q]);

  if (oneOff) {
    return (
      <div className="flex-1 overflow-y-auto px-4 pb-6">
        <p className={`text-sm mb-4 ${m.muted}`}>Something you do not keep on the shelf. It goes on the receipt, and nothing comes off your stock.</p>
        <div className={`rounded-2xl p-4 flex flex-col gap-3 ${m.surface}`}>
          <input
            autoFocus
            value={oneOff.name}
            onChange={(e) => setOneOff({ ...oneOff, name: e.target.value })}
            placeholder="What is it?"
            style={{ minHeight: TAP }}
            className={`w-full rounded-xl px-4 text-[15px] outline-none ${t.inputBg}`}
          />
          <div className="flex gap-3">
            <input
              inputMode="numeric"
              value={oneOff.price}
              onChange={(e) => setOneOff({ ...oneOff, price: e.target.value.replace(/[^0-9]/g, "") })}
              placeholder="Price"
              style={{ minHeight: TAP }}
              className={`flex-1 rounded-xl px-4 text-[15px] tabular-nums outline-none ${t.inputBg}`}
            />
            <input
              inputMode="numeric"
              value={oneOff.qty}
              onChange={(e) => setOneOff({ ...oneOff, qty: e.target.value.replace(/[^0-9]/g, "") })}
              placeholder="How many"
              style={{ minHeight: TAP }}
              className={`w-28 rounded-xl px-4 text-[15px] tabular-nums outline-none ${t.inputBg}`}
            />
          </div>
        </div>
        <button
          type="button"
          disabled={!oneOff.name || !oneOff.price}
          onClick={() => onOneOff({ name: oneOff.name, price: oneOff.price, qty: oneOff.qty || 1 })}
          style={{ minHeight: 54, background: oneOff.name && oneOff.price ? ACCENT : undefined, boxShadow: oneOff.name && oneOff.price ? ACCENT_SHADOW : undefined }}
          className={`w-full mt-4 rounded-2xl text-[16px] font-semibold text-white disabled:opacity-40 ${
            oneOff.name && oneOff.price ? "" : m.dark ? "bg-neutral-800" : "bg-neutral-400"
          }`}
        >
          Put it on the sale
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-4 pb-2">
        <div className={`flex items-center gap-2.5 rounded-2xl px-4 ${m.sunk}`} style={{ minHeight: TAP + 4 }}>
          <Search className={`w-[18px] h-[18px] shrink-0 ${m.muted}`} />
          <input
            ref={box}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search your stock"
            className={`flex-1 min-w-0 self-stretch bg-transparent outline-none text-[15px] ${m.title}`}
          />
        </div>
      </div>
      <div className="px-4">
        {shown.length === 0 ? (
          <p className={`text-center text-sm py-10 ${m.muted}`}>Nothing in your stock matches that.</p>
        ) : (
          <div className={`rounded-2xl overflow-hidden ${m.surface}`}>
            {shown.map((p, i) => {
              const inCart = cart.find((c) => c.productId === p.id)?.qty || 0;
              const left = availableStock(p.id) - inCart;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={left <= 0}
                  onClick={() => onAdd(p)}
                  style={{ minHeight: 60 }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left disabled:opacity-40 ${i === 0 ? "" : `border-t ${m.hairline}`}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] font-semibold truncate ${m.title}`}>{p.name}</span>
                    <span className={`block text-[13px] tabular-nums ${m.muted}`}>
                      {money(p.price, settings)} · {left > 0 ? `${left} left` : "none left"}
                    </span>
                  </span>
                  {inCart > 0 && (
                    <span className="shrink-0 inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-500">
                      <Check className="w-4 h-4" /> {inCart}
                    </span>
                  )}
                  <Plus className={`w-5 h-5 shrink-0 ${m.muted}`} />
                </button>
              );
            })}
          </div>
        )}
        <button
          type="button"
          onClick={() => setOneOff({ name: q, price: "", qty: "1" })}
          style={{ minHeight: TAP + 6 }}
          className={`w-full my-3 rounded-2xl border border-dashed text-[15px] font-semibold ${
            m.dark ? "border-white/15 text-neutral-300" : "border-neutral-300 text-neutral-600"
          }`}
        >
          Not in my stock
        </button>
      </div>
    </div>
  );
}

function WhoPane({ name, phone, email, address, setName, setPhone, setEmail, setAddress, onDone }) {
  const m = useMobileTokens();
  const t = useThemeTokens();
  const [q, setQ] = useState("");
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return db.getCustomers().filter((c) => c.name.toLowerCase().includes(s) || (c.phone || "").includes(s)).slice(0, 8);
  }, [q]);

  const field = `w-full rounded-xl px-4 text-[15px] outline-none ${t.inputBg}`;

  return (
    <div className="flex-1 overflow-y-auto px-4 pb-6 flex flex-col">
      <p className={`text-sm mb-3 ${m.muted}`}>Leave it blank for a walk-in. A name and a number mean you can chase the balance and send the receipt.</p>
      <div className={`flex items-center gap-2.5 rounded-2xl px-4 mb-3 ${m.sunk}`} style={{ minHeight: TAP + 4 }}>
        <Search className={`w-[18px] h-[18px] shrink-0 ${m.muted}`} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search the customers you have"
          className={`flex-1 min-w-0 self-stretch bg-transparent outline-none text-[15px] ${m.title}`}
        />
      </div>
      {matches.length > 0 && (
        <div className={`rounded-2xl overflow-hidden mb-3 ${m.surface}`}>
          {matches.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setName(c.name); setPhone(c.phone || ""); setEmail(c.email || ""); setAddress(c.address || "");
                setQ(""); onDone();
              }}
              style={{ minHeight: 56 }}
              className={`w-full px-4 text-left ${i === 0 ? "" : `border-t ${m.hairline}`}`}
            >
              <span className={`block text-[15px] font-semibold ${m.title}`}>{c.name}</span>
              <span className={`block text-[13px] tabular-nums ${m.muted}`}>{c.phone || "no number"}</span>
            </button>
          ))}
        </div>
      )}
      <div className={`rounded-2xl p-4 flex flex-col gap-3 ${m.surface}`}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" style={{ minHeight: TAP }} className={field} />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="Phone" style={{ minHeight: TAP }} className={field} />
        <input value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" placeholder="Email (optional)" style={{ minHeight: TAP }} className={field} />
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address (optional)" style={{ minHeight: TAP }} className={field} />
      </div>
      <button
        type="button"
        onClick={onDone}
        style={{ minHeight: 54, background: ACCENT, boxShadow: ACCENT_SHADOW }}
        className="w-full mt-4 rounded-2xl text-[16px] font-semibold text-white"
      >
        Done
      </button>
    </div>
  );
}
