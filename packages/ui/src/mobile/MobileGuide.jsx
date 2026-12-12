import React from "react";
import { useMobileTokens, ACCENT, ACCENT_SHADOW, Grabber, ToolClose } from "./kit";
import { TAP } from "../lib/icons";

/**
 * What TechDesk is, on a phone.
 *
 * The desktop version is a dialog in the middle of the screen with eight
 * paragraphs run together down one column, each behind a grey 32px tile,
 * and a list of keyboard shortcuts under them. A phone has no keyboard
 * and no patience for eight paragraphs: what someone opening this wants
 * is to find the part of the app they are looking for.
 *
 * So each place in the app is its own card, named in bold first and
 * explained under it, with its own colour -- the same colours those
 * places use elsewhere in the app, so the guide teaches the colour as
 * well as the name. What a plan adds is a line inside the card, not a
 * sales pitch in the margin.
 */
export default function MobileGuide({ steps, dontShowAgain, onDontShowAgain, onStartTour, onClose }) {
  const m = useMobileTokens();

  return (
    <div
      className="td-tool md:hidden fixed inset-0 z-[60] flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="How to use TechDesk"
    >
      <button type="button" aria-label="Close the guide" className="td-fade absolute inset-0 bg-black/55" onClick={onClose} />

      <div
        className={`td-sheet relative rounded-t-[28px] max-h-[92vh] flex flex-col overflow-hidden ${
          m.dark ? "bg-neutral-900" : "bg-neutral-100"
        }`}
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <Grabber />

        <div className="shrink-0 flex items-start gap-3 px-5 pt-1 pb-3">
          <span className="min-w-0 flex-1">
            <span className={`block text-[20px] font-bold tracking-[-0.02em] ${m.title}`}>How to use TechDesk</span>
            <span className={`block text-[13px] mt-0.5 ${m.muted}`}>
              {steps.length} places, and what each one is for
            </span>
          </span>
          <ToolClose onClose={onClose} />
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-2">
          <ul className="flex flex-col gap-2">
            {steps.map(({ icon: Icon, name, what, extra, tone }) => (
              <li key={name} className={`rounded-[20px] px-3.5 py-3.5 flex gap-3.5 ${m.surface}`}>
                <span className={`grid place-items-center w-11 h-11 shrink-0 rounded-[14px] ${tone}`}>
                  <Icon className="w-[21px] h-[21px]" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] font-bold ${m.title}`}>{name}</span>
                  <span className={`block text-[13.5px] leading-relaxed mt-0.5 ${m.body}`}>{what}</span>
                  {extra && (
                    <span className={`block text-[12.5px] leading-relaxed mt-1.5 ${m.muted}`}>{extra}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className={`shrink-0 px-4 pt-2.5 border-t ${m.hairline}`}>
          <label
            className="flex items-center gap-3 px-1 cursor-pointer"
            style={{ minHeight: TAP }}
          >
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => onDontShowAgain(e.target.checked)}
              className="w-5 h-5 rounded"
            />
            <span className={`text-[14px] ${m.body}`}>Don&rsquo;t show this when TechDesk opens</span>
          </label>

          <div className="flex gap-2 mt-1">
            {onStartTour && (
              <button
                type="button"
                onClick={onStartTour}
                style={{ minHeight: TAP + 6 }}
                className={`flex-1 rounded-[18px] text-[15px] font-semibold ${m.surface} ${m.title}`}
              >
                Show me around
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{ minHeight: TAP + 6, background: ACCENT, boxShadow: ACCENT_SHADOW }}
              className="flex-1 rounded-[18px] text-[15px] font-semibold text-white"
            >
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
