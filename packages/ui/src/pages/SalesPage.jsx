import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MessageCircle, Printer, FileText, Receipt } from "lucide-react";
import NewSaleModal from "../components/NewSaleModal";
import MobileNewSale from "../mobile/MobileNewSale";
import PrintSizeModal from "../components/PrintSizeModal";
import ReturnModal from "../components/ReturnModal";
import { useThemeTokens } from "../lib/ThemeContext";
import { useIsPhone } from "../lib/useIsPhone";
import { useAuth } from "../lib/AuthContext";
import { useSettings } from "../lib/SettingsContext";
import { db } from "../lib/db";
import { visibleSales, salePaymentStatus, saleOwed } from "@techdesk/core";
import UnpaidReceiptModal from "../components/UnpaidReceiptModal";
import MobileSales from "../mobile/MobileSales";
import DeskSales from "../desktop/DeskSales";
import { generateInvoicePdf, sendInvoiceOnWhatsApp } from "../lib/generateInvoicePdf";
import { generateThermalReceiptPdf } from "../lib/generateThermalReceipt";
import { saleMessage } from "../lib/share";
import { LockedButton } from "../components/UpgradeLock";
import PdfSaveButton from "../components/PdfSaveButton";
import PrintButton from "../components/PrintButton";
import { money } from "../lib/currency";
import { toast } from "../lib/toast";
import { requestTour, wantsSaleSetup, markSaleSetupDone } from "../lib/setupTours";

const PAYMENT_STATUSES = ["Paid", "Pending", "Partial"];
const PAYMENT_METHODS = ["Cash", "Bank Transfer", "POS", "Transfer + Cash"];

