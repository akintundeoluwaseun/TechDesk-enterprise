import React from "react";
import { Clock, MessageCircle } from "lucide-react";
import { useThemeTokens } from "../lib/ThemeContext";
import { useLicense } from "../lib/LicenseContext";
import { openActivation } from "../lib/activationPrompt";
import { PLAY_STORE } from "../lib/store";
import { buyLink } from "../lib/planPrices";

// The line along the top that says a clock is running.
//
// Three things can be counting down, and only ever one of them at a time:
//
//   A shop that bought TechDesk outright, before plans existed. They keep
//   everything for a month from the day their own copy updated, and they are
//   told so from the first morning rather than discovering it on the last.
//   This is the one that matters most: these are the people who already paid,
//   and finding out by being locked out would be the end of the relationship.
//
//   A plan with a week or less to go, so a renewal is a decision made at a
//   quiet moment instead of mid-sale.
//
//   The desktop trial, in its last three days.
//
// Nothing shows at all when there is nothing to say, which is almost always.
const SOON_DAYS = 7;
const TRIAL_SOON_DAYS = 3;

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export default function PlanBanner() {
  const t = useThemeTokens();
  const { plansLive, onLegacyGrace, legacyDaysLeft, plan, planDaysLeft, mode, trialDaysLeft, trialExpired, pin, tier } = useLicense();

  if (!plansLive || mode === "locked") return null;

  let message = null;
  let detail = null;

  if (onLegacyGrace) {
    message =
      legacyDaysLeft > 0
        ? `You bought TechDesk outright, so you keep everything for ${plural(legacyDaysLeft, "day")} more.`
        : "Your outright purchase has moved to a plan.";
    detail = "After that it moves to a monthly or yearly plan. Put in a code any time and this goes away.";
  } else if (plan && planDaysLeft <= SOON_DAYS) {
    message =
      planDaysLeft > 0
        ? `Your plan ends in ${plural(planDaysLeft, "day")}.`
        : "Your plan has ended.";
    detail = "Send your PIN for the next code and it carries straight on.";
  } else if (mode === "full" && !plan && !trialExpired && trialDaysLeft <= TRIAL_SOON_DAYS && trialDaysLeft > 0) {
    message = `${plural(trialDaysLeft, "day")} left of your trial.`;
    detail = "Put in a code before it runs out and nothing stops.";
  }

  if (!message) return null;

  return (
    <div className={`mx-4 mt-3 md:mx-6 rounded-xl px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-2 ${t.insetBg}`}>
      <Clock className="w-4 h-4 shrink-0 text-amber-500" />
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${t.textPrimary}`}>{message}</p>
        <p className={`text-xs ${t.textMuted}`}>{detail}</p>
      </div>
      <div className="flex gap-2 shrink-0">
        <button
          type="button"
          onClick={openActivation}
          className={`text-xs font-semibold px-3 py-1.5 rounded-full ${t.dark ? "bg-white text-black" : "bg-neutral-900 text-white"}`}
        >
          I have a code
        </button>
        {!PLAY_STORE && (
          <a
            href={buyLink(pin, tier === "business" ? "enterprise" : "business", "monthly")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-500 text-white"
          >
            <MessageCircle className="w-3.5 h-3.5" /> Ask for one
          </a>
        )}
      </div>
    </div>
  );
}
