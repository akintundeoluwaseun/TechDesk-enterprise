import React from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import { useThemeTokens } from "../../lib/ThemeContext";
import { useLicense } from "../../lib/LicenseContext";
import { openActivation } from "../../lib/activationPrompt";
import { PLAY_STORE } from "../../lib/store";
import { Prices } from "../../components/PlanGate";
import { TIER_META } from "@techdesk/editions";

// What this shop is on, and what the other plans cost.
//
// The prices used to live only behind a wall: the upgrade panel, the lock
// screen, or the activation modal if you went looking. So the one shop that
// never saw them was the shop still inside its trial -- the shop actually
// deciding whether to pay. A price you cannot find is a price you cannot
// agree to, so it lives here too, in a tab that is never locked, on every
// shell, whatever the shop is paying.
//
// Nothing here renders naira on Play. Google takes its own cut through its
// own billing and forbids pointing around it, so that build says "manage it
// in Play" and leaves the numbers out, exactly as the rest of the app does.

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** One line that says where this shop actually stands today. */
function useStanding() {
  const {
    plansLive, mode, plan, planDaysLeft, planEndsAt, tier,
    trialDays, trialDaysLeft, onLegacyGrace, legacyDaysLeft,
  } = useLicense();

  if (!plansLive) {
    return {
      heading: "Everything is open",
      detail: "This copy has no plan codes in it yet, so nothing is counting down and nothing is locked.",
    };
  }
  if (onLegacyGrace) {
    return {
      heading: "Bought outright",
      detail: legacyDaysLeft > 0
        ? `You paid for TechDesk once, so you keep everything for ${plural(legacyDaysLeft, "day")} more while we change over.`
        : "Your changeover time is up. A month or a year keeps everything open.",
    };
  }
  if (plan) {
    const ends = planEndsAt ? new Date(planEndsAt) : null;
    const on = ends && !Number.isNaN(ends.getTime()) ? ` It runs out on ${ends.toLocaleDateString()}.` : "";
    return {
      heading: `${TIER_META[plan.tier]?.label || plan.tier} — ${plan.period === "yearly" ? "a year" : "a month"}`,
      detail: `${plural(planDaysLeft, "day")} left.${on} Put in another code any time and the days add on.`,
    };
  }
  // A shop can hold a tier without a running term: an unlock from before the
  // TD26 codes, or one put on by hand. `plan` is null for those, so this fell
  // all the way through to the trial line below -- which told an unlocked
  // Enterprise shop "Trial. 0 days left of your 7 days. Everything is open
  // until then.", while the sidebar two inches away correctly read TechDesk
  // Enterprise. Two answers to "what have I got?" on one screen, and the
  // wrong one was the one in the box headed YOUR PLAN.
  //
  // It sits after `plan` so a running term still shows its own days, and
  // before the three doors below because a paid tier is always mode "full".
  if (tier && tier !== "free") {
    return {
      heading: TIER_META[tier]?.label || tier,
      detail: "This device is unlocked, and nothing is counting down. A code adds a month or a year on top whenever you want one.",
    };
  }
  if (mode === "locked") {
    return {
      heading: "Trial finished",
      detail: `Your ${plural(trialDays, "day")} are up. A code opens the shop again where you left it — nothing has been deleted.`,
    };
  }
  if (mode === "limited") {
    return {
      heading: "Free",
      detail: "A sale, a repair and two receipts a month, for as long as you like. A plan opens the rest.",
    };
  }
  // Never "0 days left ... everything is open until then". A trial with
  // nothing left is finished, whatever shell is asking.
  if (trialDaysLeft <= 0) {
    return {
      heading: "Trial finished",
      detail: `Your ${plural(trialDays, "day")} are up. A code opens the shop again where you left it \u2014 nothing has been deleted.`,
    };
  }
  return {
    heading: "Trial",
    detail: `${plural(trialDaysLeft, "day")} left of your ${plural(trialDays, "day")}. Everything is open until then.`,
  };
}

export default function PlanTab() {
  const t = useThemeTokens();
  const { pin, tier } = useLicense();
  const standing = useStanding();

  return (
    <div className="space-y-4 max-w-2xl">
      <div className={`rounded-2xl p-6 ${t.cardBg}`}>
        <div className="flex items-center gap-2 mb-1">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span className={`text-xs font-semibold uppercase tracking-wider ${t.textMuted}`}>Your plan</span>
        </div>
        <h2 className={`text-xl font-bold ${t.textPrimary}`}>{standing.heading}</h2>
        <p className={`text-sm mt-1 ${t.textSecondary}`}>{standing.detail}</p>

        <div className={`rounded-xl p-4 mt-4 ${t.insetBg}`}>
          <div className={`text-xs font-semibold uppercase tracking-wider ${t.textMuted}`}>Your PIN</div>
          <div className={`text-lg font-mono font-semibold mt-0.5 ${t.textPrimary}`}>{pin || "…"}</div>
          <p className={`text-xs mt-1 ${t.textMuted}`}>
            This is how we know which shop to open. Read it out when you ask for a code.
          </p>
        </div>

        <button
          type="button"
          onClick={openActivation}
          className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl mt-4 ${
            t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> I have a code
        </button>
      </div>

      <div className={`rounded-2xl p-6 ${t.cardBg}`}>
        <h3 className={`text-base font-semibold mb-1 ${t.textPrimary}`}>What the plans cost</h3>
        {PLAY_STORE ? (
          <p className={`text-sm ${t.textSecondary}`}>
            Your subscription is handled by Google Play. Open the Play Store app, tap your picture, then Payments and
            subscriptions, to see what you are on and what it costs.
          </p>
        ) : (
          <>
            <p className={`text-sm mb-4 ${t.textSecondary}`}>
              Pay for a month or a year. No card is needed and it works with no data at all — we send you a code, you
              type it in once, and the shop opens.
            </p>
            <Prices t={t} pin={pin} tier={tier} />
          </>
        )}
      </div>
    </div>
  );
}
