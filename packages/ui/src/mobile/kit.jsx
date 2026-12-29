import React from "react";
import { useThemeTokens } from "../lib/ThemeContext";
import { useCloseOnBack } from "../lib/useCloseOnBack";
import { TAP } from "../lib/icons";

// The phone's own kit.
//
// Everything in here exists because the app was a desktop app shrunk down:
// one set of pages, authored for a wide screen, reflowed narrower until it
// fitted. That is why a phone saw eight different icon sizes on one screen,
// tap targets at 34px, a toolbar of four competing controls in a 56px
// header, and tables that became ragged two-line rows.
//
// So the phone gets its own small vocabulary instead, and the pages below
// md are composed from it rather than from the desktop's cards and tables:
//
//   Screen        the ground, and the room the floating bar needs
//   ScreenTitle   one large title per screen, and one line of context
//   Surface       the only raised thing; one radius, one hairline
//   Chip          state as colour and a word, never a bare colour
//   FilterRow     the segmented/filter control, at 44px
//   Row           a list row whose whole width is the tap target
//   BottomAction  the one primary action, at thumb height
//
// The colour family is the app's: neutrals, the same blue, amber for
// anything to do with money owed or a plan. What changed is the structure.

// The accent. Written once here so the gradient on a button, the bar behind
// today's takings and the active tab are provably the same blue.
export const ACCENT = "linear-gradient(150deg, #2E6BFF 0%, #1D4FD8 100%)";
export const ACCENT_SHADOW = "0 12px 26px rgba(46,107,255,0.30)";

// What the floating bar occupies, measured from the bottom of the safe area:
// 74 of bar, 18 below it, 20 of air above it.
export const NAV_SPACE = 112;

/** The tokens the phone uses, derived from the shop's light/dark choice. */
export function useMobileTokens() {
  const t = useThemeTokens();
  const dark = t.dark;
  return {
    dark,
    // Light mode on a phone is read outdoors, in a shop, at arm's length.
    // The desktop's neutral-100 card on a neutral-200 page is nearly no
    // contrast at all out there, so the phone puts a white card on a soft
    // grey ground instead.
    ground: dark ? "bg-neutral-950" : "bg-neutral-100",
    surface: dark
      ? "bg-neutral-900 border border-white/[0.07]"
      : "bg-white border border-neutral-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
    sunk: dark ? "bg-neutral-800 border border-white/[0.06]" : "bg-neutral-50 border border-neutral-200",
    floating: dark
      ? "bg-neutral-900/92 border border-white/10 backdrop-blur"
      : "bg-white/92 border border-neutral-200 backdrop-blur",
    hairline: dark ? "border-white/[0.07]" : "border-neutral-200",
    title: dark ? "text-white" : "text-neutral-900",
    body: dark ? "text-neutral-200" : "text-neutral-800",
    muted: dark ? "text-neutral-400" : "text-neutral-500",
    onAccent: "text-white",
  };
}

/**
 * The ground every phone screen stands on, and the room the floating bar
 * needs underneath it. Pages used to end flush with the viewport and the
 * old bar sat on top of the last row.
 */
export function Screen({ children, className = "" }) {
  const m = useMobileTokens();
  return (
    <div
      className={`md:hidden min-h-screen ${m.ground} ${className}`}
      style={{ paddingBottom: `calc(${NAV_SPACE}px + env(safe-area-inset-bottom))` }}
    >
      {children}
    </div>
  );
}

/**
 * One large title per screen. A phone has no sidebar and no breadcrumb, so
 * the title is the only thing that says where you are -- which is why it is
 * 30px and not a 15px shop name shared by all eight pages.
 */
export function ScreenTitle({ title, sub, right }) {
  const m = useMobileTokens();
  return (
    <div
      className="flex items-start justify-between gap-3 px-5 pb-3"
      style={{ paddingTop: `calc(22px + env(safe-area-inset-top))` }}
    >
      <div className="min-w-0">
        <h1 className={`text-[30px] leading-[1.1] font-bold tracking-[-0.03em] ${m.title}`}>{title}</h1>
        {sub && <p className={`text-sm mt-1 ${m.muted}`}>{sub}</p>}
      </div>
      {right && <div className="shrink-0 flex items-center gap-2">{right}</div>}
    </div>
  );
}

