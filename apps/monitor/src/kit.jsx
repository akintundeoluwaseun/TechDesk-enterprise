import React from "react";

// Monitor's own kit.
//
// Monitor is the owner's phone app, and it was still wearing the look the
// shop app had before its redesign: a dark banner with two orbiting glows,
// four stat tiles in a row, and then four card lists of equal weight, each
// with an icon header and a count pill. Everything was a card, so nothing
// read as more important than anything else, and a screen whose whole job
// is "is there anything I need to do?" answered it with twenty rows and a
// number called "Need your attention" that was three unrelated things
// added together.
//
// So Monitor gets the same small vocabulary the shop app's phone screens
// got. It cannot import that kit -- Monitor is its own app, with its own
// React and its own package id -- so the words are repeated here, on
// Monitor's own Tailwind tokens:
//
//   ScreenTitle   one large title per screen, and one line of context
//   Surface       the only raised thing; one radius, one hairline
//   Chip          state as colour and a word, never a bare colour
//   FilterRow     the segmented control, at 44px
//   Row           a list row whose whole width is the tap target
//   SectionLabel  a quiet label, not a third heading with its own icon
//   Figure        money, at the size money deserves
//   Spark         fourteen days of takings, drawn to one scale
//   Meter         one branch against the best branch
//
// The colours are the shop app's: Monitor's own neutrals (index.css), the
// same blue, amber for money owed, emerald for a machine reporting in.

/** The accent, written once, so every blue in the family is this blue. */
export const ACCENT = "linear-gradient(150deg, #2E6BFF 0%, #1D4FD8 100%)";
export const ACCENT_SHADOW = "0 12px 26px rgba(46,107,255,0.30)";

/** The accent as a style object, for the few places it is a background. */
export const accent = { background: ACCENT };

/** The tap floor. Nothing you aim at is smaller than this. */
export const TAP = 44;

/** What the floating bar occupies: 74 of bar, 18 below it, 20 of air. */
export const NAV_SPACE = 112;

/**
 * One large title per screen. A phone has no sidebar and no breadcrumb, so
 * the title is the only thing that says where you are.
 */
export function ScreenTitle({ title, sub, right }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 lg:px-0 mb-5">
      <div className="min-w-0">
        <h1 className="text-[30px] lg:text-[36px] leading-[1.08] font-bold tracking-[-0.03em] m-rise">{title}</h1>
        {sub && <p className="text-sm lg:text-base text-ink-soft mt-1.5">{sub}</p>}
      </div>
      {right && <div className="shrink-0 flex items-center gap-2 pt-1">{right}</div>}
    </div>
  );
}

const TONES = {
  plain: "bg-card border border-line",
  accent: "bg-gradient-to-br from-blue-50 to-card border border-blue-200 dark:from-blue-500/[0.14] dark:to-card dark:border-blue-500/30",
  warn: "bg-gradient-to-br from-amber-50 to-card border border-amber-200 dark:from-amber-500/[0.12] dark:to-card dark:border-amber-500/30",
  good: "bg-gradient-to-br from-emerald-50 to-card border border-emerald-200 dark:from-emerald-500/[0.12] dark:to-card dark:border-emerald-500/30",
};

/**
 * The only raised surface: one radius, one hairline, no shadow stack. The
 * old Card carried a shadow as well as a border, which on a phone in
 * daylight reads as a smudge rather than a lift.
 */
export function Surface({ children, className = "", tone = "plain", band = false, onClick, as, ...rest }) {
  const Tag = as || (onClick ? "button" : "div");
  return (
    <Tag
      type={Tag === "button" ? "button" : undefined}
      onClick={onClick}
      className={`rounded-[22px] overflow-hidden ${TONES[tone] || TONES.plain} ${
        onClick ? "w-full text-left active:scale-[0.995] transition-transform" : ""
      } ${className}`}
      {...rest}
    >
      {band && <span aria-hidden="true" className="block h-1.5" style={{ background: ACCENT }} />}
      {children}
    </Tag>
  );
}