export default function SalesPage() {
  const t = useThemeTokens();
  // Which shell this is. Not a CSS class: the two trees would both be
  // in the DOM, with two of every input id and every heading.
  const phone = useIsPhone();
  const { user, isAdmin } = useAuth();
  const { settings } = useSettings();
  const [showModal, setShowModal] = useState(false);

  // The first sale on a shop with no name or signature on its receipts yet
  // goes by Settings first -- once. The tour brings them back here with
  // ?new=1, and the sale they were starting opens.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get("new") === "1") {
      setParams({}, { replace: true });
      setShowModal(true);
    }
    // On params, not just on mount: the assistant's "New sale" can arrive
    // while this page is already open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  function startSale() {
    setEditingSale(null);
    if (wantsSaleSetup(settings)) {
      markSaleSetupDone();
      requestTour("sale-setup");
      return;
    }
    setShowModal(true);
  }
  // The sale waiting on a paper size, or null. Print asks rather than
  // assuming A4: a counter with a thermal roll wants the other one.
  const [printing, setPrinting] = useState(null);
  // { sale, action, run } -- the receipt waiting on "is this really settled?"
  const [unpaid, setUnpaid] = useState(null);
  const [editingSale, setEditingSale] = useState(null);
  const [sales, setSales] = useState(() => db.getSales());
  const [returning, setReturning] = useState(null);

  // A day's worth, for anyone but the owner -- see visibleSales for why.
  const visible = visibleSales(sales, { isAdmin });
  const hiddenCount = sales.length - visible.length;

  function refresh() {
    setSales(db.getSales());
  }

  function handleCompleted(saved) {
    const wasEdit = Boolean(editingSale);
    setShowModal(false);
    setEditingSale(null);
    refresh();
    if (!saved) return;
    // A new sale is the moment the app exists for -- it gets confetti. An
    // edit is housekeeping, and gets a plain confirmation.
    toast(
      wasEdit
        ? { title: "Sale updated", message: saved.invoice }
        : { title: "Sale saved", message: `${saved.invoice} \u00b7 ${money(Number(saved.total), settings)}`, celebrate: true }
    );
  }

  /**
   * Every way a receipt leaves the shop goes through here first.
   *
   * Print, Save A4, Save 58mm and WhatsApp are four buttons but one act: the
   * customer ends up holding the shop's word that the sale is settled. So the
   * check belongs on the act, not on the one button that happens to say
   * "Print" -- guarding that one and leaving the other three open would just
   * teach a shop to use the other three.
   *
   * Paid sales are untouched. This is the overwhelming majority of receipts,
   * and a confirm on every single one is the fastest way to train a shop to
   * dismiss it without reading.
   */
  function withPaidCheck(sale, action, run) {
    if (salePaymentStatus(sale) === "Paid") return run();
    setUnpaid({ sale, action, run });
  }

  function updateStatus(id, field, value) {
    db.updateSale(id, { [field]: value });
    refresh();
  }

  /**
   * The payment dropdown, which now has to move the money as well as the word.
   *
   * The badge beside it reads the amount (salePaymentStatus), so writing only
   * the word would be a control that visibly does nothing: pick "Paid" on a
   * sale with nothing recorded and the badge says Paid -- that case is kept,
   * it is how a shop records "settled, but not in cash" -- but pick "Pending"
   * on a sale already paid in full and the badge would snap straight back.
   *
   * So the choice writes the amount it implies. "Paid" fills it to the total,
   * "Pending" empties it. "Partial" leaves whatever is there alone: the shop
   * is saying some of it came in, and only they know how much.
   */
  function updatePaymentStatus(sale, value) {
    const total = Number(sale.total) || 0;
    const patch = { paymentStatus: value };
    if (value === "Paid") patch.amountPaid = total;
    else if (value === "Pending") patch.amountPaid = 0;
    db.updateSale(sale.id, patch);
    refresh();
  }

  function handleDelete(sale) {
    db.deleteSale(sale.id);
    db.logActivity({
      type: "sale",
      message: `Sale ${sale.invoice} deleted (${sale.customerName || "Walk-in"}, ${money(Number(sale.total), settings)})`,
      refId: sale.id,
      actor: user?.name,
    });
    refresh();
    toast({ title: "Sale deleted", message: sale.invoice, tone: "danger" });
  }

  // Android gets the receipt itself, in the customer's own chat, with one
  // tap left to send it. Everywhere else -- and on a phone with no WhatsApp
  // -- it stays the text message it has always been, so nobody loses a way
  // of sending that worked yesterday.
  function sendWhatsApp(sale) {
    sendInvoiceOnWhatsApp(sale, saleMessage(sale, settings));
  }


  // The four receipt controls, as rows in the phone's sheet. They are the
  // same components the desktop card uses -- the plan gate, the print
  // dialogue and the unpaid-receipt check all have to keep working -- so
  // only the class changes, not the behaviour.
  const sheetRow = `w-full flex items-center gap-3.5 px-4 min-h-[52px] rounded-[16px] text-[15px] font-medium text-left ${
    t.dark ? "text-neutral-200 bg-neutral-800 border border-white/[0.06]" : "text-neutral-800 bg-neutral-50 border border-neutral-200"
  }`;
  function mobileReceiptActions(sale) {
    return (
      <>
        <LockedButton
          feature="receiptShare"
          title="WhatsApp"
          onClick={() => withPaidCheck(sale, "send", () => sendWhatsApp(sale))}
          className={sheetRow}
        >
          <MessageCircle className="w-[21px] h-[21px] shrink-0" /> Send on WhatsApp
        </LockedButton>
        <PrintButton onPrint={() => withPaidCheck(sale, "print", () => setPrinting(sale))} className={sheetRow}>
          <Printer className="w-[21px] h-[21px] shrink-0" /> Print the receipt
        </PrintButton>
        <PdfSaveButton
          title="Save A4"
          onSave={() => withPaidCheck(sale, "print", () => generateInvoicePdf(sale))}
          className={sheetRow}
        >
          <FileText className="w-[21px] h-[21px] shrink-0" /> Save as A4
        </PdfSaveButton>
        <PdfSaveButton
          title="Save 58mm"
          onSave={() => withPaidCheck(sale, "print", () => generateThermalReceiptPdf(sale))}
          className={sheetRow}
        >
          <Receipt className="w-[21px] h-[21px] shrink-0" /> Save for the 58mm printer
        </PdfSaveButton>
      </>
    );
  }

  // The same four receipt controls as the phone sheet, in the desktop's
  // own button shape. Same components, so the plan gate, the print
  // dialogue and the unpaid-receipt check all keep working.
  function deskReceiptActions(sale) {
    const cls = `inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[13px] font-medium ${
      t.dark ? "text-neutral-200 bg-white/[0.05] hover:bg-white/[0.09]" : "text-neutral-700 bg-neutral-100 hover:bg-neutral-200"
    }`;
    return (
      <>
        <LockedButton
          feature="receiptShare"
          title="WhatsApp"
          onClick={() => withPaidCheck(sale, "send", () => sendWhatsApp(sale))}
          className={cls}
        >
          <MessageCircle className="w-[15px] h-[15px] shrink-0" /> WhatsApp
        </LockedButton>
        <PrintButton onPrint={() => withPaidCheck(sale, "print", () => setPrinting(sale))} className={cls}>
          <Printer className="w-[15px] h-[15px] shrink-0" /> Print
        </PrintButton>
        <PdfSaveButton title="Save A4" onSave={() => withPaidCheck(sale, "print", () => generateInvoicePdf(sale))} className={cls}>
          <FileText className="w-[15px] h-[15px] shrink-0" /> A4
        </PdfSaveButton>
        <PdfSaveButton title="Save 58mm" onSave={() => withPaidCheck(sale, "print", () => generateThermalReceiptPdf(sale))} className={cls}>
          <Receipt className="w-[15px] h-[15px] shrink-0" /> 58mm
        </PdfSaveButton>
      </>
    );
  }

  return (
    <>
      {/* A phone gets its own screen; see mobile/MobileSales.jsx. The
          desktop page below is unchanged -- same cards, same controls --
          it simply stops being what a phone is shown. */}
      {phone && (
      <MobileSales
        // What this user may see, not every sale on the device: a worker
        // gets the day, the owner gets the lot. Handing the phone screen
        // the raw list would have quietly undone visibleSales.
        sales={visible}
        hiddenCount={hiddenCount}
        statuses={PAYMENT_STATUSES}
        onNew={startSale}
        onEdit={(sale) => { setEditingSale(sale); setShowModal(true); }}
        onReturn={(sale) => setReturning(sale)}
        onDelete={handleDelete}
        onSetStatus={updatePaymentStatus}
        renderActions={mobileReceiptActions}
      />
      )}

    {/* And a desktop gets its own screen too; see desktop/DeskSales.jsx.
        What was here was the phone's layout on a wide monitor: one column
        of cards down the middle of a 1440px window, every card carrying
        two dropdowns and seven buttons, with three hundred pixels of
        empty grey either side. */}
    {!phone && (
      <DeskSales
        sales={visible}
        hiddenCount={hiddenCount}
        statuses={PAYMENT_STATUSES}
        methods={PAYMENT_METHODS}
        onNew={startSale}
        onEdit={(sale) => { setEditingSale(sale); setShowModal(true); }}
        onReturn={(sale) => setReturning(sale)}
        onDelete={handleDelete}
        onSetStatus={updatePaymentStatus}
        onSetMethod={(sale, method) => updateStatus(sale.id, "paymentMethod", method)}
        renderActions={deskReceiptActions}
      />
    )}

      {/* The modals live outside the desktop wrapper: a phone opens every
          one of them too, and inside a `hidden md:block` they would simply
          never render. */}
      {returning && (
        <ReturnModal
          sale={returning}
          onClose={() => setReturning(null)}
          onDone={() => setSales(db.getSales())}
        />
      )}
      {unpaid && (
        <UnpaidReceiptModal
          status={salePaymentStatus(unpaid.sale)}
          owed={saleOwed(unpaid.sale)}
          action={unpaid.action}
          onClose={() => setUnpaid(null)}
          onConfirm={() => {
            const go = unpaid.run;
            setUnpaid(null);
            go();
          }}
        />
      )}
      {printing && (
        <PrintSizeModal
          title={`Print ${printing.invoice || "receipt"}`}
          onClose={() => setPrinting(null)}
          onPick={(size) => {
            const sale = printing;
            setPrinting(null);
            if (size === "58mm") generateThermalReceiptPdf(sale, { print: true });
            else generateInvoicePdf(sale, { print: true });
          }}
        />
      )}

      {/* The one thing a shop does twenty times a day gets the whole phone,
          as a two-pane screen with a number pad, rather than the desk's
          dialogue reflowed into a column eight screens long. Both write the
          sale through the same saveSale(), so they cannot disagree about
          stock, cost price or the paid badge. */}
      {showModal &&
        (phone ? (
          <MobileNewSale
            sale={editingSale}
            onClose={() => {
              setShowModal(false);
              setEditingSale(null);
            }}
            onCompleted={handleCompleted}
          />
        ) : (
          <NewSaleModal
            sale={editingSale}
            onClose={() => {
              setShowModal(false);
              setEditingSale(null);
            }}
            onCompleted={handleCompleted}
          />
        ))}
    </>
  );
}
