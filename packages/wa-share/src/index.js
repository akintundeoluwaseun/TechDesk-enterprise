// Sending a receipt to one customer's WhatsApp chat, as a document.
//
// Everything else in the app reaches WhatsApp through a wa.me link, which
// can choose the recipient but cannot carry a file, or through the system
// share sheet, which can carry the file but cannot choose the recipient.
// Neither is what a shop wants at the counter: they want the receipt, in
// that customer's chat, with nothing left to do but press send.
//
// Android can do it, through an ordinary ACTION_SEND intent aimed at
// WhatsApp's package with a "jid" extra naming the chat. It is not in any
// WhatsApp documentation -- it is simply what their Android app has
// accepted for years -- so every layer below assumes it may stop working
// one day and says so rather than failing silently.
import { registerPlugin } from "@capacitor/core";

/**
 * @typedef {Object} WaSendResult
 * @property {boolean} ok
 * @property {"chat"|"picker"} [via]     chat: the customer's own thread. picker: WhatsApp's contact list.
 * @property {string} [target]           the WhatsApp package it opened.
 * @property {string} [reason]           why not, when ok is false.
 */

/**
 * @typedef {Object} WaSharePlugin
 * @property {() => Promise<{installed: boolean, packages: string[]}>} available
 * @property {(o: {path: string, mimeType?: string, jid?: string, text?: string}) => Promise<WaSendResult>} sendDocument
 */

/** @type {WaSharePlugin} */
export const WaShare = registerPlugin("WaShare", {
  // Anywhere that is not the Android app -- a browser, a test, the desktop
  // build if it ever imports this -- says so plainly so the caller falls
  // back instead of waiting on a bridge that will never answer.
  web: () => ({
    async available() {
      return { installed: false, packages: [] };
    },
    async sendDocument() {
      return { ok: false, reason: "not-android" };
    },
  }),
});

/**
 * The address WhatsApp knows a person by: their number in full international
 * form, digits only, then the domain. Give it a number that waNumber() has
 * already normalised -- "2348012345678", never "08012345678".
 *
 * Returns "" for anything unusable, so callers open the contact picker
 * rather than a chat with nobody.
 */
export function waJid(internationalDigits) {
  const digits = String(internationalDigits || "").replace(/\D/g, "");
  return digits.length >= 10 ? `${digits}@s.whatsapp.net` : "";
}
