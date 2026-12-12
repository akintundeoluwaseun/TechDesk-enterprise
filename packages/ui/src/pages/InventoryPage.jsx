import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import MobileStock from "../mobile/MobileStock";
import DeskStock from "../desktop/DeskStock";
import { openRestock } from "../lib/restock";
import ProductModal from "../components/ProductModal";
import SupplierReturnModal from "../components/SupplierReturnModal";
import { useIsPhone } from "../lib/useIsPhone";
import { useAuth } from "../lib/AuthContext";
import { db } from "../lib/db";
import { rowsToCsv, downloadCsv } from "../lib/csv";
import { suggestedReorder, units, valueOf } from "../lib/stock";

export default function InventoryPage() {
  // Which shell this is. Not a CSS class: the two trees would both be
  // in the DOM, with two of every input id and every heading.
  const phone = useIsPhone();
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState(() => db.getInventory());
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [sendingBack, setSendingBack] = useState(false);
  // ?new=1 (from the assistant's quick actions) opens the form straight away,
  // whether or not this page was already showing.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get("new") === "1") {
      setParams({}, { replace: true });
      setEditingProduct(null);
      setShowModal(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);


  function refresh() {
    setProducts(db.getInventory());
  }

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return ["All", ...Array.from(set)];
  }, [products]);

  function handleSaved() {
    setShowModal(false);
    setEditingProduct(null);
    refresh();
  }

  function handleDelete(id) {
    db.deleteInventoryItem(id);
    refresh();
  }

  function handleExportCsv(shown, tab) {
    const shownUnits = shown.reduce((n, p) => n + units(p), 0);
    const shownValue = shown.reduce((n, p) => n + valueOf(p), 0);
    const rows = [
      ["Name", "SKU", "Category", "Price", "Cost Price", "Stock", "Stock Value", "Low Stock Threshold", "Suggested Reorder Qty"],
      ...shown.map((p) => [
        p.name,
        p.sku || "",
        p.category || "",
        p.price,
        p.costPrice || "",
        p.stock,
        valueOf(p),
        p.lowStockThreshold ?? 5,
        suggestedReorder(p),
      ]),
      // The totals the screen shows, so the file answers the same question
      // without the shop having to build the column themselves.
      ["", "", "", "", "", shownUnits, shownValue, "", ""],
    ];
    const filenameTag = tab === "low-stock" ? "restock-list" : "inventory";
    downloadCsv(`techdesk-${filenameTag}-${new Date().toISOString().slice(0, 10)}.csv`, rowsToCsv(rows));
  }

  return (
    <>
      {/* A phone gets its own screen; see mobile/MobileStock.jsx. The
          desktop table below is unchanged -- and it is a table, which is
          why it was scrolling sideways on a phone. */}
      {phone && (
      <MobileStock
        products={products}
        onNew={() => { setEditingProduct(null); setShowModal(true); }}
        onEdit={(product) => { setEditingProduct(product); setShowModal(true); }}
        onDelete={(product) => handleDelete(product.id)}
        canSeeValue={isAdmin}
      />
      )}

    {/* And a desktop gets its own screen too; see desktop/DeskStock.jsx. */}
    {!phone && (
      <DeskStock
        products={products}
        categories={categories}
        canSeeValue={isAdmin}
        onNew={() => { setEditingProduct(null); setShowModal(true); }}
        onEdit={(p) => { setEditingProduct(p); setShowModal(true); }}
        onDelete={(p) => handleDelete(p.id)}
        onRestock={openRestock}
        onSendBack={() => setSendingBack(true)}
        onExport={handleExportCsv}
      />
    )}

      {/* Outside the desktop wrapper: the phone opens these too. */}
      {sendingBack && (
        <SupplierReturnModal
          onClose={() => setSendingBack(false)}
          onDone={() => setProducts(db.getInventory())}
        />
      )}
      {showModal && (
        <ProductModal
          product={editingProduct}
          onClose={() => {
            setShowModal(false);
            setEditingProduct(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}
