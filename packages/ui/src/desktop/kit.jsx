import React, { useEffect, useRef } from "react";
import { useThemeTokens } from "../lib/ThemeContext";

// The desktop's own kit.
//
// The phone got one of these because the app was a desktop app shrunk
// down. The desktop needs one for the opposite reason: what is on a
// 1440px screen today is a *phone* layout stretched wide. One column of
// cards down the middle, every record showing every control it has, and
// 300px of empty grey either side. Nothing uses the second dimension.
//
// A shop at a counter with a mouse and a keyboard wants the opposite of
// what a shop with a thumb wants:
//
//   - the list stays put while you look at one record, because you are
//     working *through* a list, not visiting one row at a time;
//   - one record is open in full beside it, not seven collapsed cards
//     each showing a quarter of itself;
//   - rows are dense and aligned, because scanning forty of them is the
//     job, and a 44px thumb target is wasted space under a pointer;
//   - the actions belong to the open record, not to all forty rows.
//
// So the desktop screens are composed from this vocabulary instead of
// from the old page's cards:
//
//   Workspace     the two-pane frame: list left, open record right
//   Toolbar       one row: search, filters, the primary action
//   SummaryStrip  the few figures that describe what is in the list
//   List/Group/Row  the dense, aligned, keyboard-walkable list
//   Detail        the open record: heading, chips, actions, sections
//   Panel         a plain raised surface for everything else
//   Empty         nothing here, and what to do about it
//
// The colour family is the app's. What changed is the structure.

/** The accent, the same blue the phone kit and the charts use. */
export const ACCENT = "linear-gradient(150deg, #2E6BFF 0%, #1D4FD8 100%)";
export const ACCENT_SOLID = "#2E6BFF";

/** The app bar is 64px; a workspace fills what is left of the window. */
export const HEADER_H = 64;

/** The tokens the desktop uses, derived from the shop's light/dark choice. */
export function useDeskTokens() {
  const t = useThemeTokens();
  const dark = t.dark;
  return {
    dark,
    // A desktop is read at 60cm under office light, so it can carry a
    // quieter, cooler ground than the phone's -- and it needs one, because
    // two panes side by side have to be told apart by their surface, not
    // by a shadow.
    ground: dark ? "bg-neutral-950" : "bg-neutral-100",
    panel: dark ? "bg-neutral-900" : "bg-white",
    sunk: dark ? "bg-white/[0.04]" : "bg-neutral-50",
    hairline: dark ? "border-white/[0.07]" : "border-neutral-200",
    hairlineSoft: dark ? "border-white/[0.04]" : "border-neutral-100",
    title: dark ? "text-white" : "text-neutral-900",
    body: dark ? "text-neutral-200" : "text-neutral-700",
    muted: dark ? "text-neutral-400" : "text-neutral-500",
    faint: dark ? "text-neutral-500" : "text-neutral-400",
    hover: dark ? "hover:bg-white/[0.04]" : "hover:bg-neutral-50",
    selected: dark ? "bg-white/[0.07]" : "bg-[#2E6BFF]/[0.07]",
    field: dark ? "bg-white/[0.05] border border-white/10" : "bg-neutral-100 border border-transparent",
    // A control that sits on the ground rather than inside a panel. The
    // ground is neutral-100, so a `field` out there is the same colour as
    // what is behind it -- the shop could not see where to type.
    onGround: dark ? "bg-white/[0.05] border border-white/10" : "bg-white border border-neutral-200",
    // The track a segmented control's pill slides along: a shade darker
    // than the ground, so the white pill on it reads as the live one.
    track: dark ? "bg-white/[0.05] border border-white/10" : "bg-neutral-200/60 border border-transparent",
  };
}

/**
 * The two-pane frame.
 *
 * Left: the list, which scrolls on its own and keeps its scroll position
 * while you move through records. Right: the record that is open. The
 * page itself never scrolls, so the toolbar and the summary stay put --
 * on a desktop the window is the frame, and scrolling the whole thing to
 * reach a filter is a web page's habit, not an application's.
 */
