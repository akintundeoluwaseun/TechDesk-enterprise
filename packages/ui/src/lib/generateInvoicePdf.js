// Delivering the A4 receipt.
//
// Core draws it and hands back the document; this decides where it goes --
// the device's PDF viewer when the shop pressed Print, the file system when
// they pressed Save. That split is why core's receipt tests need no browser.
import { buildInvoicePdf, receiptFilename } from "@techdesk/core";
import { savePdf, printPdf, freePrintGate } from "./saveFile";
import { sendReceiptOnWhatsApp } from "./share";

/**
 * The A4 receipt, in the customer's WhatsApp chat.
 *
 * Gated as a print, not as a PDF save. On a phone "Print" already ends in
 * the share sheet -- Android has no printer -- so a shop that can print a
 * receipt today can send one today, and the free plan's ten a month and its
 * stamp are the only cost. Charging this to the paid PDF allowance instead
 * would quietly take away something free shops already have.
 */
export function sendInvoiceOnWhatsApp(sale, message) {
  return sendReceiptOnWhatsApp(buildInvoicePdf(sale), receiptFilename(sale.customerName, sale.invoice), {
    phone: sale.customerPhone,
    message,
    gate: freePrintGate,
  });
}

export function generateInvoicePdf(sale, { autoOpen = true, print = false } = {}) {
  const doc = buildInvoicePdf(sale);
  if (autoOpen) {
    const filename = receiptFilename(sale.customerName, sale.invoice);
    // print: straight to whatever views PDFs here, so nothing has to be
    // fished back out of Downloads to be shown to the customer.
    if (print) printPdf(doc, filename);
    else savePdf(doc, filename);
  }
  return doc;
}
