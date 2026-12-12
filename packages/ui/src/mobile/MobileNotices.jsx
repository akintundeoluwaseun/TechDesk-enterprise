import React from "react";
import { X, BellOff, ChevronRight } from "lucide-react";
import { useMobileTokens } from "./kit";
import { TAP } from "../lib/icons";

/**
 * What needs you, on a phone.
 *
 * This was a card that dropped from the very top of the screen with a
 * 14px header, a `text-xs` Clear button and a 16px X in the far corner --
 * a web notification tray, hung off the bell, every control out of thumb
 * reach and under the finger's own size. The menu beside it is a sheet you
 * pull up; this is the same sheet, so the two app-wide panels behave like
 * one app instead of two widgets.
 *
 * Each notice is a card, not a table row: what happened in plain words
 * first, when it happened under it, and a dot only on the ones that came
 * in since you last looked. Clearing is a deliberate, thumb-sized button
 * at the foot, never a small word next to the close button -- glancing at
 * the bell should not be able to wipe the list.
 */
export default function MobileNotices({
  feed = [],
  unread = 0,
  isFresh = () => false,
  styleFor,
  timeAgo,
  onClear,
  onSeeAll,
  onClose,
}) {
  const m = useMobileTokens();

  return (
    <div
      className="md:hidden fixed inset-0 z-50 flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="What needs you"
    >
      <button
        type="button"
        aria-label="Close notifications"
        className="td-fade absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      <div
        className={`td-sheet relative rounded-t-[28px] max-h-[88vh] flex flex-col overflow-hidden ${
          m.dark ? "bg-neutral-900" : "bg-neutral-100"
        }`}
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="shrink-0 pt-2.5 pb-1 grid place-items-center">
          <span className={`w-10 h-1 rounded-full ${m.dark ? "bg-white/20" : "bg-neutral-300"}`} aria-hidden="true" />
        </div>

        <div className="shrink-0 flex items-start gap-3 px-5 pt-1 pb-3">
          <span className="min-w-0 flex-1">
            <span className={`block text-[19px] font-bold leading-tight ${m.title}`}>What needs you</span>
            <span className={`block text-[13px] mt-0.5 ${m.muted}`}>
              {unread > 0
                ? `${unread} came in since you last looked`
                : feed.length > 0
                  ? "You have seen all of these"
                  : "Nothing waiting"}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`shrink-0 -mr-2 grid place-items-center rounded-full ${m.muted}`}
            style={{ width: TAP, height: TAP }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-1">
          {feed.length === 0 ? (
            <div className="py-10 grid place-items-center text-center">
              <span
                className={`grid place-items-center w-14 h-14 rounded-2xl mb-3 ${
                  m.dark ? "bg-white/[0.06] text-neutral-400" : "bg-white text-neutral-400 border border-neutral-200"
                }`}
              >
                <BellOff className="w-6 h-6" />
              </span>
              <span className={`text-[15px] font-semibold ${m.title}`}>Nothing needs you</span>
              <span className={`text-[13px] mt-1 max-w-[16rem] leading-relaxed ${m.muted}`}>
                Low stock, money owed and anything else worth a look turns up here.
              </span>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {feed.map((item, i) => {
                const style = styleFor(item.type);
                const Icon = style.Icon;
                const fresh = isFresh(item);
                // Some notices have no time of their own -- low stock is a
                // state, not an event. Then it is the kind alone.
                const when = timeAgo(item.createdAt);
                return (
                  <li key={item.id || i} className={`rounded-2xl px-3.5 py-3 flex gap-3 ${m.surface}`}>
                    <span
                      className={`grid place-items-center w-10 h-10 shrink-0 rounded-full ${
                        m.dark ? style.dark : style.light
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[15px] font-semibold leading-snug ${m.title}`}>
                        {item.message}
                      </span>
                      <span className={`flex items-center gap-1.5 mt-1 text-[12px] ${m.muted}`}>
                        {fresh && (
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" aria-label="New" />
                        )}
                        {when ? `${style.label} \u00b7 ${when}` : style.label}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="shrink-0 px-4 pt-2 flex items-center gap-2">
          {feed.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className={`flex-1 rounded-2xl text-[14px] font-semibold ${m.surface} ${m.body}`}
              style={{ minHeight: TAP }}
            >
              Mark them all seen
            </button>
          )}
          <button
            type="button"
            onClick={onSeeAll}
            className={`flex-1 rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-1 ${m.surface} ${m.body}`}
            style={{ minHeight: TAP }}
          >
            See everything <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
