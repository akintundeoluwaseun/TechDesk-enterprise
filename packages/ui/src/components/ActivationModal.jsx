import React, { useEffect, useState } from "react";
import { X, ShieldCheck, Phone, Mail, Check, CreditCard, ChevronRight, ArrowLeft, RefreshCw, Building2, KeyRound, MessageCircle } from "lucide-react";
import { useThemeTokens } from "../lib/ThemeContext";
import { useLicense } from "../lib/LicenseContext";
import { useSettings } from "../lib/SettingsContext";
import { CAPABILITIES, TIERS, TIER_META, isUpgrade, tierRank } from "@techdesk/editions";
import { checkout } from "@techdesk/core";
import { addedBy } from "../lib/featureLabels";
import { payWithFlutterwave } from "../lib/flutterwave";
import { useCloseOnBack } from "../lib/useCloseOnBack";
import { licenceActive, daysLeft } from "../lib/licenceTerm";
import { PLAY_STORE } from "../lib/store";
import { formatCode } from "../lib/activationCode";
import { BODY_LENGTH as PLAN_BODY, PREFIX as PLAN_PREFIX, periodDays } from "../lib/planCode";
import { OWNER_WHATSAPP_DISPLAY, buyLink, formatNaira, monthsFree, planPrice } from "../lib/planPrices";
import { platform } from "@techdesk/platform";
import { useIsPhone } from "../lib/useIsPhone";
import MobilePlans from "../mobile/MobilePlans";
import { TAP } from "../lib/icons";

// Shown until the server's price list arrives, and if it never does. The
// checkout itself always charges the server's price, never these.
// Only used until the server's own price list arrives; plans are monthly,
// in US dollars.
const FALLBACK_PRICES = {
  business: { amount: 5 },
  enterprise: { amount: 10 },
  upgrade_enterprise: { amount: 5 },
  branch: { amount: 2.5 },
};