/** The only raised surface on the phone: one radius, one hairline, no stack. */
export function Surface({ children, className = "", tone, onClick, as, ...rest }) {
  const m = useMobileTokens();
  const Tag = as || (onClick ? "button" : "div");
  const toned =
    tone === "accent"
      ? m.dark
        ? "bg-gradient-to-br from-blue-600/18 to-neutral-900 border border-blue-500/40"
        : "bg-gradient-to-br from-blue-50 to-white border border-blue-200"
      : tone === "warn"
        ? m.dark
          ? "bg-gradient-to-br from-amber-500/14 to-neutral-900 border border-amber-500/30"
          : "bg-gradient-to-br from-amber-50 to-white border border-amber-200"
        : tone === "good"
          ? m.dark
            ? "bg-gradient-to-br from-emerald-500/14 to-neutral-900 border border-emerald-500/30"
            : "bg-gradient-to-br from-emerald-50 to-white border border-emerald-200"
          : m.surface;
  return (
    <Tag
      type={Tag === "button" ? "button" : undefined}
      onClick={onClick}
      className={`rounded-[22px] ${toned} ${onClick ? "w-full text-left active:scale-[0.995] transition-transform" : ""} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

const CHIP_TONES = {
  good: { dark: "bg-emerald-500/18 text-emerald-300", light: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-400" },
  warn: { dark: "bg-amber-500/18 text-amber-300", light: "bg-amber-100 text-amber-700", dot: "bg-amber-400" },
  info: { dark: "bg-blue-500/18 text-blue-300", light: "bg-blue-100 text-blue-700", dot: "bg-blue-500" },
  plain: { dark: "bg-white/[0.07] text-neutral-300", light: "bg-neutral-100 text-neutral-600", dot: "bg-neutral-400" },
};

/**
 * State as a word in a coloured chip. Never a bare colour: a red dot alone
 * is unreadable to a colour-blind shop owner and meaningless to a new one.
 */
export function Chip({ tone = "plain", dot = false, children, className = "" }) {
  const m = useMobileTokens();
  const c = CHIP_TONES[tone] || CHIP_TONES.plain;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-[0.02em] ${
        m.dark ? c.dark : c.light
      } ${className}`}
    >
      {dot && <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />}
      {children}
    </span>
  );
}

/**
 * Filters and segmented controls, at the tap floor. These were the last
 * sub-44px controls on the phone: 34px tabs and 38px segments that you
 * aimed at rather than hit.
 */