export function Workspace({ toolbar, summary, list, detail, listWidth = "minmax(360px, 34%)" }) {
  const d = useDeskTokens();
  return (
    <div
      className={`hidden md:flex flex-col ${d.ground}`}
      style={{ height: `calc(100vh - ${HEADER_H}px)` }}
    >
      {toolbar}
      {summary}
      <div
        className="flex-1 min-h-0 grid gap-4 px-6 lg:px-8 pb-6"
        style={{ gridTemplateColumns: `${listWidth} 1fr` }}
      >
        <div className={`min-h-0 rounded-2xl overflow-hidden flex flex-col ${d.panel} border ${d.hairline}`}>
          {list}
        </div>
        <div className={`min-h-0 rounded-2xl overflow-hidden flex flex-col ${d.panel} border ${d.hairline}`}>
          {detail}
        </div>
      </div>
    </div>
  );
}

/** One row above the workspace: what this is, how to narrow it, what to do. */
export function Toolbar({ title, sub, children, action }) {
  const d = useDeskTokens();
  return (
    <div className="shrink-0 px-6 lg:px-8 pt-6 pb-4 flex items-start gap-4 flex-wrap">
      <div className="min-w-0 mr-auto">
        <h1 className={`text-[28px] font-bold leading-tight tracking-[-0.02em] ${d.title}`}>{title}</h1>
        {sub && <p className={`text-[15px] mt-1 ${d.muted}`}>{sub}</p>}
      </div>
      {/* The filters, the search and the page's buttons move as one block.
          Left as loose children they broke apart mid-row at 1440px, and the
          search box ended up on a line of its own under the title. */}
      {(children || action) && (
        <div className="flex items-center justify-end gap-2.5 flex-wrap min-w-0">
          {children}
          {action}
        </div>
      )}
    </div>
  );
}

/** The search box that narrows the list. */
export function SearchField({ value, onChange, placeholder, width = "w-64", ...rest }) {
  const d = useDeskTokens();
  return (
    <div className={`flex items-center gap-2 h-11 px-3.5 rounded-full shrink min-w-[150px] ${width} ${d.onGround}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 ${d.muted}`} aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" strokeLinecap="round" />
      </svg>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`bg-transparent outline-none text-[15px] flex-1 min-w-0 ${d.title}`}
        {...rest}
      />
    </div>
  );
}

