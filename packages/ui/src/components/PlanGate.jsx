import React, { useMemo } from "react";
import { Check, Lock, MessageCircle, ShieldCheck } from "lucide-react";
import { useThemeTokens } from "../lib/ThemeContext";
import { useLicense } from "../lib/LicenseContext";
import { useIsPhone } from "../lib/useIsPhone";
import { openActivation } from "../lib/activationPrompt";
import { openUpgrade } from "../lib/upgradeModal";
import { db } from "../lib/db";
import { PLAY_STORE } from "../lib/store";
import { OWNER_WHATSAPP_DISPLAY, buyLink, formatNaira, monthsFree, planPrice } from "../lib/planPrices";
import { TIER_META } from "@techdesk/editions";

// What a shop sees where a page it has not paid for used to be, and what the
// desktop app shows once its trial is spent.
//
// These used to be one card -- the same card, with the same price list on it,
// dropped into the middle of five different pages and into the window of a
// desktop whose trial had ended. A shop opened TechDesk in the morning and
// the first thing on the screen was a price list in an acre of grey. That is
// not a product that has a free tier; that is a product that has been
// switched off, and it reads as a threat however politely it is worded.
//
// So three rules now, and they are the whole design:
//
//   1. A SHOP IS NEVER SHOWN A PRICE WHERE IT EXPECTED ITS OWN WORK. The
//      prices live in one place -- the screen that sells plans -- and a
//      locked page is a door with a handle on it, not a shelf of prices.
//
//   2. THE PAGE STILL TELLS THEM SOMETHING TRUE ABOUT THEIR SHOP. Every gate
//      counts their own book back to them: so many sales, so many repairs, so
//      many customers, so many items, all of it on this device. That one
//      strip of real numbers does more to say "nothing has been taken" than
//      any paragraph promising it, and it means the page is not empty.
//
//   3. IT LOOKS LIKE THE PAGE IT STANDS IN FOR. Same title, same type, same
//      hairlines, filling the same space -- so the app keeps its shape
//      instead of collapsing into a card in the top-left corner.

/** Their own book, counted. Cheap: four array lengths out of local storage. */
function useBook() {
  return useMemo(() => {
    const len = (fn) => {
      try {
        const rows = fn();
        return Array.isArray(rows) ? rows.length : 0;
      } catch {
        return 0;
      }
    };
    return {
      sales: len(() => db.getSales()),
      repairs: len(() => db.getRepairs()),
      customers: len(() => db.getCustomers()),
      items: len(() => db.getInventory()),
    };
  }, []);
}

const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/**
 * Each gated page, in the shop's own words.
 *
 * `sub` is what the page is for -- the sentence a shop can decide on. `does`
 * is the three things it would actually do for them, because "Reports" tells
 * somebody standing at a counter nothing at all.
 */
const PAGES = {
  "/": {
    title: "Today",
    sub: "Today's takings, what is owed you, and what needs restocking, on one screen.",
    does: [
      "What you took today, counted as you sell",
      "Who still owes you, and how much",
      "What is running low, before it runs out",
    ],
  },
  "/inventory": {
    title: "Stock",
    sub: "Every item, what it cost, what is left, and what to reorder before it runs out.",
    does: [
      "What each item cost you, and what it earns",
      "A reorder list built from what actually sells",
      "Count the shelf and correct the numbers in one pass",
    ],
  },
  "/customers": {
    title: "Customers",
    sub: "Who buys from you, what they bought, and who still owes you money.",
    does: [
      "Every customer, with everything they have bought",
      "Who owes you, how much, and since when",
      "One tap to send them a message on WhatsApp",
    ],
  },
  "/reports": {
    title: "Reports",
    sub: "What the month actually made, item by item, so you can see where the profit is.",
    does: [
      "Profit by item, not just money through the till",
      "Sales and repairs totalled by day, week and month",
      "A month's book you can print, save or send",
    ],
  },
  "/activity": {
    title: "Activity",
    sub: "Who did what behind the counter, and when.",
    does: [
      "Every sale, edit and deletion, with a name on it",
      "What changed while you were out of the shop",
      "A record to check when a figure looks wrong",
    ],
  },
};

const FALLBACK = {
  title: "This page",
  sub: "This page comes with a TechDesk plan.",
  does: [],
};

/**
 * The prices.
 *
 * One screen shows these now -- the lock screen, where the whole app is the
 * screen and a shop has nowhere else to look. Everywhere else they live
 * behind the button, in the screen whose job is selling a plan. Nothing in
 * here renders on Play, where the store does the selling.
 */