/** $5, or $2.50 -- cents only when there are any. */
function usd(n) {
  const v = Number(n || 0);
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

// The licence screen.
//
// A free shop can buy Business, or skip straight to Enterprise -- both are
// real, priced things, not a chain you're forced up one link at a time. That
// used to mean showing both on one long page: the pitch for one tier, the
// pitch for the other, then a single PIN and a single code box underneath
// both, because there was only ever one "next" tier to activate.
//
// So this is two screens, not one. First a plain choice -- which tier --
// each a short line, nothing more. Then, only once that's picked, that
// tier's own page: what it adds, and the one button to pay for THAT tier.
// Nothing about the tier not chosen shows up on it. A shop that already
// owns everything but Enterprise has one card to pick from, not a choice at
// all in substance, but the same two-screen shape either way -- picking is
// picking, whether there are one or two things to pick from.
//
// There is no PIN shown and no code to type anywhere in here. Paying is a
// card, a bank transfer or a USSD dial, done on this screen, confirmed by
// the server, applied the moment it clears. The PIN still exists one layer
// down (verifyCode() still checks a code against it), because that is also
// how a payment this screen takes gets applied -- just never by a shop
// typing it in by hand.

/**
 * What a tier itself adds, over the tier just below it -- not over whatever
 * tier the shop happens to be on now. Skipping from free straight to
 * Enterprise still means the Business card and the Enterprise card describe
 * two different things, instead of both leading with the same three items
 * Enterprise only has because Business had them first.
 */
function ownFeatures(candidateTier) {
  const rank = tierRank(candidateTier);
  const below = rank > 0 ? CAPABILITIES[TIERS[rank - 1]] : [];
  return addedBy(below, CAPABILITIES[candidateTier]);
}

function humanDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function ActivationModal({ onClose, start }) {
  const t = useThemeTokens();
  const { pin, tier, boughtTier, unlocks, verifyCode, licence, refreshLicence, grantFromServer } = useLicense();
  const [prices, setPrices] = useState(FALLBACK_PRICES);
  useEffect(() => {
    let live = true;
    Promise.resolve(checkout.prices?.()).then((p) => {
      if (!live || !p || !Object.keys(p).length) return;
      // Everything here is written with a $ in front of it, so a row still
      // priced in another currency would read as dollars and be wildly wrong
      // -- 10,000 naira shown as $10,000. Until the server's list is in
      // dollars, that row keeps the figure above instead.
      const usdOnly = Object.fromEntries(
        Object.entries(p).filter(([, v]) => !v.currency || v.currency === "USD"),
      );
      setPrices({ ...FALLBACK_PRICES, ...usdOnly });
    });
    return () => { live = false; };
  }, []);

  // What the chosen purchase is: a plan (new or a renewal), or the
  // Business -> Enterprise upgrade, which costs less for the rest of the month.
  const running = licenceActive(licence);
  const left = daysLeft(licence);
  const upgradeOnly = tier === "business";
  function productFor(candidate) {
    return candidate === "enterprise" && upgradeOnly ? "upgrade" : "plan";
  }
  function priceFor(candidate) {
    if (productFor(candidate) === "upgrade") {
      // Only for what is left of the Business term -- the server's quote,
      // the same number the order will charge.
      const quote = licence?.upgrade;
      return quote?.eligible ? Number(quote.amount) : prices.upgrade_enterprise?.amount;
    }
    return prices[candidate]?.amount;
  }
  // The upgrade price shrinks day by day; read today's before showing it.
  useEffect(() => {
    refreshLicence?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Extra head-office branches, for an Enterprise shop.
  const [branchForm, setBranchForm] = useState(false);
  const [branchHq, setBranchHq] = useState("");
  const [branchQty, setBranchQty] = useState(1);
  const { settings } = useSettings();
  const [note, setNote] = useState("");

  const phone = useIsPhone();
  // A month or a year. Only the phone flow asks: the in-app checkout is
  // monthly only, so a year is bought the way it always was -- the PIN sent
  // over, the code sent back -- and the picker says which is which rather
  // than quietly offering one and charging for the other.
  const [period, setPeriod] = useState("monthly");

  // Which tier this screen is open on. Null while the shop is still picking.
  const [chosenTier, setChosenTier] = useState(null);
  // The first screen is two buttons: "Pay online" and "I have a code".
  // Each opens its own page: the three things to pay for, or this device's
  // PIN with a box for the code made for it.
  // home | pay | code. A shop that pressed "I already have a code" lands
  // on the code box, not on the plans it has just told us it is past.
  const [view, setView] = useState(start === "code" ? "code" : "home");

  // The Play Store build pays through Google Play instead (capacitorBilling):
  // Google's own prices, Google's own payment sheet, checked by the server.
  const billing = PLAY_STORE ? (() => { try { return platform().billing || null; } catch { return null; } })() : null;
  const [playPrices, setPlayPrices] = useState({});
  const [playBusy, setPlayBusy] = useState(null); // the option being bought
  useEffect(() => {
    if (!billing) return undefined;
    let live = true;
    billing.prices().then((p) => { if (live) setPlayPrices(p || {}); }).catch(() => {});
    return () => { live = false; };
  }, [billing]);

  // Paying online, straight through to Flutterwave.
  //
  //   idle        the button that starts it all
  //   email       collecting where to send the receipt
  //   paying      order started, Flutterwave's widget is open or just closed
  //   confirming  asking the server whether it actually went through
  //   waiting     server says not paid yet -- may just be the webhook lagging
  //   failed      something else went wrong; paying again means starting over
  const [payStep, setPayStep] = useState("idle");
  const [payEmail, setPayEmail] = useState(() => (settings?.email || "").trim());
  // A promo code from the owner (console → Money → Promo codes). The server
  // works out the discount; this only passes on what was typed.
  const [promo, setPromo] = useState("");
  const [payError, setPayError] = useState("");
  const [payTxRef, setPayTxRef] = useState(null);

  const meta = TIER_META[tier];
  const paid = tier !== "free";
  const newest = unlocks.length ? unlocks[unlocks.length - 1] : null;
  const upgradeOptions = TIERS.filter((candidate) => isUpgrade(tier, candidate));
  // Renewing: the plan this device is on, a month at a time.
  const renewTier = tier !== "free" && licence?.found ? tier : null;
  const [renewing, setRenewing] = useState(false);
  const chosen = chosenTier ? TIER_META[chosenTier] : null;
  const gains = chosenTier ? addedBy(CAPABILITIES[tier], CAPABILITIES[chosenTier]) : [];

  function resetPay() {
    setPayStep("idle");
    setPayError("");
    setPayTxRef(null);
  }

  function pick(candidate, { renew = false } = {}) {
    setChosenTier(candidate);
    setRenewing(renew);
    resetPay();
  }

  function backToPlans() {
    setChosenTier(null);
    resetPay();
  }

  // Two back stops, not one: from a chosen tier's own page, back is the same
  // as tapping "back to plans" below; only from the plan picker does it
  // actually close this screen.
  useCloseOnBack(true, onClose);
  useCloseOnBack(view !== "home" && chosenTier === null && !branchForm, () => setView("home"));
  useCloseOnBack(chosenTier !== null, backToPlans);
  // A phone adds one more level: the way you are paying sits inside the plan.
  useCloseOnBack(payStep !== "idle", resetPay);
  function goBack() {
    if (chosenTier) return backToPlans();
    if (branchForm) { setBranchForm(false); resetPay(); return; }
    setView("home");
  }

  async function applyClaimedCode(claimedCode, claimedTier, txRef, expiresAt) {
    const until = expiresAt ? ` until ${humanDate(expiresAt)}` : "";
    // An extra branch has no code: it lives on the head office, not here.
    if (!claimedCode) {
      setNote(`Done. Your head office can connect more branches${until}.`);
      setBranchForm(false);
      resetPay();
      return;
    }
    const res = await verifyCode(claimedCode);
    // A renewal hands back the code this device already has: nothing new to
    // apply, just a later end date, which refreshLicence picks up.
    if (res.ok && !res.applied) {
      await refreshLicence?.();
      setNote(`Done. ${TIER_META[claimedTier]?.label || claimedTier} renewed${until}.`);
      setChosenTier(null);
      resetPay();
      return;
    }
    if (!res.ok) {
      // A server-issued code always verifies against this device's own PIN --
      // this is the "should never happen" backstop, not the normal path, so
      // a shop that really has paid is never just told to go away.
      setPayError(
        `Payment went through, but this device couldn't apply it. ` +
        `Contact us with this reference so we can sort it out: ${txRef || ""}`,
      );
      setPayTxRef(txRef);
      setPayStep("failed");
      return;
    }
    await refreshLicence?.();
    setNote(`Done. ${TIER_META[claimedTier]?.label || claimedTier} is on${until}. Your activation code for PIN ${pin}: ${formatCode(claimedCode)}. Keep it safe.`);
    setView("home");
    setChosenTier(null);
    resetPay();
  }

  async function claim(txRef) {
    setPayStep("confirming");
    const res = await checkout.claimCode(txRef);
    if (!res.ok) {
      setPayTxRef(txRef);
      if (res.error === "not_paid") {
        setPayError("We haven't seen the payment yet. If you completed it, give it a moment and try again.");
        setPayStep("waiting");
      } else {
        setPayError(res.message || "Couldn't confirm that payment. Try again, or contact us.");
        setPayStep("failed");
      }
      return;
    }
    await applyClaimedCode(res.code, res.tier, txRef, res.expiresAt);
  }

  // Payments still off: the owner is testing, and Upgrade is free (0034).
  const testing = licence?.paymentsLive === false;
  const [trialNote, setTrialNote] = useState("");
  async function upgradeFree() {
    setPayError("");
    if (!pin) {
      setPayError("Still preparing this device. Wait a moment and try again.");
      return;
    }
    setPayStep("paying");
    const res = await checkout.trialUnlock?.(pin, chosenTier);
    if (!res?.ok) {
      setPayError(
        res?.reason === "paused"
          ? res.message
          : res?.reason === "offline"
          ? "Couldn't reach TechDesk. Check your internet and try again."
          : res?.reason === "payments_live"
            ? "Free testing has ended. Upgrading now takes a payment."
            : "Couldn't upgrade just now. Try again.",
      );
      setPayStep("idle");
      await refreshLicence?.();
      return;
    }
    await refreshLicence?.();
    setTrialNote(`You're on ${TIER_META[res.tier]?.label || res.tier}, free while TechDesk is being tested.`);
    setPayStep("idle");
    setChosenTier(null);
  }

  async function startPayment() {
    setPayError("");
    if (!pin) {
      setPayError("Still preparing this device. Wait a moment and try again.");
      return;
    }
    const trimmedEmail = payEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setPayError("Enter an email for the receipt first.");
      return;
    }
    setPayStep("paying");
    const order = branchForm
      ? await checkout.startOrder({ product: "branch", quantity: branchQty, hqIdentity: branchHq.trim(), contact: trimmedEmail })
      : await checkout.startOrder({
          pin,
          tier: chosenTier,
          product: renewing ? "plan" : productFor(chosenTier),
          contact: trimmedEmail,
          promo: promo.trim() || undefined,
        });
    if (!order.ok) {
      setPayError(order.message || "Couldn't start that order. Try again.");
      setPayStep("failed");
      return;
    }
    setPayTxRef(order.txRef);
    await payWithFlutterwave({ order, email: trimmedEmail, title: order.label || chosen?.label });
    await claim(order.txRef);
  }

  // A Google Play purchase -> the server checks it with Google -> the month
  // starts -> it's consumed, so it can be bought again next month.
  async function playActivate(p, { quiet = false } = {}) {
    const res = await checkout.playVerify(pin, p.productId, p.token);
    const out = await grantFromServer(res, `PLAY:${p.token}`);
    if (!out.ok) {
      if (!quiet) setPayError(out.message || "Couldn't switch it on just now. Your purchase is safe: open this screen again in a minute.");
      return false;
    }
    try { await billing.finish(p.token); } catch { /* finished next time this screen opens */ }
    const until = out.expiresAt ? ` until ${humanDate(out.expiresAt)}` : "";
    setNote(`Done. ${TIER_META[out.tier]?.label || out.tier} is on${until}. Thank you!`);
    setView("home");
    return true;
  }
  async function playBuy(kind) {
    setPayError("");
    if (!pin) { setPayError("Still preparing this device. Wait a moment and try again."); return; }
    setPlayBusy(kind);
    try {
      let p;
      try {
        p = await billing.buy(billing.ids[kind], `pin-${pin}`);
      } catch (err) {
        if (!/cancel/i.test(String(err?.message || err))) setPayError("Google Play couldn't finish that. Try again.");
        return;
      }
      if (!p?.token) { setPayError("Google Play couldn't finish that. Try again."); return; }
      if (!p.paid) {
        setNote("Google Play is waiting for your payment. TechDesk switches on as soon as it's paid: open this screen again then.");
        setView("home");
        return;
      }
      await playActivate(p);
    } finally {
      setPlayBusy(null);
    }
  }
  // Bought, but not switched on here yet (no internet at the time, the app
  // closed mid-way): finish it whenever this screen opens.
  useEffect(() => {
    if (!billing || !pin) return;
    billing.unfinished(`pin-${pin}`).then(async (list) => {
      for (const p of list || []) if (p.paid) await playActivate(p, { quiet: true });
    }).catch(() => {});
  }, [billing, pin]); // eslint-disable-line react-hooks/exhaustive-deps

  // --------------------------------------------------------------- a phone
  //
  // The same money, asked one question at a time: month or year, then which
  // plan, then that plan on its own, then how to pay for it. Nothing below
  // this line decides a price or charges anything -- every handler here is
  // the one the desktop screen uses. See mobile/MobilePlans.jsx.
  //
  // Naira figures and the WhatsApp line are barred from the Play build, so
  // where they are barred the phone shows Google's own prices, or the
  // server's dollars, and no outside way to pay. See lib/store.js.
  const openPrices = !PLAY_STORE;
  const candidates = TIERS.filter((candidate) => isUpgrade(tier, candidate));
  const playKind = (candidate) => (candidate === "enterprise" && upgradeOnly ? "upgrade" : candidate);

  function phonePlan(candidate) {
    const meta2 = TIER_META[candidate];
    const naira = openPrices && !billing ? planPrice(candidate, period) : null;
    const free = monthsFree(candidate);
    return {
      tier: candidate,
      title: meta2.label,
      eyebrow: meta2.label.replace("TechDesk ", ""),
      price: testing
        ? "Free"
        : billing
          ? playPrices[billing.ids[playKind(candidate)]] || usd(priceFor(candidate))
          : naira != null
            ? formatNaira(naira)
            : usd(priceFor(candidate)),
      per: testing ? "while we test" : period === "yearly" && naira != null ? "a year" : "a month",
      save:
        !testing && period === "yearly" && naira != null && free > 0
          ? `${free} months free against paying monthly`
          : null,
      badge: candidate === "business" && candidates.length > 1 ? "Most shops" : null,
      // On the cards: what that tier itself is, over the one below it. On
      // its own page: what THIS shop gains, which for a shop skipping
      // straight to Enterprise is both tiers' worth.
      gains: ownFeatures(candidate),
      cta: "Choose how to pay",
      smallPrint: testing
        ? "No payment is taken while TechDesk is being tested."
        : [
            productFor(candidate) === "upgrade" && !billing
              ? `You are on Business, so paying by card costs only ${usd(priceFor(candidate))} for the rest of this month, then ${formatNaira(planPrice("enterprise", "monthly"))} a month.`
              : null,
            billing ? "Charged by Google Play." : "Paid by card, bank transfer or USSD, or by transfer over WhatsApp.",
            "Your records stay exactly where they are — nothing to download, nothing to reinstall.",
          ].filter(Boolean).join(" "),
    };
  }

  // "Ended" is a licence the server knows about that has run down -- not a
  // shop whose licence was never looked up, which is every offline shop.
  const ended = paid && licence?.found && !running && boughtTier !== "free";
  const phonePlans = candidates.map(phonePlan);
  const phoneChosen = chosenTier
    ? { ...phonePlan(chosenTier), gains: renewing ? [] : gains, title: renewing ? `Renew ${chosen.label}` : chosen.label }
    : null;

  const phoneMethods = billing
    ? [{
        id: "play", label: playBusy ? "Waiting for Google Play…" : "Google Play", icon: CreditCard,
        sub: "Your usual Google account", onClick: () => playBuy(playKind(chosenTier)),
      }]
    : [
        period === "monthly" && {
          id: "online", label: "Card, bank transfer or USSD", icon: CreditCard,
          sub: `Pay now and it unlocks straight away. Charged as ${usd(priceFor(chosenTier))}, in naira at today’s rate.`,
          onClick: () => setPayStep("email"),
        },
        openPrices && {
          id: "whatsapp", label: "Pay by transfer, ask on WhatsApp", icon: MessageCircle, tone: "whatsapp",
          sub: `Send your PIN to ${OWNER_WHATSAPP_DISPLAY}; we send the code back.`,
          href: buyLink(pin, chosenTier, period),
        },
      ].filter(Boolean);

  const phoneExtras = [
    renewTier && !testing && !billing && {
      id: "renew", label: `Renew ${TIER_META[renewTier].label}`, icon: RefreshCw,
      sub: running ? `Added on after ${humanDate(licence.expiresAt)}, so you lose nothing by renewing early` : "Switch it back on today",
      onClick: () => pick(renewTier, { renew: true }),
    },
    tier === "enterprise" && !testing && !billing && {
      id: "branches", label: "Add head-office branches", icon: Building2,
      sub: `2 are included. ${usd(prices.branch?.amount)} a month for each one after that`,
      onClick: () => { setBranchForm(true); resetPay(); },
    },
    {
      id: "code", label: "I have a code", icon: KeyRound,
      sub: "Enter the code TechDesk sent for this phone",
      onClick: () => { setView("code"); resetPay(); },
    },
  ].filter(Boolean);

  const phoneCard = t.dark ? "bg-neutral-900 border border-white/[0.07]" : "bg-white border border-neutral-200/80";
  const bigButton = `w-full rounded-2xl text-[16px] font-bold ${t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"}`;
  const bigInput = `w-full rounded-2xl px-4 text-[16px] outline-none ${t.inputBg}`;

  const phonePay = payStep === "idle" ? null : (
    <div className="mt-1">
      {payStep === "email" && (
        <>
          <label htmlFor="pay-email-phone" className={`block text-[13px] font-semibold mb-1.5 ${t.textPrimary}`}>
            Where should the receipt go?
          </label>
          <input
            id="pay-email-phone"
            type="email"
            inputMode="email"
            value={payEmail}
            onChange={(e) => { setPayEmail(e.target.value); setPayError(""); }}
            placeholder="you@example.com"
            autoComplete="email"
            style={{ minHeight: TAP + 6 }}
            className={`${bigInput} mb-3`}
          />
          {!branchForm && (
            <>
              <label htmlFor="pay-promo-phone" className={`block text-[13px] font-semibold mb-1.5 ${t.textPrimary}`}>
                Promo code <span className={`font-normal ${t.textMuted}`}>(if you have one)</span>
              </label>
              <input
                id="pay-promo-phone"
                type="text"
                value={promo}
                onChange={(e) => { setPromo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20)); setPayError(""); }}
                placeholder="e.g. LAUNCH20"
                autoComplete="off"
                style={{ minHeight: TAP + 6 }}
                className={`${bigInput} tracking-wider mb-3`}
              />
            </>
          )}
          {payError && <p className="text-[13px] text-red-500 mb-3">{payError}</p>}
          <button type="button" onClick={startPayment} style={{ minHeight: TAP + 8 }} className={bigButton}>
            Continue to payment
          </button>
        </>
      )}

      {(payStep === "paying" || payStep === "confirming") && (
        <p className={`text-[15px] ${t.textSecondary}`}>
          {payStep === "paying" ? "Opening secure checkout…" : "Confirming your payment…"}
        </p>
      )}

      {(payStep === "waiting" || payStep === "failed") && (
        <>
          <p className="text-[15px] text-red-500 mb-1">{payError}</p>
          {payTxRef && <p className={`text-[12px] mb-3 ${t.textMuted}`}>Reference: {payTxRef}</p>}
          <button
            type="button"
            onClick={() => (payStep === "waiting" ? claim(payTxRef) : setPayStep("email"))}
            style={{ minHeight: TAP + 8 }}
            className={bigButton}
          >
            {payStep === "waiting" ? "Check again" : "Try again"}
          </button>
        </>
      )}
    </div>
  );

  const phoneFree = chosenTier && testing && !renewing && (payStep === "idle" || payStep === "paying") ? (
    <>
      <button
        type="button"
        onClick={upgradeFree}
        disabled={payStep === "paying"}
        style={{ minHeight: TAP + 8 }}
        className={`${bigButton} disabled:opacity-60`}
      >
        {payStep === "paying" ? "Switching it on…" : "Switch it on free while we test"}
      </button>
      {payError && <p className="text-[13px] text-red-500 mt-2">{payError}</p>}
    </>
  ) : null;

  const phoneCode = (
    <>
      <div className={`rounded-[22px] px-5 py-5 mb-3 text-center ${phoneCard}`}>
        <div className={`text-[11px] font-bold uppercase tracking-[0.12em] ${t.textMuted}`}>This phone&rsquo;s PIN</div>
        <div className={`font-mono text-[40px] font-bold tracking-[0.18em] leading-none mt-2 ${t.textPrimary}`}>{pin || "…"}</div>
        <p className={`text-[13px] leading-snug mt-3 ${t.textMuted}`}>
          A code is made for this PIN and no other phone. No code yet? Send the PIN over and we send one back.
        </p>
        {openPrices && (
          <a
            href={`https://wa.me/2348076911614?text=${encodeURIComponent(`Hello TechDesk, my PIN is ${pin || ""}. I'd like ${tier === "business" ? "to upgrade to Enterprise" : "an activation code"}.`)}`}
            target="_blank" rel="noopener noreferrer"
            style={{ minHeight: TAP, background: "#25D366" }}
            className="inline-flex items-center justify-center gap-2 mt-3 px-5 rounded-full text-[15px] font-semibold text-white"
          >
            <MessageCircle className="w-5 h-5" /> Send the PIN on WhatsApp
          </a>
        )}
      </div>
      <CodeEntry
        t={t} pin={pin} showPin={false} open big cardClass={phoneCard}
        verifyCode={verifyCode} refreshLicence={refreshLicence}
        onApplied={(applied) => { setNote(applied); setView("home"); }}
      />
    </>
  );

  const phoneBranches = (
    <>
      <label htmlFor="branch-hq-phone" className={`block text-[13px] font-semibold mb-1.5 ${t.textPrimary}`}>
        Your head office&rsquo;s email or phone
      </label>
      <input
        id="branch-hq-phone"
        value={branchHq}
        onChange={(e) => { setBranchHq(e.target.value); setPayError(""); }}
        placeholder="hq@yourshop.com or 0803…"
        style={{ minHeight: TAP + 6 }}
        className={`${bigInput} mb-3`}
      />
      <label htmlFor="branch-qty-phone" className={`block text-[13px] font-semibold mb-1.5 ${t.textPrimary}`}>
        How many extra branches
      </label>
      <div className="flex items-center gap-3 mb-3">
        <input
          id="branch-qty-phone"
          type="number"
          inputMode="numeric"
          min={1}
          max={50}
          value={branchQty}
          onChange={(e) => setBranchQty(Math.max(1, Math.min(50, Math.trunc(Number(e.target.value) || 1))))}
          style={{ minHeight: TAP + 6 }}
          className={`${bigInput} w-24`}
        />
        <span className={`text-[16px] font-bold ${t.textPrimary}`}>
          {usd((prices.branch?.amount || 0) * branchQty)} a month
        </span>
      </div>
      {payStep === "idle" && (
        <>
          {payError && <p className="text-[13px] text-red-500 mb-2">{payError}</p>}
          <button
            type="button"
            onClick={() => (branchHq.trim() ? setPayStep("email") : setPayError("Enter your head office's email or phone."))}
            style={{ minHeight: TAP + 8 }}
            className={bigButton}
          >
            Continue
          </button>
        </>
      )}
    </>
  );

  const phoneHelp = (
    <div className={`rounded-[22px] px-4 py-4 ${phoneCard}`}>
      <div className={`text-[13px] mb-2.5 ${t.textMuted}`}>
        {paid && upgradeOptions.length === 0
          ? "Moved to a new phone, or need help?"
          : "Paid already and it hasn’t unlocked, or need help?"}
      </div>
      <a href="tel:+2348076911614" style={{ minHeight: TAP }} className={`flex items-center gap-2.5 text-[15px] font-semibold ${t.textPrimary}`}>
        <Phone className="w-5 h-5" /> +234 807 691 1614
      </a>
      <a href="mailto:techdeskapp@gmail.com" style={{ minHeight: TAP }} className={`flex items-center gap-2.5 text-[15px] ${t.textSecondary}`}>
        <Mail className="w-5 h-5" /> techdeskapp@gmail.com
      </a>
    </div>
  );

  if (phone) {
    return (
      <MobilePlans
        step={view === "code" ? "code" : branchForm ? "branches" : "plans"}
        statusEyebrow={paid ? "Your plan" : "You are on"}
        statusTitle={
          !paid
            ? "TechDesk, free forever"
            : ended
              ? `${TIER_META[licence.tier]?.label || meta.label} has ended`
              : `${meta.label} is on`
        }
        statusLine={
          !paid
            ? "A whole working shop, free, for as long as you like. A plan opens the rest of it."
            : ended
              ? `It ended on ${humanDate(licence.expiresAt)}. Renew to switch it back on — every record is still here.`
              : running
                ? `Runs until ${humanDate(licence.expiresAt)}${left !== null && left <= 30 ? ` — ${left} day${left === 1 ? "" : "s"} left` : ""}.${upgradeOptions.length === 0 ? " Every feature is open on this phone." : ""}`
                : upgradeOptions.length === 0
                  ? `Every feature is open on this phone.${newest ? ` Unlocked ${humanDate(newest.at)}.` : ""}`
                  : `Every ${meta.label.replace("TechDesk ", "").toLowerCase()} feature is open on this phone.`
        }
        statusTone={paid ? "accent" : "calm"}
        period={testing || billing || phonePlans.length === 0 ? null : period}
        onPeriod={setPeriod}
        periodNote={
          testing || billing || phonePlans.length === 0
            ? null
            : period === "yearly"
              ? "A year is paid by transfer: send your PIN and we send the code back."
              : "A month can be paid by card, transfer or USSD, right here."
        }
        plans={phonePlans}
        chosen={phoneChosen}
        onPick={(candidate) => pick(candidate)}
        extras={phoneExtras}
        methods={phoneMethods}
        payOpen={payStep !== "idle"}
        paySlot={phonePay}
        freeSlot={phoneFree}
        codeSlot={phoneCode}
        branchSlot={phoneBranches}
        note={note || trialNote || null}
        helpSlot={phoneHelp}
        onBack={() => { if (payStep !== "idle") { resetPay(); return; } goBack(); }}
        onClose={onClose}
      />
    );
  }

  return (
    <div
      // Tapping the dark area closes this. Every other sheet on the phone
      // already did (MoreSheet, MobileMenu, MobileNotices, the signature
      // pad); this one did not, so the dim looked the same but behaved
      // differently, and the only ways out were the X and the Back arrow
      // INSIDE the panel. With a second thing open over it that reads as
      // being stuck behind two layers with nothing to tap. e.target ===
      // e.currentTarget so a tap that began on the panel does not count.
      // Closes the whole thing rather than stepping back a view: the dark
      // area is the page showing through, so a tap on it means "back to
      // the page", not "back one screen".
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="td-overlay fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-6 overflow-y-auto"
    >
      <div className={`w-full max-w-sm rounded-2xl p-6 my-auto ${t.cardBg}`}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            {chosenTier || branchForm || view !== "home" ? (
              <button
                onClick={goBack}
                className={`${t.textMuted} shrink-0`}
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <ShieldCheck
                className={`w-5 h-5 shrink-0 ${paid ? "text-emerald-500" : t.textPrimary}`}
              />
            )}
            <h2 className={`text-lg font-bold ${t.textPrimary}`}>
              {chosenTier
                ? renewing ? `Renew ${chosen.label}` : `Upgrade to ${chosen.label}`
                : branchForm
                ? "Add branches"
                : view === "pay"
                ? billing ? "Pay with Google Play" : "Pay online"
                : view === "code"
                ? "Enter your code"
                : paid
                ? `${meta.label} is on`
                : "Unlock more of TechDesk"}
            </h2>
          </div>
          <button onClick={onClose} className={`${t.textMuted} shrink-0`} aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!chosenTier && view === "home" && (
          paid ? (
            <p className={`text-sm mb-4 ${t.textSecondary}`}>
              {upgradeOptions.length > 0
                ? `Every ${meta.label.replace("TechDesk ", "").toLowerCase()} feature is open on this computer.`
                : "Every feature is open on this computer. Thank you for supporting TechDesk."}
              {running
                ? ` Your plan runs until ${humanDate(licence.expiresAt)}${left !== null && left <= 30 ? ` — ${left} day${left === 1 ? "" : "s"} left` : ""}.`
                : newest ? ` Unlocked ${humanDate(newest.at)}.` : ""}
            </p>
          ) : (
            <p className={`text-sm mb-4 ${t.textSecondary}`}>
              {licence?.found && !running && boughtTier !== "free"
                ? `Your ${TIER_META[licence.tier]?.label || "plan"} plan ended on ${humanDate(licence.expiresAt)}. Renew to switch it back on — your records are all still here.`
                : <>You&rsquo;re on {meta.label} &mdash; a whole working shop, free, forever. This is where you open the rest.</>}
            </p>
          )
        )}

        {/* The first screen: two buttons, nothing else to read. */}
        {!chosenTier && !branchForm && view === "home" && (
          <div className={`grid ${PLAY_STORE && !billing ? "grid-cols-1" : "grid-cols-2"} gap-3 mb-4`}>
            {(!PLAY_STORE || billing) && (
              <button type="button" onClick={() => setView("pay")}
                className={`flex flex-col items-center justify-center gap-2 text-center px-3 py-5 rounded-2xl ${t.insetBg}`}>
                <span className="w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center"><CreditCard className="w-6 h-6" /></span>
                <span className={`text-sm font-bold ${t.textPrimary}`}>{billing ? "Pay with Google Play" : "Pay online"}</span>
                <span className={`text-[11px] leading-tight ${t.textMuted}`}>{billing ? "Your Google account" : "Card, transfer or USSD"}</span>
              </button>
            )}
            <button type="button" onClick={() => setView("code")}
              className={`flex flex-col items-center justify-center gap-2 text-center px-3 py-5 rounded-2xl ${t.insetBg}`}>
              <span className="w-12 h-12 rounded-full bg-indigo-600 text-white flex items-center justify-center"><KeyRound className="w-6 h-6" /></span>
              <span className={`text-sm font-bold ${t.textPrimary}`}>I have a code</span>
              <span className={`text-[11px] leading-tight ${t.textMuted}`}>Enter the code for your PIN</span>
            </button>
          </div>
        )}

        {/* Pay online: the three things a shop can buy, always in the same
            place. The ones that don't apply to this device say why. */}
        {!chosenTier && !branchForm && view === "pay" && [
          // On Google Play, buying the plan you're on is the renewal: another month on top.
          { id: "business", label: tier === "business" && billing ? "Renew Business" : "Activate Business", price: prices.business?.amount, per: "a month",
            off: tier === "enterprise" ? "You're on Enterprise" : tier === "business" && !billing ? "You're on Business" : null, go: () => (billing ? playBuy("business") : pick("business")) },
          { id: "enterprise", label: tier === "enterprise" && billing ? "Renew Enterprise" : "Activate Enterprise", price: prices.enterprise?.amount, per: "a month",
            off: tier === "enterprise" && !billing ? "You're on Enterprise" : tier === "business" ? "You're on Business: use Upgrade below" : null, go: () => (billing ? playBuy("enterprise") : pick("enterprise")) },
          { id: "upgrade", label: "Upgrade Business → Enterprise", price: tier === "business" && !billing ? priceFor("enterprise") : prices.upgrade_enterprise?.amount, per: "for the rest of your Business month",
            off: tier === "free" ? "For shops already on Business" : tier === "enterprise" ? "You're on Enterprise" : null, go: () => (billing ? playBuy("upgrade") : pick("enterprise")) },
        ].map((o) => (
          <button key={o.id} type="button" onClick={o.go} disabled={!!o.off || !!playBusy}
            className={`w-full flex items-center justify-between gap-3 text-left px-4 py-3.5 rounded-xl mb-3 disabled:opacity-50 ${t.insetBg}`}>
            <span className="min-w-0">
              <span className={`block font-semibold ${t.textPrimary}`}>{o.label}</span>
              <span className={`block text-xs font-semibold mt-0.5 ${t.textSecondary}`}>
                {o.off ? o.off
                  : playBusy === o.id ? "Waiting for Google Play…"
                  : billing ? <>{playPrices[billing.ids[o.id]] || usd(o.price)} {o.per}</>
                  : testing ? "Free while we test" : <>{usd(o.price)} {o.per}</>}
              </span>
            </span>
            {!o.off && <ChevronRight className={`w-4 h-4 shrink-0 ${t.textMuted}`} aria-hidden="true" />}
          </button>
        ))}

        {!chosenTier && view === "pay" && billing && payError && <p className="text-xs text-red-500 mb-3">{payError}</p>}

        {!chosenTier && view === "pay" && !billing && !branchForm && renewTier && !testing && (
          <button
            onClick={() => pick(renewTier, { renew: true })}
            className={`w-full flex items-center justify-between gap-3 text-left px-4 py-3.5 rounded-xl mb-3 ${t.insetBg}`}
          >
            <span className="min-w-0">
              <span className={`block font-semibold ${t.textPrimary}`}>Renew {TIER_META[renewTier].label}</span>
              <span className={`block text-xs mt-0.5 ${t.textMuted}`}>
                {usd(prices[renewTier]?.amount)} for another month{running ? `, added on after ${humanDate(licence.expiresAt)}` : ""}
              </span>
            </span>
            <RefreshCw className={`w-4 h-4 shrink-0 ${t.textMuted}`} aria-hidden="true" />
          </button>
        )}

        {!chosenTier && view === "pay" && !billing && tier === "enterprise" && testing && (
          <p className={`text-xs mb-3 ${t.textMuted}`}>
            Head-office branches are unlimited while TechDesk is being tested.
          </p>
        )}

        {!chosenTier && view === "pay" && !billing && tier === "enterprise" && !branchForm && !testing && (
          <button
            onClick={() => { setBranchForm(true); resetPay(); }}
            className={`w-full flex items-center justify-between gap-3 text-left px-4 py-3.5 rounded-xl mb-3 ${t.insetBg}`}
          >
            <span className="min-w-0">
              <span className={`block font-semibold ${t.textPrimary}`}>Add head-office branches</span>
              <span className={`block text-xs mt-0.5 ${t.textMuted}`}>
                2 are included. {usd(prices.branch?.amount)} a month for each one after that.
              </span>
            </span>
            <Building2 className={`w-4 h-4 shrink-0 ${t.textMuted}`} aria-hidden="true" />
          </button>
        )}

        {!chosenTier && branchForm && (
          <div className={`rounded-xl p-4 mb-4 ${t.insetBg}`}>
            <label htmlFor="branch-hq" className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>
              Your head office&rsquo;s email or phone
            </label>
            <input
              id="branch-hq"
              value={branchHq}
              onChange={(e) => { setBranchHq(e.target.value); setPayError(""); }}
              placeholder="hq@yourshop.com or 0803…"
              className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none mb-3 ${t.inputBg}`}
            />
            <label htmlFor="branch-qty" className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>
              How many extra branches
            </label>
            <div className="flex items-center gap-3 mb-3">
              <input
                id="branch-qty"
                type="number"
                min={1}
                max={50}
                value={branchQty}
                onChange={(e) => setBranchQty(Math.max(1, Math.min(50, Math.trunc(Number(e.target.value) || 1))))}
                className={`w-20 rounded-xl px-3 py-2.5 text-sm outline-none ${t.inputBg}`}
              />
              <span className={`text-sm font-semibold ${t.textPrimary}`}>
                {usd((prices.branch?.amount || 0) * branchQty)} a month
              </span>
            </div>
            {payStep === "idle" && (
              <div className="flex gap-2">
                <button
                  onClick={() => (branchHq.trim() ? setPayStep("email") : setPayError("Enter your head office's email or phone."))}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-semibold ${t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"}`}
                >
                  Continue
                </button>
                <button onClick={() => { setBranchForm(false); resetPay(); }} className={`px-4 py-2.5 rounded-xl text-sm font-medium ${t.pillBg}`}>
                  Cancel
                </button>
              </div>
            )}
            {payStep === "idle" && payError && <p className="text-xs text-red-500 mt-2">{payError}</p>}
          </div>
        )}

        {/* Everything below is that one tier's own page -- what it adds, then
            the one way to pay for it. */}
        {(chosenTier || branchForm) && (
          <>
            {chosenTier && renewing && (
              <div className={`rounded-xl p-4 mb-4 text-sm ${t.insetBg} ${t.textSecondary}`}>
                Another month of {chosen.label} for {usd(prices[chosenTier]?.amount)}
                {running ? `, added on after ${humanDate(licence.expiresAt)} so you lose nothing by renewing early.` : ", starting today."}
              </div>
            )}

            {chosenTier && !renewing && gains.length > 0 && (
              <div className={`rounded-xl p-4 mb-4 ${t.insetBg}`}>
                <ul className={`text-sm space-y-1.5 ${t.textSecondary}`}>
                  {gains.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <p className={`text-xs mt-3 ${t.textMuted}`}>
                  {testing
                    ? "Free while TechDesk is being tested."
                    : productFor(chosenTier) === "upgrade" && !renewing
                      ? `${usd(priceFor(chosenTier))} for the rest of your Business month, then ${usd(prices.enterprise?.amount)} a month.`
                      : `${usd(prices[chosenTier]?.amount)} a month.`}{" "}
                  {"Charged in Naira at the day\u2019s rate; your bank converts it. "}
                  Your records stay exactly where they are &mdash; nothing to download, nothing to reinstall.
                </p>
              </div>
            )}

            {chosenTier && testing && !renewing && (payStep === "idle" || payStep === "paying") && (
              <>
                <button
                  onClick={upgradeFree}
                  disabled={payStep === "paying"}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold mb-2 disabled:opacity-60 ${
                    t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"
                  }`}
                >
                  <Check className="w-4 h-4" /> {payStep === "paying" ? "Upgrading…" : "Upgrade free while we test"}
                </button>
                <p className={`text-xs mb-4 text-center ${t.textMuted}`}>
                  No payment is taken during testing. Paid plans start later.
                </p>
                {payError && <p className="text-xs text-red-500 mb-3">{payError}</p>}
              </>
            )}

            {chosenTier && !testing && payStep === "idle" && (
              <button
                onClick={() => setPayStep("email")}
                className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold mb-4 ${
                  t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"
                }`}
              >
                <CreditCard className="w-4 h-4" /> Pay with card, bank transfer or USSD
              </button>
            )}

            {payStep === "email" && (
              <div className={`rounded-xl p-4 mb-4 ${t.insetBg}`}>
                <label htmlFor="pay-email" className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>
                  Email for the receipt
                </label>
                <input
                  id="pay-email"
                  type="email"
                  value={payEmail}
                  onChange={(e) => { setPayEmail(e.target.value); setPayError(""); }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none mb-3 ${t.inputBg}`}
                />
                {!branchForm && (
                  <>
                    <label htmlFor="pay-promo" className={`text-sm font-medium block mb-1.5 ${t.textPrimary}`}>
                      Promo code <span className={`font-normal ${t.textMuted}`}>(optional)</span>
                    </label>
                    <input
                      id="pay-promo"
                      type="text"
                      value={promo}
                      onChange={(e) => { setPromo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20)); setPayError(""); }}
                      placeholder="e.g. LAUNCH20"
                      autoComplete="off"
                      className={`w-full rounded-xl px-4 py-2.5 text-sm outline-none mb-3 tracking-wider ${t.inputBg}`}
                    />
                  </>
                )}
                {payError && <p className="text-xs text-red-500 mb-3">{payError}</p>}
                <div className="flex gap-2">
                  <button
                    onClick={startPayment}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-semibold ${
                      t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"
                    }`}
                  >
                    Continue to payment
                  </button>
                  <button
                    onClick={resetPay}
                    className={`px-4 py-2.5 rounded-xl text-sm font-medium ${t.pillBg}`}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {(payStep === "paying" || payStep === "confirming") && (
              <div className={`rounded-xl p-4 mb-4 text-sm ${t.insetBg} ${t.textSecondary}`}>
                {payStep === "paying" ? "Opening secure checkout…" : "Confirming your payment…"}
              </div>
            )}

            {(payStep === "waiting" || payStep === "failed") && (
              <div className={`rounded-xl p-4 mb-4 ${t.insetBg}`}>
                <p className="text-sm text-red-500 mb-1">{payError}</p>
                {payTxRef && (
                  <p className={`text-xs mb-3 ${t.textMuted}`}>Reference: {payTxRef}</p>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={() => (payStep === "waiting" ? claim(payTxRef) : setPayStep("email"))}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-semibold ${
                      t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"
                    }`}
                  >
                    {payStep === "waiting" ? "Check again" : "Try again"}
                  </button>
                  <button onClick={resetPay} className={`px-4 py-2.5 rounded-xl text-sm font-medium ${t.pillBg}`}>
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {note && <p className={`text-sm text-emerald-600 mb-4`}>{note}</p>}
        {trialNote && !chosenTier && <p className={`text-sm text-emerald-600 mb-4`}>{trialNote}</p>}

        {/* Only once there is a progression to show, and only on the plans
            screen -- a single tier's own page is not the place to recap the
            whole account's history. */}
        {!chosenTier && unlocks.length > 1 && (
          <div className={`text-xs mb-4 ${t.textMuted}`}>
            {unlocks.map((u) => (
              <div key={u.tier}>
                {TIER_META[u.tier]?.label || u.tier} unlocked {humanDate(u.at)}
              </div>
            ))}
          </div>
        )}

        {/* I have a code: this device's PIN, and the box for the code made for it. */}
        {!chosenTier && !branchForm && view === "code" && (
          <>
            <div className={`rounded-xl p-4 mb-3 text-center ${t.insetBg}`}>
              <div className={`text-xs font-semibold uppercase tracking-wider ${t.textMuted}`}>Your PIN</div>
              <div className={`font-mono text-3xl font-bold tracking-[0.2em] mt-1 ${t.textPrimary}`}>{pin || "…"}</div>
              <p className={`text-xs mt-2 ${t.textMuted}`}>No code yet? Send this PIN to TechDesk, pay, and we send you the code for it.</p>
              <a href={`https://wa.me/2348076911614?text=${encodeURIComponent(`Hello TechDesk, my PIN is ${pin || ""}. I'd like ${tier === "business" ? "to upgrade to Enterprise" : "an activation code"}.`)}`}
                target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-2 text-sm font-semibold px-3 py-1.5 rounded-full bg-emerald-500 text-white">
                <MessageCircle className="w-4 h-4" /> Send PIN on WhatsApp
              </a>
            </div>
            {/* What a plan costs, and the line to ring for one.
                NEVER in the Play build: Google does not allow an Android app
                to point a customer at a price it can pay anywhere except
                through Google Play, and a naira figure beside a WhatsApp
                number is exactly that. */}
            {!PLAY_STORE && (
              <div className={`rounded-xl p-4 mb-3 ${t.insetBg}`}>
                <div className={`text-sm font-semibold mb-2 ${t.textPrimary}`}>What a plan costs</div>
                <div className="flex flex-col gap-1.5">
                  {["business", "enterprise"].map((candidate) => (
                    <div key={candidate} className="flex items-baseline justify-between gap-3">
                      <span className={`text-sm ${t.textPrimary}`}>{TIER_META[candidate]?.label || candidate}</span>
                      <span className={`text-sm font-mono ${t.textSecondary}`}>
                        <span>{formatNaira(planPrice(candidate, "monthly"))}</span>
                        <span className={t.textMuted}>/month</span>
                        <span className={t.textMuted}>{" \u00b7 "}</span>
                        <span>{formatNaira(planPrice(candidate, "yearly"))}</span>
                        <span className={t.textMuted}>/year</span>
                      </span>
                    </div>
                  ))}
                </div>
                <p className={`text-xs mt-2 ${t.textMuted}`}>
                  A year is {monthsFree("business")} months free on Business. Send the PIN above to{" "}
                  <span className={`font-semibold ${t.textSecondary}`}>{OWNER_WHATSAPP_DISPLAY}</span> on WhatsApp and we send the code back.
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {["monthly", "yearly"].map((period) => (
                    <a
                      key={period}
                      href={buyLink(pin, tier === "business" ? "enterprise" : "business", period)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full ${t.pillBg}`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Ask for {period === "yearly" ? "a year" : "a month"}
                    </a>
                  ))}
                </div>
              </div>
            )}
            <CodeEntry t={t} pin={pin} showPin={false} open verifyCode={verifyCode} refreshLicence={refreshLicence}
              onApplied={(applied) => { setNote(applied); setView("home"); }} />
          </>
        )}

        <div className={`text-xs mb-2 ${t.textMuted}`}>
          {paid && upgradeOptions.length === 0
            ? "Moved to a new computer, or need help?"
            : "Paid already and it hasn't unlocked, or need help?"}
        </div>
        <div className="flex flex-col gap-2">
          <a href="tel:+2348076911614" className={`flex items-center gap-2 text-sm font-medium ${t.textPrimary}`}>
            <Phone className="w-4 h-4" /> +234 807 691 1614
          </a>
          <a href="mailto:techdeskapp@gmail.com" className={`flex items-center gap-2 text-sm ${t.textSecondary}`}>
            <Mail className="w-4 h-4" /> techdeskapp@gmail.com
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * "Have an activation code?" -- the PIN this device's codes are made for,
 * and a box to type one in. The code is checked on the device against its
 * own table (LicenseContext.verifyCode); nothing is sent anywhere.
 */
// Three shapes go in this one box:
//
//   TD26-XXXX-XXXX-XXXX-XXXX  a plan -- a month or a year
//   BUS-XXXX-XXXX-XXXX        a one-time code, checked by the server
//   XXXX-XXXX-XXXX            a code made for this device's PIN, for good
//
// The plan branch has to come first and must not be cut: the old code ended
// with a flat 14-character truncation, which silently made a 20-character
// plan code impossible to finish typing -- the box simply stopped accepting
// characters half way through, with nothing to say why.
function shapeCode(typed) {
  const clean = String(typed || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (clean.startsWith(PLAN_PREFIX)) {
    const body = clean.slice(PLAN_PREFIX.length, PLAN_PREFIX.length + PLAN_BODY);
    return [PLAN_PREFIX, ...(body.match(/.{1,4}/g) || [])].join("-");
  }
  const m = clean.match(/^(BUS|ENT|UPG)(.*)$/);
  if (m) return [m[1], ...(m[2].slice(0, 12).match(/.{1,4}/g) || [])].join("-");
  return formatCode(clean).slice(0, 14);
}

/** Is there enough typed in to be worth checking? One answer per shape. */
function codeComplete(typed) {
  const clean = String(typed || "").replace(/-/g, "");
  if (clean.startsWith(PLAN_PREFIX)) return clean.length === PLAN_PREFIX.length + PLAN_BODY;
  if (/^(BUS|ENT|UPG)/.test(clean)) return clean.length >= 15;
  return clean.length >= 12;
}

function CodeEntry({ t, pin, showPin = true, open: startOpen, big = false, cardClass, verifyCode, refreshLicence, onApplied }) {
  const [open, setOpen] = useState(startOpen);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function apply() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await verifyCode(code);
      if (!res.ok) {
        setMsg({ bad: true, text: res.message || "That code doesn't match this device. Check it was made for the PIN shown here." });
        return;
      }
      await refreshLicence?.();
      const label = TIER_META[res.tier]?.label || res.tier;
      // A plan code says when it ends on its own; a server licence says so
      // from the licence. Either way the shop is told the date, because
      // "it's on" without one is the thing they ring about in a month.
      const ends = res.endsAt || res.expiresAt;
      const until = ends ? ` until ${new Date(ends).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}` : "";
      const term = res.period ? ` for ${res.period === "yearly" ? "a year" : "a month"}` : "";
      setCode("");
      if (res.applied) {
        onApplied?.(`${label} is on${term}${until}. Thank you!`);
        setMsg({ bad: false, text: `${label} is on${term}${until}.` });
      } else if (res.spent) {
        // One code is one term. Say exactly that, and what to do next.
        setMsg({
          bad: true,
          text: `That code has already been used up. Each code is good for one ${res.period === "yearly" ? "year" : "month"} \u2014 send your PIN to get a new one.`,
        });
      } else {
        setMsg({ bad: false, text: `That ${label} code is already on this device${until}.` });
      }
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`w-full text-left text-sm font-medium underline underline-offset-2 mb-4 ${t.textSecondary}`}>
        Have an activation code?
      </button>
    );
  }
  return (
    <div className={`${big ? "rounded-[22px] p-5" : "rounded-xl p-4"} mb-4 ${cardClass || t.insetBg}`}>
      <div className={`${big ? "text-[15px]" : "text-sm"} font-semibold ${t.textPrimary}`}>Activation code</div>
      <p className={`text-xs mt-1 ${t.textSecondary}`}>
        Type the code TechDesk sent for this PIN. A plan code starts with {PLAN_PREFIX} and needs no internet at all.
      </p>
      {showPin && <p className={`text-xs mt-2 ${t.textMuted}`}>
        This device&rsquo;s PIN: <span className={`font-mono font-semibold tracking-wider ${t.textPrimary}`}>{pin || "…"}</span>
      </p>}
      <input
        aria-label="Activation code"
        value={code}
        onChange={(e) => { setCode(shapeCode(e.target.value)); setMsg(null); }}
        placeholder="XXXX-XXXX-XXXX"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        style={big ? { minHeight: TAP + 6 } : undefined}
        className={`w-full rounded-xl px-4 py-2.5 font-mono tracking-widest outline-none mt-2 ${big ? "text-[17px]" : "text-sm"} ${t.inputBg}`}
      />
      {msg && <p className={`text-xs mt-2 ${msg.bad ? "text-red-500" : "text-emerald-500"}`}>{msg.text}</p>}
      <button
        type="button"
        disabled={busy || !codeComplete(code)}
        onClick={apply}
        style={big ? { minHeight: TAP + 6 } : undefined}
        className={`w-full py-2.5 rounded-xl font-semibold mt-3 disabled:opacity-40 ${big ? "text-[16px]" : "text-sm"} ${t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"}`}
      >
        {busy ? "Checking…" : "Apply code"}
      </button>
    </div>
  );
}
