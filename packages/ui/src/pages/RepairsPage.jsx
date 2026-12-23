import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import MobileRepairs from "../mobile/MobileRepairs";
import DeskRepairs from "../desktop/DeskRepairs";
import NewRepairModal from "../components/NewRepairModal";
import { useIsPhone } from "../lib/useIsPhone";
import { useSettings } from "../lib/SettingsContext";
import { db } from "../lib/db";
import { money } from "../lib/currency";
import { toast } from "../lib/toast";
import { requestTour, ticketDownloaded } from "../lib/setupTours";
import { useAuth } from "../lib/AuthContext";
import { repairPaymentStatus } from "@techdesk/core";
import { generateRepairTicketPdf, generateBlankRepairFormPdf, sendRepairTicketOnWhatsApp } from "../lib/generateRepairPdf";
import { IS_ANDROID_APP } from "../lib/platform";

// What the ticket button does, said accurately for the shell it is in.
//
// Android's WebView has no PDF viewer and no print service a web page can
// reach, so the ticket goes to the system sheet -- which is where the
// printer, WhatsApp and Files all are. That is the only route there is, but
// a button labelled "Print" that opens a share sheet reads as a bug, so it
// says what will actually happen.
const TICKET_ACTION = IS_ANDROID_APP ? "Print or send the ticket" : "Print";
import { repairMessage } from "../lib/share";

const STATUSES = ["received", "in progress", "awaiting parts", "completed", "delivered"];
const PAYMENTS = ["Unpaid", "Paid", "Partial"];

export default function RepairsPage() {
  // Which shell this is. Not a CSS class: the two trees would both be
  // in the DOM, with two of every input id and every heading.
  const phone = useIsPhone();
  const { settings } = useSettings();
  const labels = settings.labels;
  const [showModal, setShowModal] = useState(false);
  const [repairs, setRepairs] = useState(() => db.getRepairs());
  // ?new=1 (from the assistant's quick actions) opens the form straight away,
  // whether or not this page was already showing.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get("new") === "1") {
      setParams({}, { replace: true });
      setShowModal(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const { isAdmin } = useAuth();

  function refresh() {
    setRepairs(db.getRepairs());
  }

  function handleCompleted(saved) {
    setShowModal(false);
    refresh();
    if (saved) {
      toast({ title: `${labels.ticketSingular} booked in`, message: [saved.ticket, saved.device].filter(Boolean).join(" \u00b7 "), celebrate: true });
      // The first time, show where the ticket is and why it's worth printing.
      // Once one has ever been downloaded, never again.
      if (!ticketDownloaded()) {
        setTimeout(() => requestTour("repair-ticket", { repairId: saved.id, ticketLabel: `${(labels.ticketSingular || "Repair").toLowerCase()} ticket` }), 900);
      }
    }
  }

  function updateField(id, field, value) {
    db.updateRepair(id, { [field]: value });
    refresh();
  }

  /**
   * The payment dropdown, which has to move the money with the word -- the
   * pill beside it is worked out from the amount now (repairPaymentStatus),
   * so writing only the word would leave a control that visibly does nothing.
   * Same bargain as the sales list: "Paid" fills the amount to the bill,
   * "Unpaid" empties it, "Partial" leaves whatever is there, because only the
   * shop knows how much of it came in.
   */
  function updatePaymentStatus(repair, value) {
    const patch = { paymentStatus: value };
    if (value === "Paid") patch.amountPaid = repairTotal(repair);
    else if (value === "Unpaid") patch.amountPaid = 0;
    db.updateRepair(repair.id, patch);
    refresh();
  }

  function handleDelete(id) {
    const gone = repairs.find((r) => r.id === id);
    db.deleteRepair(id);
    refresh();
    toast({ title: `${labels.ticketSingular} deleted`, message: gone?.ticket, tone: "danger" });
  }

  // The ticket itself, in the customer's chat, on Android; the text
  // message everywhere else. See sendInvoiceOnWhatsApp.
  function sendWhatsApp(repair) {
    sendRepairTicketOnWhatsApp(repair, repairMessage(repair, settings));
  }


  return (
    <>
      {/* A phone gets its own screen; see mobile/MobileRepairs.jsx. The
          desktop page below is unchanged. */}
      {phone && (
      <MobileRepairs
        repairs={repairs}
        labels={labels}
        statuses={STATUSES}
        onNew={() => setShowModal(true)}
        onBlankTicket={() => generateBlankRepairFormPdf()}
        onSetStatus={(repair, value) => updateField(repair.id, "status", value)}
        onWhatsApp={sendWhatsApp}
        onDelete={(repair) => handleDelete(repair.id)}
      />
      )}

    {/* And a desktop gets its own screen too; see desktop/DeskRepairs.jsx. */}
    {!phone && (
      <DeskRepairs
        repairs={repairs}
        labels={labels}
        statuses={STATUSES}
        payments={PAYMENTS}
        showOwed={isAdmin}
        onNew={() => setShowModal(true)}
        onBlankTicket={() => generateBlankRepairFormPdf()}
        ticketAction={TICKET_ACTION}
        onTicket={(r) => generateRepairTicketPdf(r)}
        onWhatsApp={sendWhatsApp}
        onDelete={(r) => handleDelete(r.id)}
        onSetStatus={(r, value) => updateField(r.id, "status", value)}
        onSetPayment={updatePaymentStatus}
        onSetField={(r, field, value) => updateField(r.id, field, value)}
      />
    )}

      {/* Outside the desktop wrapper: the phone opens this too. */}
      {showModal && <NewRepairModal onClose={() => setShowModal(false)} onCompleted={handleCompleted} />}
    </>
  );
}