export function FilterRow({ items, value, onChange, className = "" }) {
  const m = useMobileTokens();
  return (
    <div className={`flex gap-2 overflow-x-auto no-scrollbar px-5 ${className}`}>
      {items.map((item) => {
        const key = item.value ?? item;
        const active = key === value;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange?.(key)}
            aria-pressed={active}
            style={{ minHeight: TAP }}
            className={`shrink-0 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap ${
              active
                ? m.dark
                  ? "bg-white text-neutral-900"
                  : "bg-neutral-900 text-white"
                : m.dark
                  ? "bg-neutral-900 border border-white/10 text-neutral-300"
                  : "bg-white border border-neutral-200 text-neutral-600"
            }`}
          >
            {item.label ?? item}
            {item.count != null && <span className="ml-1.5 opacity-60">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * A list row where the whole width is the target. The desktop's answer was
 * a table row with a 20px chevron button at the end of it; on a phone the
 * row itself is the button, and the chevron is only a sign that it is.
 */
export function Row({ icon: Icon, title, sub, right, onClick, tone, last = false }) {
  const m = useMobileTokens();
  const Tag = onClick ? "button" : "div";
  const badge =
    tone === "good"
      ? m.dark ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-100 text-emerald-700"
      : tone === "warn"
        ? m.dark ? "bg-amber-500/15 text-amber-300" : "bg-amber-100 text-amber-700"
        : m.dark ? "bg-white/[0.06] text-neutral-300" : "bg-neutral-100 text-neutral-600";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      style={{ minHeight: TAP + 14 }}
      className={`w-full flex items-center gap-3.5 py-3 text-left ${last ? "" : `border-b ${m.hairline}`}`}
    >
      {Icon && (
        <span className={`shrink-0 grid place-items-center w-11 h-11 rounded-[15px] ${badge}`}>
          <Icon className="w-[22px] h-[22px]" strokeWidth={1.9} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-semibold tracking-[-0.01em] truncate ${m.title}`}>{title}</span>
        {sub && <span className={`block text-[13px] mt-0.5 truncate ${m.muted}`}>{sub}</span>}
      </span>
      {right && <span className="shrink-0">{right}</span>}
    </Tag>
  );
}

/**
 * The one primary action, floating just above the bar at thumb height --
 * not in the header, which on a 6-inch phone is the furthest point from
 * the thumb that still counts as on-screen.
 */
export function BottomAction({ icon: Icon, children, onClick, "data-tour": tour }) {
  return (
    <div
      className="md:hidden fixed inset-x-0 z-30 px-4 pointer-events-none"
      style={{ bottom: `calc(92px + env(safe-area-inset-bottom))` }}
    >
      <button
        type="button"
        onClick={onClick}
        data-tour={tour}
        style={{ background: ACCENT, boxShadow: ACCENT_SHADOW, minHeight: 54 }}
        className="pointer-events-auto w-full rounded-[19px] text-white text-base font-semibold tracking-[-0.01em] flex items-center justify-center gap-2.5 active:scale-[0.99] transition-transform"
      >
        {Icon && <Icon className="w-[22px] h-[22px]" strokeWidth={2.4} />}
        {children}
      </button>
    </div>
  );
}

/**
 * The scrim that lets a list run under the floating action instead of
 * stopping short of it with a band of dead space.
 */
export function FadeOut() {
  const m = useMobileTokens();
  return (
    <div
      aria-hidden="true"
      className={`md:hidden fixed inset-x-0 h-20 pointer-events-none z-20 ${
        m.dark
          ? "bg-gradient-to-b from-transparent to-neutral-950"
          : "bg-gradient-to-b from-transparent to-neutral-100"
      }`}
      style={{ bottom: `calc(${NAV_SPACE + 34}px + env(safe-area-inset-bottom))` }}
    />
  );
}

/** An empty state that says what to do, not that there is nothing. */
export function Empty({ icon: Icon, title, hint, action }) {
  const m = useMobileTokens();
  return (
    <div className="px-5 py-14 text-center">
      {Icon && (
        <span className={`inline-grid place-items-center w-14 h-14 rounded-[20px] mb-4 ${m.sunk} ${m.muted}`}>
          <Icon className="w-7 h-7" strokeWidth={1.6} />
        </span>
      )}
      <p className={`text-[17px] font-semibold ${m.title}`}>{title}</p>
      {hint && <p className={`text-sm mt-1.5 ${m.muted} max-w-[17rem] mx-auto leading-relaxed`}>{hint}</p>}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          // The same tour target as the BottomAction further down the
          // screen. Only one of the two is ever on the page -- the floating
          // button appears once there is something in the list -- and the
          // tour runs on a brand-new shop, when the list is empty and this
          // is the only "new sale" button there is. Without the tag the
          // tour was pointing at an element that does not exist yet on the
          // one run it ever gets.
          data-tour={action.tour}
          style={{ minHeight: TAP, background: ACCENT, boxShadow: ACCENT_SHADOW }}
          className="mt-5 inline-flex items-center justify-center px-5 rounded-2xl text-white text-[15px] font-semibold active:scale-[0.98] transition"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

/**
 * A bottom sheet: the phone's answer to "the row has eight controls on it".
 *
 * The desktop sale card carries two dropdowns and seven buttons inline. At
 * 390px that is a wall of 34px pills on every row of the list, and the one
 * that deletes the sale looks exactly like the one that prints it. On a
 * phone the row shows what a shop scans for -- who, how much, paid or not --
 * and everything you can DO to it lives in here, one action per row, at
 * full width, with the destructive one last and in red.
 */
export function Sheet({ title, sub, onClose, children, footer }) {
  const m = useMobileTokens();
  // Android's back button has to put this away, not navigate out from
  // under it. A sheet is useState, not a page, so there is nothing in
  // history for a back press to land on -- useCloseOnBack lends it one.
  // Without this, tapping back on an open sale's actions left the sheet
  // behind and moved the app to another screen, or offered to exit; the
  // sheet only renders while it is open, so `true` is the right signal.
  useCloseOnBack(true, onClose);
  return (
    <div className="md:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="td-fade absolute inset-0 bg-black/55" onClick={onClose} />
      <div
        className={`td-sheet absolute inset-x-0 bottom-0 max-h-[88vh] flex flex-col rounded-t-[28px] ${
          m.dark ? "bg-neutral-900" : "bg-white"
        }`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="pt-2.5 pb-1 grid place-items-center" aria-hidden="true">
          <span className={`w-10 h-1 rounded-full ${m.dark ? "bg-white/20" : "bg-neutral-300"}`} />
        </div>
        <div className="flex items-start gap-3 px-5 pt-2 pb-3">
          <div className="min-w-0 flex-1">
            <h2 className={`text-[20px] font-bold tracking-[-0.02em] truncate ${m.title}`}>{title}</h2>
            {sub && <p className={`text-[13px] mt-0.5 truncate ${m.muted}`}>{sub}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`shrink-0 grid place-items-center w-11 h-11 -mt-1 -mr-1.5 rounded-full ${m.sunk} ${m.body}`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className={`px-5 py-3 border-t ${m.hairline}`}>{footer}</div>}
      </div>
    </div>
  );
}

/** One action inside a sheet: full width, 52px, icon then label. */
export function SheetAction({ icon: Icon, children, onClick, href, danger = false, className = "", ...rest }) {
  const m = useMobileTokens();
  // Calling a customer and opening WhatsApp are links, not buttons: on a
  // phone the OS has to be handed a tel: or an https: for it to offer the
  // dialler, and window.open from a tap handler is what pop-up blockers
  // eat first.
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href, target: href.startsWith("http") ? "_blank" : undefined, rel: href.startsWith("http") ? "noreferrer" : undefined } : { type: "button" })}
      onClick={onClick}
      style={{ minHeight: 52 }}
      className={`w-full flex items-center gap-3.5 px-4 rounded-[16px] text-[15px] font-medium text-left ${
        danger
          ? m.dark ? "text-red-400 bg-red-500/10" : "text-red-600 bg-red-50"
          : `${m.body} ${m.sunk}`
      } ${className}`}
      {...rest}
    >
      {Icon && <Icon className="w-[21px] h-[21px] shrink-0" strokeWidth={1.9} />}
      <span className="min-w-0 truncate">{children}</span>
    </Tag>
  );
}

/**
 * The bar you pull a sheet down by.
 *
 * Every panel the phone raises from the bottom -- the menu, the notices,
 * the subscribe flow, and now the tools -- wears the same 40x4 bar. It is
 * the one piece of chrome that tells a thumb "this came up, and it goes
 * back down", and having it on some sheets and not others is what makes
 * an app feel assembled rather than designed. Renders nothing on a
 * desktop, where the same panel is a dialog in the middle of a screen.
 */
export function Grabber() {
  const m = useMobileTokens();
  return (
    <div className="md:hidden shrink-0 pt-2.5 pb-1 grid place-items-center" aria-hidden="true">
      <span data-chrome className={`block w-10 h-1 rounded-full ${m.dark ? "bg-white/20" : "bg-neutral-300"}`} />
    </div>
  );
}

/**
 * The X on a tool, at a size a thumb can find.
 *
 * On a phone it is a 44px disc sunk into the surface, the same one the
 * sheets in this kit already use, so closing a tool feels like closing
 * anything else. On a desktop it stays the quiet 20px glyph it has
 * always been -- a pointer does not need a target, and a grey disc in
 * the corner of a dialog would be the loudest thing on it.
 */
export function ToolClose({ onClose, label = "Close", className = "" }) {
  const m = useMobileTokens();
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={label}
      className={`shrink-0 grid place-items-center rounded-full w-11 h-11 -mt-1 -mr-1 md:w-auto md:h-auto md:m-0 md:p-0 ${m.sunk} ${m.body} md:bg-transparent md:dark:bg-transparent ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}
