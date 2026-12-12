import React, { useEffect, useState } from "react";
import { ArrowLeft, X, Check, ChevronRight, KeyRound } from "lucide-react";
import { ACCENT, ACCENT_SHADOW, useMobileTokens } from "./kit";
import { TAP } from "../lib/icons";

/**
 * Paying for TechDesk, on a phone.
 *
 * What was here was one dialogue box floating in the middle of the screen
 * with everything in it at once: a paragraph, two square tiles, and behind
 * one of those a flat list of three grey rows -- "Activate Business $5 a
 * month", "Activate Enterprise $10 a month", "Upgrade Business ->
 * Enterprise" -- no sense of what any of them opens, no month-or-year to
 * choose, and the price in dollars. A shop cannot decide from that list;
 * it can only guess.
 *
 * So it is a flow now, one question per screen, the way a phone asks:
 *
 *   1. month or year, then the plans side by side, each with its price and
 *      the first things it opens;
 *   2. that plan on its own -- what it costs, everything it adds;
 *   3. how to pay for it, and then only the fields that way needs.
 *
 * Steps 2 and 3 are this component's own; which plan is picked, and every
 * payment state after "how", belong to the licence screen that owns the
 * money. Nothing here charges anything or decides a price.
 */
export default function MobilePlans({
  step = "plans",            // plans | code | branches
  title,
  statusEyebrow,
  statusTitle,
  statusLine,
  statusTone = "accent",     // accent | calm
  period,                    // "monthly" | "yearly", or null where there is no choice
  onPeriod,
  periodNote,
  plans = [],
  chosen = null,
  onPick,
  onBack,
  onClose,
  extras = [],               // renew, branches, "I have a code"
  methods = [],
  payOpen = false,           // a payment state is showing: hide the method cards
  paySlot = null,            // the email box, the waiting line, the error
  freeSlot = null,           // "free while we test"
  codeSlot = null,
  branchSlot = null,
  note,
  helpSlot = null,
}) {
  const m = useMobileTokens();
  // Within a chosen plan: its own page, then how to pay for it. The licence
  // screen resets the choice; this resets with it.
  const [stage, setStage] = useState("plan");
  useEffect(() => { setStage("plan"); }, [chosen?.tier]);
  useEffect(() => { if (payOpen) setStage("how"); }, [payOpen]);

  const onPlan = step === "plans" && chosen;
  const atHow = onPlan && stage === "how";

  function back() {
    if (atHow && !payOpen) return setStage("plan");
    onBack?.();
  }
  const first = step === "plans" && !chosen;

  return (
    <div className={`td-sheet fixed inset-0 z-[60] flex flex-col ${m.dark ? "bg-neutral-950" : "bg-neutral-100"}`}>
      <header className="flex items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 shrink-0">
        <button
          type="button"
          onClick={() => (first ? onClose?.() : back())}
          aria-label={first ? "Close" : "Back"}
          style={{ minWidth: TAP, minHeight: TAP }}
          className={`grid place-items-center rounded-full ${m.body}`}
        >
          {first ? <X className="w-6 h-6" strokeWidth={1.8} /> : <ArrowLeft className="w-6 h-6" strokeWidth={1.8} />}
        </button>
        <h1 className={`text-[17px] font-semibold truncate ${m.title}`}>
          {step === "code"
            ? "Enter your code"
            : step === "branches"
              ? "Add branches"
              : atHow
                ? "How would you like to pay?"
                : chosen
                  ? chosen.title
                  : title || "Your plan"}
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-8">
        {note && (
          <p className="text-[14px] font-semibold leading-snug mb-3 text-emerald-500">{note}</p>
        )}

        {/* ---------------------------------------------------- the picker */}
        {step === "plans" && !chosen && (
          <>
            <div
              className={`rounded-[22px] px-5 py-5 mb-4 ${statusTone === "accent" ? "" : m.surface}`}
              style={statusTone === "accent" ? { background: ACCENT, boxShadow: ACCENT_SHADOW } : undefined}
            >
              <span className={`block text-[11px] font-bold uppercase tracking-[0.12em] ${statusTone === "accent" ? "text-white/70" : m.muted}`}>
                {statusEyebrow}
              </span>
              <span className={`block text-[22px] font-bold leading-tight mt-1 ${statusTone === "accent" ? "text-white" : m.title}`}>
                {statusTitle}
              </span>
              {statusLine && (
                <span className={`block text-[13px] leading-snug mt-1.5 ${statusTone === "accent" ? "text-white/80" : m.muted}`}>
                  {statusLine}
                </span>
              )}
            </div>

            {/* A month or a year, before any price is read -- so the figures
                on the cards below are the ones the shop is choosing between,
                not a default they have to mentally convert. */}
            {period && (
              <div className={`flex rounded-2xl p-1 mb-2 ${m.sunk}`}>
                {[
                  { id: "monthly", label: "Monthly" },
                  { id: "yearly", label: "Yearly" },
                ].map((p) => {
                  const on = period === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onPeriod?.(p.id)}
                      aria-pressed={on}
                      style={{ minHeight: TAP }}
                      className={`flex-1 rounded-xl text-[14px] font-semibold transition-colors ${
                        on
                          ? m.dark ? "bg-neutral-700 text-white" : "bg-white text-neutral-900 shadow-sm"
                          : m.muted
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            )}
            {periodNote && <p className={`text-[12px] mb-3 px-1 ${m.muted}`}>{periodNote}</p>}

            <div className="flex flex-col gap-3">
              {plans.map((p) => (
                <button
                  key={p.tier}
                  type="button"
                  disabled={!!p.off}
                  onClick={() => onPick?.(p.tier)}
                  className={`w-full text-left rounded-[22px] px-4 pt-4 pb-3 disabled:opacity-60 ${m.surface}`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className={`text-[11px] font-bold uppercase tracking-[0.12em] ${m.muted}`}>
                      {p.eyebrow}
                    </span>
                    {p.badge && (
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white"
                        style={{ background: ACCENT }}
                      >
                        {p.badge}
                      </span>
                    )}
                  </span>

                  <span className="flex items-baseline gap-1.5 mt-1">
                    <span className={`text-[30px] font-bold leading-none tabular-nums ${m.title}`}>{p.price}</span>
                    <span className={`text-[13px] ${m.muted}`}>{p.per}</span>
                  </span>
                  {p.save && <span className="block text-[12px] font-semibold mt-1 text-emerald-500">{p.save}</span>}

                  <span className={`block mt-3 pt-3 border-t ${m.hairline}`}>
                    {(p.gains || []).slice(0, 3).map((line) => (
                      <span key={line} className="flex items-start gap-2 mb-1.5">
                        <Check className="w-4 h-4 mt-[2px] shrink-0 text-emerald-500" />
                        <span className={`text-[13px] leading-snug ${m.body}`}>{line}</span>
                      </span>
                    ))}
                  </span>

                  <span className="flex items-center justify-between gap-2 mt-1">
                    <span className={`text-[12px] ${m.muted}`}>
                      {p.off
                        ? p.off
                        : (p.gains || []).length > 3
                          ? `and ${p.gains.length - 3} more`
                          : "See everything it opens"}
                    </span>
                    {!p.off && <ChevronRight className={`w-5 h-5 shrink-0 ${m.muted}`} />}
                  </span>
                </button>
              ))}
            </div>

            {extras.length > 0 && (
              <div className={`mt-4 rounded-[22px] overflow-hidden ${m.surface}`}>
                {extras.map((x, i) => {
                  const Icon = x.icon || KeyRound;
                  return (
                    <button
                      key={x.id}
                      type="button"
                      onClick={x.onClick}
                      style={{ minHeight: TAP + 12 }}
                      className={`w-full flex items-center gap-3 text-left px-4 py-3 ${
                        i > 0 ? `border-t ${m.hairline}` : ""
                      }`}
                    >
                      <Icon className={`w-5 h-5 shrink-0 ${m.muted}`} />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[15px] font-semibold ${m.title}`}>{x.label}</span>
                        {x.sub && <span className={`block text-[12px] leading-snug ${m.muted}`}>{x.sub}</span>}
                      </span>
                      <ChevronRight className={`w-5 h-5 shrink-0 ${m.muted}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ------------------------------------------ one plan on its own */}
        {onPlan && stage === "plan" && (
          <>
            <div className="rounded-[22px] px-5 py-5 mb-4 text-white" style={{ background: ACCENT, boxShadow: ACCENT_SHADOW }}>
              <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">
                {chosen.eyebrow}
              </span>
              <span className="flex items-baseline gap-1.5 mt-1">
                <span className="text-[38px] font-bold leading-none tabular-nums">{chosen.price}</span>
                <span className="text-[14px] text-white/80">{chosen.per}</span>
              </span>
              {chosen.save && <span className="block text-[13px] font-semibold mt-1.5 text-white/90">{chosen.save}</span>}
            </div>

            {(chosen.gains || []).length > 0 && (
              <div className={`rounded-[22px] px-4 py-4 mb-3 ${m.surface}`}>
                <span className={`block text-[11px] font-bold uppercase tracking-[0.12em] mb-3 ${m.muted}`}>
                  What it opens
                </span>
                <ul className="flex flex-col gap-2.5">
                  {chosen.gains.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <span className="grid place-items-center w-5 h-5 mt-[1px] shrink-0 rounded-full bg-emerald-500/15">
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      </span>
                      <span className={`text-[14px] leading-snug ${m.body}`}>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {chosen.smallPrint && (
              <p className={`text-[12px] leading-relaxed mb-4 px-1 ${m.muted}`}>{chosen.smallPrint}</p>
            )}

            {freeSlot}

            {!freeSlot && (
              <button
                type="button"
                onClick={() => setStage("how")}
                style={{ minHeight: TAP + 8, background: ACCENT, boxShadow: ACCENT_SHADOW }}
                className="w-full rounded-2xl text-[16px] font-bold text-white"
              >
                {chosen.cta || `Pay ${chosen.price}`}
              </button>
            )}
          </>
        )}

        {/* --------------------------------------------------- how to pay */}
        {atHow && (
          <>
            <div className={`rounded-[22px] px-4 py-3.5 mb-3 flex items-center justify-between gap-3 ${m.surface}`}>
              <span className="min-w-0">
                <span className={`block text-[11px] uppercase tracking-wider ${m.muted}`}>Paying for</span>
                <span className={`block text-[15px] font-semibold truncate ${m.title}`}>{chosen.title}</span>
              </span>
              <span className={`text-[15px] font-bold tabular-nums shrink-0 ${m.title}`}>{chosen.price}</span>
            </div>

            {!payOpen && (
              <>
                <div className="flex flex-col gap-3">
                  {methods.map((x) => {
                    const Icon = x.icon;
                    const inner = (
                      <>
                        <span
                          className="grid place-items-center w-11 h-11 shrink-0 rounded-2xl text-white"
                          style={{ background: x.tone === "whatsapp" ? "#25D366" : ACCENT }}
                        >
                          {Icon && <Icon className="w-5 h-5" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[15px] font-semibold ${m.title}`}>{x.label}</span>
                          {x.sub && <span className={`block text-[12px] leading-snug ${m.muted}`}>{x.sub}</span>}
                        </span>
                        <ChevronRight className={`w-5 h-5 shrink-0 ${m.muted}`} />
                      </>
                    );
                    return x.href ? (
                      <a
                        key={x.id}
                        href={x.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={x.onClick}
                        style={{ minHeight: TAP + 20 }}
                        className={`flex items-center gap-3 rounded-[22px] px-4 py-3 ${m.surface}`}
                      >
                        {inner}
                      </a>
                    ) : (
                      <button
                        key={x.id}
                        type="button"
                        onClick={x.onClick}
                        style={{ minHeight: TAP + 20 }}
                        className={`w-full text-left flex items-center gap-3 rounded-[22px] px-4 py-3 ${m.surface}`}
                      >
                        {inner}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {paySlot}
          </>
        )}

        {/* ------------------------------------------------ I have a code */}
        {step === "code" && codeSlot}

        {/* ------------------------------------- extra head-office branches */}
        {step === "branches" && (
          <>
            {branchSlot}
            {paySlot}
          </>
        )}

        {helpSlot && <div className="mt-6">{helpSlot}</div>}
      </div>
    </div>
  );
}
