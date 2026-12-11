import React, { useState } from "react";
import { X } from "lucide-react";
import { useThemeTokens } from "../lib/ThemeContext";
import { useAuth } from "../lib/AuthContext";
import { useSettings } from "../lib/SettingsContext";
import { db } from "../lib/db";
import { currencySymbol } from "../lib/currency";
import { useCloseOnBack } from "../lib/useCloseOnBack";
import MoneyInput from "./MoneyInput";

export default function ProductModal({ product, onClose, onSaved }) {
  const t = useThemeTokens();
  useCloseOnBack(true, onClose);
  const { isAdmin, user: authUser } = useAuth();
  const { settings } = useSettings();
  const categories = settings.categories;
  const isEdit = !!product;
  const [name, setName] = useState(product?.name || "");
  const [sku, setSku] = useState(product?.sku || "");
  const [category, setCategory] = useState(product?.category || categories[0] || "Other");
  const [price, setPrice] = useState(product?.price ?? "");
  const [costPrice, setCostPrice] = useState(product?.costPrice ?? "");
  const losingMoney =
    price !== "" && costPrice !== "" && Number(costPrice) > Number(price);
  const [stock, setStock] = useState(product?.stock ?? "0");
  const [lowStockThreshold, setLowStockThreshold] = useState(product?.lowStockThreshold ?? "5");
  const [description, setDescription] = useState(product?.description || "");

  function handleSave() {
    if (!name || price === "" || stock === "") return;
    const payload = {
      name,
      sku,
      category,
      price: Number(price) || 0,
      costPrice: Number(costPrice) || 0,
      stock: Number(stock) || 0,
      lowStockThreshold: Number(lowStockThreshold) || 0,
      description,
    };
    if (isEdit) {
      db.updateInventoryItem(product.id, payload);
    } else {
      const record = db.addInventoryItem(payload);
      db.logActivity({ type: "inventory", message: `Product "${record.name}" added to inventory`, refId: record.id, actor: authUser?.name });
    }
    onSaved?.();
  }

  return (
    <div
      // On a phone this is a sheet: up from the bottom edge, full width,
      // top corners rounded. A centred card with a 24px gutter all round
      // is a desktop dialogue, and at 390px it spends a seventh of the
      // screen on margin.
      className="td-overlay fixed inset-0 z-50 flex items-end md:items-start justify-center bg-black/60 p-0 md:p-6 overflow-y-auto"
    >
      <div className={`w-full max-w-lg rounded-t-[28px] md:rounded-2xl mt-0 md:mt-10 mb-0 md:mb-10 max-h-[94vh] md:max-h-none overflow-y-auto md:overflow-visible p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-6 ${t.cardBg}`}>
        <div className="flex items-center justify-between mb-5">
          <h2 className={`text-xl font-bold ${t.textPrimary}`}>{isEdit ? "Edit Product" : "Add Product"}</h2>
          <button onClick={onClose} className={t.textMuted}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4">
          <label className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>
            Product Name <span className="text-red-500">*</span>
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none ${t.inputBg}`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>SKU</label>
            <input
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="e.g. LAP-001"
              className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none ${t.inputBg}`}
            />
          </div>
          <div>
            <label className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none ${t.inputBg}`}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>
              Selling Price ({currencySymbol(settings)}) <span className="text-red-500">*</span>
            </label>
            <MoneyInput
              value={price}
              onChange={setPrice}
              className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none ${t.inputBg}`}
            />
          </div>
          {isAdmin && (
            <div>
              <label className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>Cost Price ({currencySymbol(settings)})</label>
              <MoneyInput
                value={costPrice}
                onChange={setCostPrice}
                className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none ${t.inputBg}`}
              />
              {/* Said here rather than discovered in the report: a cost above
                  the selling price is what makes profit come out negative,
                  and the usual cause is the two figures typed the wrong way
                  round. */}
              {losingMoney ? (
                <div className="text-xs mt-1.5 text-red-500">
                  You'd lose {currencySymbol(settings)}
                  {(Number(costPrice) - Number(price)).toLocaleString()} on each one. Did the two
                  prices swap places?
                </div>
              ) : (
                <div className={`text-xs mt-1.5 ${t.textMuted}`}>What you paid for it, not what you sell it for.</div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>
              Stock Quantity <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none ${t.inputBg}`}
            />
          </div>
          <div>
            <label className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>Low Stock Threshold</label>
            <input
              type="number"
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none ${t.inputBg}`}
            />
          </div>
        </div>

        <div className="mb-6">
          <label className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none resize-none ${t.inputBg}`}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className={`flex-1 py-3 rounded-xl font-semibold text-sm ${t.pillBg}`}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className={`flex-1 py-3 rounded-xl font-semibold text-sm ${
              t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"
            }`}
          >
            {isEdit ? "Save Changes" : "Add Product"}
          </button>
        </div>
      </div>
    </div>
  );
}