const CHIPS = {
  good: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-300",
  warn: "bg-amber-100 text-amber-700 dark:bg-amber-500/18 dark:text-amber-300",
  bad: "bg-rose-100 text-rose-700 dark:bg-rose-500/18 dark:text-rose-300",
  info: "bg-blue-100 text-blue-700 dark:bg-blue-500/18 dark:text-blue-300",
  plain: "bg-ink/[0.07] text-ink-soft",
};
const DOTS = {
  good: "bg-emerald-500",
  warn: "bg-amber-500",
  bad: "bg-rose-500",
  info: "bg-blue-500",
  plain: "bg-ink-faint",
};

/**
 * State as a word in a coloured chip. Never a bare colour: a green dot on
 * its own is unreadable to a colour-blind owner and means nothing to a new
 * one. The old StatusDot was a dot AND its word, which is this.
 */
export function Chip({ tone = "plain", dot = false, live = false, children, className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-[0.02em] whitespace-nowrap ${
        CHIPS[tone] || CHIPS.plain
      } ${className}`}
    >
      {dot && <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${DOTS[tone] || DOTS.plain} ${live ? "m-live" : ""}`} />}
      {children}
    </span>
  );
}

/** Filters and segmented controls, at the tap floor. */
export function FilterRow({ items, value, onChange, className = "" }) {
  return (
    <div className={`flex gap-2 overflow-x-auto no-scrollbar px-4 lg:px-0 ${className}`}>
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
            className={`shrink-0 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors ${
              active
                ? "bg-ink text-ground"
                : "bg-card border border-line text-ink-soft hover:text-ink"
            }`}
          >
            {item.label ?? item}
            {item.count != null && <span className="ml-1.5 opacity-60 tabular-nums">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

const BADGES = {
  good: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/18 dark:text-emerald-400",
  warn: "bg-amber-100 text-amber-600 dark:bg-amber-500/18 dark:text-amber-400",
  bad: "bg-rose-100 text-rose-600 dark:bg-rose-500/18 dark:text-rose-400",
  info: "bg-blue-100 text-blue-600 dark:bg-blue-500/18 dark:text-blue-400",
  plain: "bg-ink/[0.07] text-ink-faint",
};

/**
 * A list row where the whole width is the target, and the icon tile is a
 * 15px-radius square rather than a 2xl bubble -- the bubbles were the
 * loudest thing on every screen, six of them stacked down a card.
 *
 * `wrap` lets the title run to a second line: the rows that say what needs
 * doing are sentences, and a sentence truncated at one line is the thing
 * the owner needed to read.
 */
export function Row({ icon: Icon, title, sub, right, onClick, href, tone = "plain", last = false, wrap = false, className = "" }) {
  const Tag = href ? "a" : onClick ? "button" : "div";
  return (
    <Tag
      {...(href ? { href } : {})}
      type={onClick && !href ? "button" : undefined}
      onClick={onClick}
      style={{ minHeight: TAP + 14 }}
      className={`w-full flex items-center gap-3.5 px-4 py-3 text-left ${
        onClick || href ? "hover:bg-ink/[0.03] transition-colors" : ""
      } ${last ? "" : "border-b border-line"} ${className}`}
    >
      {Icon && (
        <span className={`shrink-0 grid place-items-center w-11 h-11 rounded-[15px] ${BADGES[tone] || BADGES.plain}`}>
          <Icon size={21} strokeWidth={1.9} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-semibold tracking-[-0.01em] ${wrap ? "leading-snug" : "truncate"}`}>{title}</span>
        {sub && <span className={`block text-[13px] mt-0.5 text-ink-faint ${wrap ? "leading-snug" : "truncate"}`}>{sub}</span>}
      </span>
      {right && <span className="shrink-0">{right}</span>}
    </Tag>
  );
}

/**
 * A quiet label above a list. The old SectionHeader was an icon, a bold
 * heading and a count pill -- three headings of equal weight down one
 * screen, each competing with the screen's own title.
 */
export function SectionLabel({ children, count, action, onAction }) {
  return (
    <div className="flex items-end justify-between gap-3 px-5 lg:px-1 mb-2.5 mt-7 first:mt-0">
      <h2 className="text-[12px] font-bold uppercase tracking-[0.12em] text-ink-faint">
        {children}
        {count > 0 && <span className="ml-2 tabular-nums opacity-70">{count}</span>}
      </h2>
      {action && (
        <button type="button" onClick={onAction} className="text-[13px] font-semibold text-ink-soft hover:text-ink flex items-center gap-0.5 shrink-0">
          {action}
        </button>
      )}
    </div>
  );
}

/** Money, at the size money deserves. */
export function Figure({ value, label, sub, size = "lg" }) {
  return (
    <div className="min-w-0">
      <div
        className={`font-bold tabular-nums tracking-[-0.02em] leading-none ${
          size === "lg" ? "text-[34px] lg:text-[40px]" : "text-[19px]"
        }`}
      >
        {value}
      </div>
      {label && <div className="text-[13px] text-ink-faint mt-1.5 leading-snug">{label}</div>}
      {sub && <div className="text-[13px] text-ink-soft mt-0.5 leading-snug">{sub}</div>}
    </div>
  );
}

/**
 * Fourteen days of takings, drawn to one scale: an area under the line, a
 * faint baseline at zero, and the last day marked, because the last day is
 * the one the owner is standing in.
 */
export function Spark({ days = [], className = "", height = 46 }) {
  const vals = days.map((d) => Number(d) || 0);
  if (vals.length < 2) return null;
  const max = Math.max(...vals, 1);
  const w = 100;
  const h = height;
  const pad = 3;
  // Inset on both sides so the ends of the line are not cut by the edge.
  const inset = 2;
  const x = (i) => inset + (i / (vals.length - 1)) * (w - inset * 2);
  const y = (v) => pad + (1 - v / max) * (h - pad * 2);
  const line = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(" ");
  const area = `${line} L${x(vals.length - 1).toFixed(2)},${h} L${x(0).toFixed(2)},${h} Z`;
  // The dot marking today is drawn in HTML, not SVG: the drawing is stretched
  // to the width of its container (preserveAspectRatio="none"), which turns a
  // circle into a flat bar. Strokes survive that -- vectorEffect keeps them
  // honest -- but a shape does not.
  const lastPct = (x(vals.length - 1) / w) * 100;
  const lastTop = (y(vals[vals.length - 1]) / h) * 100;
  return (
    <div className={`relative w-full ${className}`} style={{ height }}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-full block" aria-hidden="true">
        <defs>
          <linearGradient id="monSpark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2E6BFF" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2E6BFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" y1={h - 0.5} x2={w} y2={h - 0.5} stroke="#2E6BFF" strokeOpacity="0.18" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d={area} fill="url(#monSpark)" />
        <path d={line} fill="none" stroke="#2E6BFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        aria-hidden="true"
        className="absolute w-[7px] h-[7px] rounded-full bg-[#2E6BFF] ring-2 ring-card"
        style={{ left: `${lastPct}%`, top: `${lastTop}%`, transform: "translate(-50%, -50%)" }}
      />
    </div>
  );
}

/** One branch against the best branch. */
export function Meter({ value, max, tone = "accent" }) {
  const pct = max > 0 ? Math.max(value > 0 ? 4 : 0, Math.round((value / max) * 100)) : 0;
  return (
    <span className="block w-full h-1.5 rounded-full bg-ink/[0.07] overflow-hidden" aria-hidden="true">
      <span
        className="block h-full rounded-full"
        style={{ width: `${pct}%`, background: tone === "accent" ? ACCENT : "currentColor" }}
      />
    </span>
  );
}

/** An empty state that says what to do, not that there is nothing. */
export function Empty({ icon: Icon, title, hint }) {
  return (
    <div className="px-5 py-12 text-center">
      {Icon && (
        <span className="inline-grid place-items-center w-14 h-14 rounded-[20px] mb-4 bg-ink/[0.05] border border-line text-ink-faint">
          <Icon size={26} strokeWidth={1.6} />
        </span>
      )}
      <p className="text-[17px] font-semibold">{title}</p>
      {hint && <p className="text-sm text-ink-soft mt-1.5 max-w-[19rem] mx-auto leading-relaxed">{hint}</p>}
    </div>
  );
}
