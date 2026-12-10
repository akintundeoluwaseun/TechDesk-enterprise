import React from "react";
import { Lock, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";
import { useThemeTokens } from "../lib/ThemeContext";
import { useLicense } from "../lib/LicenseContext";
import { openActivation } from "../lib/activationPrompt";
import { PLAY_STORE } from "../lib/store";
import { OWNER_WHATSAPP_DISPLAY, buyLink, formatNaira, monthsFree, planPrice } from "../lib/planPrices";
import { TIER_META } from "@techdesk/editions";

// What a shop sees where a page they have not paid for used to be, and what
// the desktop app shows once its trial is spent.
//
// Both of these are sales screens, and the rule for both is the same: say
// what is behind the door, say what it costs, and never once suggest their
// records are at risk. A shop that thinks its data is hostage does not pay,
// it panics and rings, and then tells the next shop.

/** The pitch, shared by both screens. Nothing in it renders on Play. */
export function Prices({ t, pin, tier }) {
  if (PLAY_STORE) return null;
  return (
    <div className={`rounded-xl p-4 ${t.insetBg}`}>
      <div className="flex flex-col gap-1.5">
        {["business", "enterprise"].map((candidate) => (
          <div key={candidate} className="flex items-baseline justify-between gap-3">
            <span className={`text-sm ${t.textPrimary}`}>{TIER_META[candidate]?.label || candidate}</span>
            <span className={`text-sm font-mono ${t.textSecondary}`}>
              <span>{formatNaira(planPrice(candidate, "monthly"))}</span>
              <span className={t.textMuted}>/month</span>
              <span className={t.textMuted}>{" · "}</span>
              <span>{formatNaira(planPrice(candidate, "yearly"))}</span>
              <span className={t.textMuted}>/year</span>
            </span>
          </div>
        ))}
      </div>
      <p className={`text-xs mt-2 ${t.textMuted}`}>
        A year is {monthsFree("business")} months free on Business. Send your PIN to{" "}
        <span className={`font-semibold ${t.textSecondary}`}>{OWNER_WHATSAPP_DISPLAY}</span> on WhatsApp and we send the code back.
      </p>
      <div className="flex flex-wrap gap-2 mt-3">
        <button
          type="button"
          onClick={openActivation}
          className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl ${
            t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> I have a code
        </button>
        <a
          href={buyLink(pin, tier === "business" ? "enterprise" : "business", "monthly")}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl bg-emerald-500 text-white"
        >
          <MessageCircle className="w-4 h-4" /> Ask for a code
        </a>
      </div>
    </div>
  );
}

/** What each page is worth, in the shop's own terms rather than feature names. */
const WORTH = {
  "/": "Today's takings, what is owed you, and what needs restocking, on one screen.",
  "/inventory": "Every item, what it cost, what is left, and what to reorder before it runs out.",
  "/customers": "Who buys from you, what they bought, and who still owes you money.",
  "/reports": "What the month actually made, item by item, so you can see where the profit is.",
  "/activity": "Who did what behind the counter, and when.",
};

/**
 * Shown in place of a page an unpaid web or phone shop has not bought.
 *
 * It keeps the tabs and the shell around it: the shop can still take a sale
 * and still book a repair, and that is said here plainly so this reads as an
 * offer rather than a wall.
 */
export function UpgradePanel({ path }) {
  const t = useThemeTokens();
  const { pin, tier } = useLicense();
  return (
    <div className="p-4 md:p-6 max-w-2xl">
      <div className={`rounded-2xl p-5 ${t.cardBg}`}>
        <div className="flex items-center gap-2 mb-1">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span className={`text-xs font-semibold uppercase tracking-wider ${t.textMuted}`}>On a plan</span>
        </div>
        <h2 className={`text-xl font-bold ${t.textPrimary}`}>{WORTH[path] ? "This is on a plan" : "On a plan"}</h2>
        <p className={`text-sm mt-1 mb-4 ${t.textSecondary}`}>
          {WORTH[path] || "This page comes with a TechDesk plan."}
        </p>
        <Prices t={t} pin={pin} tier={tier} />
        <p className={`text-xs mt-3 ${t.textMuted}`}>
          Nothing has been taken away. You can still take a sale, book a repair and print two receipts a month, free,
          for as long as you like &mdash; and all of your records stay exactly where they are.
        </p>
      </div>
    </div>
  );
}

/**
 * The desktop app once its seven days are up.
 *
 * It replaces the page, not the window: the sidebar stays, so Settings --
 * and therefore the activation screen and the backup -- is one click away.
 * That is deliberate and it is the condition on which this lock exists at
 * all. A shop must always be able to get its own records out.
 */
export function LockScreen() {
  const t = useThemeTokens();
  const { pin, tier, trialDays } = useLicense();
  return (
    <div className="p-4 md:p-6 max-w-2xl">
      <div className={`rounded-2xl p-5 ${t.cardBg}`}>
        <div className="flex items-center gap-2 mb-1">
          <Lock className="w-4 h-4 text-amber-500" />
          <span className={`text-xs font-semibold uppercase tracking-wider ${t.textMuted}`}>Trial finished</span>
        </div>
        <h2 className={`text-xl font-bold ${t.textPrimary}`}>Your {trialDays} days are up</h2>
        <p className={`text-sm mt-1 mb-4 ${t.textSecondary}`}>
          Put in a code and the shop opens again where you left it. Your sales, repairs, stock and customers are all
          still here &mdash; nothing has been deleted and nothing will be.
        </p>
        <Prices t={t} pin={pin} tier={tier} />
        <p className={`text-xs mt-3 ${t.textMuted}`}>
          Your PIN is <span className={`font-mono font-semibold ${t.textSecondary}`}>{pin || "…"}</span>. Settings
          is still open, so you can take a backup of everything whenever you want.
        </p>
      </div>
    </div>
  );
}
