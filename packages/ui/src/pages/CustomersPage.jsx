import React, { useMemo, useState } from "react";
import CustomerModal from "../components/CustomerModal";
import { useAuth } from "../lib/AuthContext";
import { customerTotals } from "@techdesk/core";
import { db } from "../lib/db";
import { useIsPhone } from "../lib/useIsPhone";
import MobileCustomers from "../mobile/MobileCustomers";
import DeskCustomers from "../desktop/DeskCustomers";
import { openWhatsApp } from "../lib/share";

export default function CustomersPage() {
  const phone = useIsPhone();
  const { isAdmin } = useAuth();
  const [customers, setCustomers] = useState(() => db.getCustomers());
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);

  // Built once for the whole list, not once per row: a shop with 400
  // customers and 4,000 sales would otherwise walk the sales list 400 times
  // to draw one screen.
  const sales = useMemo(() => db.getSales(), [customers]);
  const repairs = useMemo(() => db.getRepairs(), [customers]);
  const totals = useMemo(() => customerTotals(sales, repairs), [sales, repairs]);

  function refresh() {
    setCustomers(db.getCustomers());
  }

  function handleSaved() {
    setShowModal(false);
    setEditing(null);
    refresh();
  }

  function handleDelete(id) {
    db.saveCustomers(db.getCustomers().filter((c) => c.id !== id));
    refresh();
  }

  return (
    <>
      {/* A phone gets its own screen; see mobile/MobileCustomers.jsx. */}
      {phone && (
        <MobileCustomers
          customers={customers}
          totals={totals}
          canSeeMoney={isAdmin}
          onNew={() => { setEditing(null); setShowModal(true); }}
          onEdit={(c) => { setEditing(c); setShowModal(true); }}
          onDelete={handleDelete}
        />
      )}

    {/* And a desktop gets its own screen too; see desktop/DeskCustomers.jsx. */}
    {!phone && (
      <DeskCustomers
        customers={customers}
        totals={totals}
        sales={sales}
        repairs={repairs}
        canSeeMoney={isAdmin}
        onNew={() => { setEditing(null); setShowModal(true); }}
        onEdit={(c) => { setEditing(c); setShowModal(true); }}
        onDelete={handleDelete}
        onMessage={(c) => openWhatsApp(c.phone, `Hello ${c.name || ""}`.trim())}
      />
    )}

      {/* Outside the desktop branch: a phone opens the same modal. */}
      {showModal && (
        <CustomerModal
          customer={editing}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}