export function Prices({ t, pin, tier }) {
  if (PLAY_STORE) return null;
  // A raised panel, not an inset one. Inset put a neutral-200 box on a
  // neutral-200 page: the prices were the one thing on the screen with no
  // edge around them.
  return (
    <div
      className={`rounded-2xl p-4 border ${t.dark ? "border-white/[0.07] bg-neutral-900" : "border-neutral-200 bg-white"}`}
    >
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
          onClick={() => openActivation("code")}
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

/** The four counts, as a strip on a desktop and a 2x2 block on a phone. */
function Book({ book, phone }) {
  const t = useThemeTokens();
  const hairline = t.dark ? "border-white/[0.07]" : "border-neutral-200";
  const panel = t.dark ? "bg-neutral-900" : "bg-white";
  const faint = t.dark ? "text-neutral-500" : "text-neutral-400";
  const cells = [
    ["Sales", book.sales],
    ["Repairs", book.repairs],
    ["Customers", book.customers],
    ["Items", book.items],
  ];
  return (
    <div className={`${phone ? "grid grid-cols-2" : "flex"} rounded-2xl overflow-hidden border ${hairline} ${panel}`}>
      {cells.map(([label, value], i) => (
        <div
          key={label}
          className={`px-5 py-3.5 flex-1 min-w-0 ${
            phone
              ? `${i % 2 ? `border-l ${hairline}` : ""} ${i > 1 ? `border-t ${hairline}` : ""}`
              : i > 0
                ? `border-l ${hairline}`
                : ""
          }`}
        >
          <div className={`text-[11px] font-semibold uppercase tracking-[0.09em] truncate ${faint}`}>{label}</div>
          <div className={`text-[19px] font-bold tabular-nums tracking-[-0.01em] mt-0.5 truncate ${t.textPrimary}`}>
            {value.toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Shown in place of a page an unpaid web or phone shop has not bought.
 *
 * It keeps the tabs and the shell around it -- the shop can still take a sale
 * and still book a repair -- and it says so at the bottom, quietly, once.
 */
export function UpgradePanel({ path }) {
  const t = useThemeTokens();
  const phone = useIsPhone();
  const book = useBook();
  const page = PAGES[path] || FALLBACK;
  const hairline = t.dark ? "border-white/[0.07]" : "border-neutral-200";
  const faint = t.dark ? "text-neutral-500" : "text-neutral-400";

  const chip = (
    <span
      className={`inline-flex items-center gap-1.5 shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
        t.dark ? "bg-white/[0.07] text-neutral-300" : "bg-neutral-100 text-neutral-600"
      }`}
    >
      <Lock className="w-3 h-3" /> On a plan
    </span>
  );

  const actions = (
    <div className={`flex ${phone ? "flex-col" : "flex-wrap items-center"} gap-3`}>
      <button
        type="button"
        onClick={openUpgrade}
        style={{ background: "linear-gradient(150deg, #2E6BFF 0%, #1D4FD8 100%)" }}
        className={`inline-flex items-center justify-center gap-2 ${
          phone ? "w-full h-[52px] rounded-2xl text-[16px]" : "h-11 px-5 rounded-full text-[15px]"
        } font-semibold text-white shadow-[0_8px_18px_rgba(46,107,255,0.26)]`}
      >
        Open {page.title}
      </button>
      {!PLAY_STORE && (
        <button
          type="button"
          onClick={() => openActivation("code")}
          className={`inline-flex items-center justify-center gap-1.5 ${
            phone ? "w-full h-12 rounded-2xl" : "h-11 px-4 rounded-full"
          } text-[14px] font-medium ${t.textSecondary} border ${hairline} ${
            t.dark ? "bg-white/[0.05]" : "bg-neutral-500/[0.05]"
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> I already have a code
        </button>
      )}
    </div>
  );

  const body = (
    <>
      <div>
        <div className={`text-[11px] font-semibold uppercase tracking-[0.09em] mb-2 ${faint}`}>
          Already on this device
        </div>
        <Book book={book} phone={phone} />
        <p className={`text-[13px] mt-2 ${t.textMuted}`}>
          {plural(book.sales, "sale", "sales")} and {plural(book.repairs, "repair", "repairs")} of your own, kept here
          whether you pay or not. A plan never holds your records &mdash; it does the work on top of them.
        </p>
      </div>

      {page.does.length > 0 && (
        <div>
          <div className={`text-[11px] font-semibold uppercase tracking-[0.09em] mb-2.5 ${faint}`}>
            What a plan opens here
          </div>
          <ul className="flex flex-col gap-2">
            {page.does.map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <Check className="w-[18px] h-[18px] shrink-0 mt-[1px] text-[#2E6BFF]" strokeWidth={2.4} />
                <span className={`text-[15px] leading-snug ${t.textSecondary}`}>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {actions}

      <p className={`text-[13px] ${t.textMuted}`}>
        Nothing has been taken away. The counter stays open: you can take a sale, book a repair and print two receipts a
        month, free, for as long as you like &mdash; and all of your records stay exactly where they are.
      </p>
    </>
  );

  if (phone) {
    return (
      <div className="md:hidden" style={{ paddingBottom: "calc(112px + env(safe-area-inset-bottom))" }}>
        <div
          className="flex items-start justify-between gap-3 px-5 pb-3"
          style={{ paddingTop: "calc(22px + env(safe-area-inset-top))" }}
        >
          <div className="min-w-0">
            <h1 className={`text-[30px] leading-[1.1] font-bold tracking-[-0.03em] ${t.textPrimary}`}>{page.title}</h1>
            <p className={`text-sm mt-1 ${t.textMuted}`}>{page.sub}</p>
          </div>
          {chip}
        </div>
        <div className="px-5 pt-2 flex flex-col gap-7">{body}</div>
      </div>
    );
  }

  return (
    // Centred in what is left of the window. The old panel sat in the
    // top-left of an empty page, which reads as a page that failed to load
    // rather than one that is waiting for you.
    <div className="px-6 lg:px-8 py-10 flex items-center min-h-[calc(100vh-150px)]">
      <div className="max-w-3xl w-full mx-auto">
        <div className="flex items-start gap-4 flex-wrap mb-6">
          <div className="min-w-0 mr-auto">
            <h1 className={`text-[26px] font-bold leading-tight tracking-[-0.02em] ${t.textPrimary}`}>{page.title}</h1>
            <p className={`text-[14px] mt-1 ${t.textMuted}`}>{page.sub}</p>
          </div>
          {chip}
        </div>
        <div className="flex flex-col gap-7">{body}</div>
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
 * all. A shop must always be able to get its own records out, which is why
 * the backup has a button of its own here rather than a mention.
 */
export function LockScreen() {
  const t = useThemeTokens();
  const phone = useIsPhone();
  const book = useBook();
  const { pin, tier, trialDays } = useLicense();
  const hairline = t.dark ? "border-white/[0.07]" : "border-neutral-200";
  const faint = t.dark ? "text-neutral-500" : "text-neutral-400";

  return (
    <div className="px-5 md:px-8 py-10 flex items-center min-h-[calc(100vh-150px)]">
      <div className="max-w-2xl w-full mx-auto flex flex-col gap-7">
        <div>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
              t.dark ? "bg-white/[0.07] text-neutral-300" : "bg-neutral-100 text-neutral-600"
            }`}
          >
            <Lock className="w-3 h-3" /> Trial finished
          </span>
          <h1
            className={`text-[30px] md:text-[34px] font-bold leading-[1.1] tracking-[-0.03em] mt-3 ${t.textPrimary}`}
          >
            Your {trialDays} days are up
          </h1>
          <p className={`text-[15px] mt-2 ${t.textSecondary}`}>
            Put in a code and the shop opens again exactly where you left it &mdash; nothing has been deleted, and
            nothing will be.
          </p>
        </div>

        <div>
          <div className={`text-[11px] font-semibold uppercase tracking-[0.09em] mb-2 ${faint}`}>
            Your book, still here
          </div>
          <Book book={book} phone={phone} />
        </div>

        <Prices t={t} pin={pin} tier={tier} />

        <div className={`rounded-2xl border ${hairline} p-4 flex flex-wrap items-center gap-3`}>
          <div className="min-w-0 mr-auto">
            <div className={`text-[14px] font-semibold ${t.textPrimary}`}>Settings is still open</div>
            <p className={`text-[13px] mt-0.5 ${t.textMuted}`}>
              Take a backup of everything whenever you want &mdash; it never needs a plan.
            </p>
          </div>
          <a
            href="#/settings?tab=device"
            className={`inline-flex items-center justify-center h-10 px-4 rounded-full text-[14px] font-medium shrink-0 ${t.textSecondary} border ${hairline} ${
              t.dark ? "bg-white/[0.05]" : "bg-neutral-500/[0.05]"
            }`}
          >
            Back up everything
          </a>
        </div>

        <p className={`text-[13px] ${t.textMuted}`}>
          Your PIN is <span className={`font-mono font-semibold ${t.textSecondary}`}>{pin || "…"}</span>. Quote it when
          you ask for a code.
        </p>
      </div>
    </div>
  );
}