/** A segmented control: the range, the status, whatever splits the list. */
export function Segmented({ items, value, onChange }) {
  const d = useDeskTokens();
  return (
    <div className={`inline-flex items-center p-1 rounded-full ${d.track}`} role="tablist">
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(it.value)}
            className={`h-10 px-3 rounded-full text-[14.5px] font-semibold whitespace-nowrap transition-colors ${
              on
                ? d.dark
                  ? "bg-neutral-900 text-white shadow-sm"
                  : "bg-white text-neutral-900 shadow-sm"
                : `${d.muted} hover:${d.title}`
            }`}
          >
            {it.label}
            {it.count != null && <span className="ml-1.5 opacity-60 tabular-nums">{it.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The figures that describe what is in the list.
 *
 * Not tiles -- a row of tiles is the dashboard's job. This is one strip
 * of label-over-number, divided by hairlines, so the numbers sit on one
 * baseline and read as one sentence about this list.
 */
export function SummaryStrip({ items }) {
  const d = useDeskTokens();
  if (!items?.length) return null;
  return (
    <div className="shrink-0 px-6 lg:px-8 pb-4">
      <div className={`flex rounded-2xl overflow-hidden border ${d.hairline} ${d.panel}`}>
        {items.map((it, i) => (
          <div
            key={it.label}
            className={`px-5 py-4 flex-1 min-w-0 ${i > 0 ? `border-l ${d.hairline}` : ""}`}
          >
            <div className={`text-[12px] font-semibold uppercase tracking-[0.08em] truncate ${d.faint}`}>
              {it.label}
            </div>
            <div className={`text-[23px] font-bold tabular-nums tracking-[-0.01em] mt-1 truncate ${it.tone || d.title}`}>
              {it.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The scrolling body of the list pane, with its own sticky header strip. */
export function List({ head, children, footer }) {
  const d = useDeskTokens();
  return (
    <>
      {head && (
        <div className={`shrink-0 px-4 py-2 border-b ${d.hairline} text-[12px] font-semibold uppercase tracking-[0.08em] ${d.faint} min-h-[44px] flex items-center`}>
          {head}
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto" role="listbox" tabIndex={-1}>
        {children}
      </div>
      {footer && <div className={`shrink-0 px-4 py-2.5 border-t ${d.hairline}`}>{footer}</div>}
    </>
  );
}

/** A day, a status, a letter -- whatever the list is broken into. */
export function ListGroup({ label, right }) {
  const d = useDeskTokens();
  return (
    <div
      className={`sticky top-0 z-10 px-4 py-2 flex items-center justify-between gap-3 backdrop-blur-sm ${
        d.dark ? "bg-neutral-900/90" : "bg-white/90"
      }`}
    >
      <span className={`text-[12px] font-semibold uppercase tracking-[0.08em] ${d.faint}`}>{label}</span>
      {right && <span className={`text-[12px] tabular-nums ${d.faint}`}>{right}</span>}
    </div>
  );
}

/**
 * One record in the list.
 *
 * Three slots on one line -- what it is, what state it is in, what it
 * came to -- because forty of these are scanned down a single column and
 * anything that moves between rows has to be scanned for rather than
 * read. Selected is a tint and a rail, never a shadow: a row that lifts
 * out of a list breaks the column it is being read in.
 */
export function ListRow({ title, sub, meta, right, rightSub, selected, onClick, tone }) {
  const d = useDeskTokens();
  return (
    <button
      type="button"
      role="option"
      aria-selected={!!selected}
      onClick={onClick}
      className={`w-full text-left px-4 py-3 flex items-center gap-3 border-l-2 ${
        selected ? `${d.selected} border-l-[#2E6BFF]` : `border-l-transparent ${d.hover}`
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-semibold truncate ${d.title}`}>{title}</span>
        {sub && <span className={`block text-[13.5px] truncate mt-0.5 ${d.muted}`}>{sub}</span>}
      </span>
      {meta}
      {(right || rightSub) && (
        <span className="shrink-0 text-right">
          {right && <span className={`block text-[15px] font-semibold tabular-nums ${tone || d.title}`}>{right}</span>}
          {rightSub && <span className={`block text-[12.5px] tabular-nums mt-0.5 ${d.faint}`}>{rightSub}</span>}
        </span>
      )}
    </button>
  );
}

/** State as a word and a colour, at the size a pointer reads. */
const DOTS = {
  good: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  warn: "bg-amber-500/14 text-amber-600 dark:text-amber-400",
  bad: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
  info: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
  // Not the sunk surface: on a white panel that is a chip you cannot see.
  plain: "bg-neutral-500/[0.11] text-neutral-600 dark:text-neutral-300",
};
export function Tag({ tone = "plain", children, className = "" }) {
  return (
    <span
      className={`shrink-0 inline-flex items-center text-[12.5px] font-semibold px-2.5 py-1 rounded-full ${
        DOTS[tone] || DOTS.plain
      } ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * The open record.
 *
 * Its heading, its state, and the things you can do to it live at the
 * top and stay there; the body scrolls. Every action in the app that
 * used to be repeated on forty cards is here once, acting on the one
 * record that is open.
 */
export function Detail({ eyebrow, title, sub, chips, actions, children, footer }) {
  const d = useDeskTokens();
  return (
    <>
      <div className={`shrink-0 px-6 pt-5 pb-4 border-b ${d.hairline}`}>
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            {eyebrow && (
              <div className={`text-[12px] font-semibold uppercase tracking-[0.08em] ${d.faint}`}>{eyebrow}</div>
            )}
            <h2 className={`text-[23px] font-bold tracking-[-0.02em] truncate mt-1 ${d.title}`}>{title}</h2>
            {sub && <p className={`text-[14.5px] mt-1.5 ${d.muted}`}>{sub}</p>}
            {chips && <div className="flex items-center gap-1.5 flex-wrap mt-2.5">{chips}</div>}
          </div>
        </div>
        {actions && <div className="flex items-center gap-1.5 flex-wrap mt-4">{actions}</div>}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">{children}</div>
      {/* pr-[84px]: the assistant is fixed in the window's bottom-right
          corner, and on the old pages it sat squarely on top of the last
          thing on the page. The footer keeps that lane clear. */}
      {footer && <div className={`shrink-0 px-6 pr-[84px] py-3 border-t ${d.hairline}`}>{footer}</div>}
    </>
  );
}

/** A titled block inside the open record. */
export function DetailSection({ title, right, children, className = "" }) {
  const d = useDeskTokens();
  return (
    <section className={`mb-6 last:mb-0 ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <h3 className={`text-[12px] font-semibold uppercase tracking-[0.08em] ${d.faint}`}>{title}</h3>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** A label and its value, aligned down a column with its neighbours. */
export function DetailRow({ label, children, tone }) {
  const d = useDeskTokens();
  return (
    <div className={`flex items-baseline justify-between gap-4 py-2.5 border-b last:border-0 ${d.hairlineSoft}`}>
      <span className={`text-[14.5px] shrink-0 ${d.muted}`}>{label}</span>
      <span className={`text-[14.5px] text-right tabular-nums ${tone || d.body}`}>{children}</span>
    </div>
  );
}

/** A plain raised surface, for a screen that is not a list and a record. */
export function Panel({ children, className = "", pad = "p-5" }) {
  const d = useDeskTokens();
  return <div className={`rounded-2xl border ${d.hairline} ${d.panel} ${pad} ${className}`}>{children}</div>;
}

/** Nothing here, and what to do about it. */
export function Empty({ icon: Icon, title, hint, action }) {
  const d = useDeskTokens();
  return (
    <div className="h-full grid place-items-center p-10 text-center">
      <div className="max-w-xs">
        {Icon && (
          <span className={`grid place-items-center w-12 h-12 rounded-2xl mx-auto mb-3 ${d.sunk} ${d.faint}`}>
            <Icon className="w-5 h-5" />
          </span>
        )}
        <div className={`text-[16.5px] font-semibold ${d.title}`}>{title}</div>
        {hint && <p className={`text-[14px] mt-1.5 leading-relaxed ${d.muted}`}>{hint}</p>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}

/** The primary button on a desktop screen. */
export function Primary({ children, onClick, icon: Icon, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ background: ACCENT }}
      className="inline-flex items-center gap-2 h-11 px-4 rounded-full text-[15px] font-semibold whitespace-nowrap text-white shadow-[0_8px_18px_rgba(46,107,255,0.26)]"
      {...rest}
    >
      {Icon && <Icon className="w-4 h-4" />}
      {children}
    </button>
  );
}

/** A quiet button: everything that is not the one primary action. */
export function Quiet({ children, onClick, icon: Icon, danger = false, className = "", as, ...rest }) {
  const d = useDeskTokens();
  const Tag_ = as || "button";
  return (
    <Tag_
      {...(Tag_ === "button" ? { type: "button" } : {})}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-full text-[14.5px] font-medium whitespace-nowrap ${
        danger
          ? "text-rose-500 bg-rose-500/10 hover:bg-rose-500/15"
          // Not d.field: that is the ground's own colour, so a quiet
          // button sitting on the ground had no button around it.
          : `${d.body} border ${d.hairline} bg-neutral-500/[0.07] hover:bg-neutral-500/[0.13] dark:bg-white/[0.05] dark:hover:bg-white/[0.09]`
      } ${className}`}
      {...rest}
    >
      {Icon && <Icon className="w-[17px] h-[17px] shrink-0" />}
      {children}
    </Tag_>
  );
}

/**
 * Up and down walk the list, Enter opens -- the thing a list on a
 * desktop is expected to do and the old page could not, because there
 * was no list, only forty cards.
 */
export function useListKeys(items, selectedId, onSelect, idOf = (x) => x.id) {
  const ref = useRef({ items, selectedId, onSelect, idOf });
  ref.current = { items, selectedId, onSelect, idOf };
  useEffect(() => {
    function onKey(e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const el = document.activeElement;
      // Never steal the arrow keys from something being typed in.
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      const { items: list, selectedId: id, onSelect: pick, idOf: key } = ref.current;
      if (!list.length) return;
      e.preventDefault();
      const at = list.findIndex((x) => key(x) === id);
      const next = e.key === "ArrowDown" ? Math.min(list.length - 1, at + 1) : Math.max(0, at - 1);
      pick(list[at === -1 ? 0 : next]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Keeps the selected row in view when the keyboard moves the selection. */
export function useScrollIntoView(selectedId) {
  useEffect(() => {
    if (selectedId == null) return;
    const el = document.querySelector('[role="option"][aria-selected="true"]');
    el?.scrollIntoView?.({ block: "nearest" });
  }, [selectedId]);
}
