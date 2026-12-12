import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Search, ChevronRight, Check, LogOut, Power } from "lucide-react";
import { ACCENT, ACCENT_SHADOW, useMobileTokens } from "./kit";
import { TAP } from "../lib/icons";
import { useThemeTokens } from "../lib/ThemeContext";

/**
 * "You", on a phone.
 *
 * What was here was the desktop sidebar, slid in from the left: a white
 * slab with a hard edge, the page list in it twice over -- Dashboard,
 * Sales, Repairs and Inventory are the four tabs already sitting at the
 * bottom of the screen -- a search box with nowhere to put its results, a
 * second sheet called More hidden behind a row, and the shop's name and
 * plan squashed into a 15px line at the top and a black bar at the floor.
 * It is the one part of the app that still read as a website.
 *
 * A phone does not have a sidebar. It has a sheet you pull up from the
 * thumb: who you are and what you are paying for at the top, then only
 * the places the bar at the bottom cannot reach, then the tools. One
 * level, no second sheet, every row a thumb tall.
 */
export default function MobileMenu({
  shopName,
  userName,
  initial,
  planTitle,
  planLine,
  planTone = "accent",
  onPlan,
  places = [],
  tools = [],
  search = { value: "", onChange: () => {}, results: [] },
  onGo,
  dark,
  onToggleDark,
  showSignOut = false,
  onSignOut,
  onQuit,
  onClose,
}) {
  const m = useMobileTokens();
  const t = useThemeTokens();
  const box = useRef(null);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    // Not focused on open: a phone would throw the keyboard over the whole
    // sheet before the shop has seen what is in it.
    setTyping(Boolean(search.value));
  }, [search.value]);

  const searching = search.value.trim().length > 0;

  return (
    <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" aria-label="Close menu" className="td-fade absolute inset-0 bg-black/50" onClick={onClose} />

      <div
        className={`td-sheet relative rounded-t-[28px] max-h-[92vh] flex flex-col overflow-hidden ${
          m.dark ? "bg-neutral-900" : "bg-neutral-100"
        }`}
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        <div className="shrink-0 pt-2.5 pb-1 grid place-items-center">
          <span className={`w-10 h-1 rounded-full ${m.dark ? "bg-white/20" : "bg-neutral-300"}`} aria-hidden="true" />
        </div>

        <div className="shrink-0 flex items-center gap-3 px-5 pt-1 pb-3">
          <span
            className={`grid place-items-center w-12 h-12 shrink-0 rounded-full text-[17px] font-bold ${
              m.dark ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"
            }`}
          >
            {initial}
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-[19px] font-bold leading-tight truncate ${m.title}`}>{shopName}</span>
            {userName && <span className={`block text-[13px] truncate ${m.muted}`}>Signed in as {userName}</span>}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{ minWidth: TAP, minHeight: TAP }}
            className={`grid place-items-center rounded-full -mr-2 ${m.muted}`}
          >
            <X className="w-6 h-6" strokeWidth={1.8} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-2">
          {/* What they are paying for, as the first thing and a real card --
              not a black bar at the bottom of a list. This is the row that
              takes money, so it is the row that looks like something. */}
          <button
            type="button"
            onClick={onPlan}
            style={{ minHeight: 72 }}
            className={`w-full flex items-center gap-3 rounded-[22px] px-4 py-3.5 text-left mb-4 ${
              planTone === "accent"
                ? m.dark
                  ? "bg-gradient-to-br from-blue-600/20 to-neutral-900 border border-blue-500/40"
                  : "bg-gradient-to-br from-blue-50 to-white border border-blue-200"
                : m.surface
            }`}
          >
            <span className="min-w-0 flex-1">
              <span className={`block text-[11px] uppercase tracking-wider ${m.muted}`}>Your plan</span>
              <span className={`block text-[17px] font-bold truncate ${m.title}`}>{planTitle}</span>
              {planLine && <span className={`block text-[13px] mt-0.5 truncate ${m.muted}`}>{planLine}</span>}
            </span>
            <ChevronRight className={`w-5 h-5 shrink-0 ${m.muted}`} />
          </button>

          <div className={`flex items-center gap-2.5 rounded-2xl px-4 mb-4 ${m.sunk}`} style={{ minHeight: TAP + 4 }}>
            <Search className={`w-[18px] h-[18px] shrink-0 ${m.muted}`} />
            <input
              ref={box}
              id="mobile-search"
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              placeholder="Find a sale, a job, a customer"
              className={`bg-transparent outline-none text-[15px] flex-1 min-w-0 self-stretch ${m.title}`}
            />
            {searching && (
              <button
                type="button"
                onClick={() => search.onChange("")}
                aria-label="Clear search"
                style={{ minWidth: TAP, minHeight: TAP }}
                className={`grid place-items-center -mr-2 ${m.muted}`}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {searching ? (
            <Group title={search.results.length ? `${search.results.length} found` : "Nothing found"}>
              {search.results.length === 0 ? (
                <p className={`text-sm px-4 py-4 ${m.muted}`}>Try a customer's name, a receipt or a ticket number.</p>
              ) : (
                search.results.map((r, i) => (
                  <Line
                    key={i}
                    label={r.label}
                    right={<span className={`text-[13px] ${m.muted}`}>{r.type}</span>}
                    onClick={() => onGo(r.path)}
                    last={i === search.results.length - 1}
                  />
                ))
              )}
            </Group>
          ) : (
            <>
              {/* Only what the bar at the bottom cannot reach. Listing Today,
                  Sales, Repairs and Stock again, one tap above the tabs that
                  already do it, is the sidebar talking. */}
              {places.length > 0 && (
                <Group title="Also in TechDesk">
                  {places.map((p, i) => (
                    <Line
                      key={p.to}
                      icon={p.icon}
                      label={p.label}
                      sub={p.sub}
                      onClick={() => onGo(p.to)}
                      last={i === places.length - 1}
                    />
                  ))}
                </Group>
              )}

              {tools.length > 0 && (
                <Group title="Tools">
                  {tools.map((tool, i) => (
                    <Line
                      key={tool.label}
                      icon={tool.icon}
                      label={tool.label}
                      sub={tool.sub}
                      dot={tool.dot}
                      onClick={tool.onClick}
                      last={i === tools.length - 1}
                    />
                  ))}
                </Group>
              )}

              <Group title="This phone">
                <button
                  type="button"
                  onClick={onToggleDark}
                  style={{ minHeight: TAP + 14 }}
                  className="w-full flex items-center gap-3.5 px-4 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] font-medium ${m.title}`}>Dark mode</span>
                    <span className={`block text-[13px] ${m.muted}`}>{dark ? "On" : "Off"}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`shrink-0 w-[52px] h-[31px] rounded-full p-[3px] transition-colors ${
                      dark ? "" : m.dark ? "bg-white/15" : "bg-neutral-300"
                    }`}
                    style={dark ? { background: ACCENT } : undefined}
                  >
                    <span className={`block w-[25px] h-[25px] rounded-full bg-white shadow transition-transform ${dark ? "translate-x-[21px]" : ""}`} />
                  </span>
                </button>
              </Group>

              {showSignOut && (
                <div className="flex gap-3 mt-4">
                  <button
                    type="button"
                    onClick={onSignOut}
                    style={{ minHeight: 50 }}
                    className={`flex-1 flex items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold ${m.surface} ${m.title}`}
                  >
                    <LogOut className="w-[18px] h-[18px]" /> Sign out
                  </button>
                  <button
                    type="button"
                    onClick={onQuit}
                    aria-label="Close TechDesk"
                    style={{ minHeight: 50, minWidth: 56 }}
                    className={`grid place-items-center rounded-2xl ${m.surface} ${m.title}`}
                  >
                    <Power className="w-[18px] h-[18px]" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Group({ title, children }) {
  const m = useMobileTokens();
  return (
    <div className="mb-4">
      <p className={`text-[11px] uppercase tracking-wider font-semibold mb-1.5 px-1 ${m.muted}`}>{title}</p>
      <div className={`rounded-[22px] overflow-hidden ${m.surface}`}>{children}</div>
    </div>
  );
}

function Line({ icon: Icon, label, sub, right, dot, onClick, last }) {
  const m = useMobileTokens();
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ minHeight: TAP + 14 }}
      className={`w-full flex items-center gap-3.5 px-4 text-left ${last ? "" : `border-b ${m.hairline}`}`}
    >
      {Icon && <Icon className={`w-[21px] h-[21px] shrink-0 ${m.muted}`} strokeWidth={1.9} />}
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-medium truncate ${m.title}`}>{label}</span>
        {sub && <span className={`block text-[13px] truncate ${m.muted}`}>{sub}</span>}
      </span>
      {dot && <span className="shrink-0 w-2 h-2 rounded-full bg-sky-500" aria-label="Something new" />}
      {right || <ChevronRight className={`w-[18px] h-[18px] shrink-0 ${m.muted}`} />}
    </button>
  );
}
