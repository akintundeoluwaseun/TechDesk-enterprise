import React from "react";
import { NavLink } from "react-router-dom";
import { LayoutGrid, ShoppingCart, Wrench, Box, Lock } from "lucide-react";
import { useAuth, canAccess } from "../lib/AuthContext";
import { useSettings } from "../lib/SettingsContext";
import { useLicense } from "../lib/LicenseContext";
import { ICON } from "../lib/icons";
import { useMobileTokens } from "../mobile/kit";

// The phone's bottom bar: the four things a shop touches all day. Everything
// else lives behind the avatar, so this stays four wide targets rather than
// eight cramped ones.
//
// It began as a 10px label under a 22px icon on a 2.5-padded row -- a web
// page's nav, and the single loudest reason the app "doesn't look like an
// app" on a phone. Making it bigger fixed the targets but not that: a bar
// welded to the bottom edge, full width, with a hairline above it, is what
// a website does. A phone app floats it: inset from the edges, rounded all
// round, sitting over the page with the content scrolling under it. That
// one change does more for "this is an app" than any amount of polish on
// the icons inside it, because it is the shape you read without reading.
const PRIMARY = [
  { to: "/", label: "Today", icon: LayoutGrid, end: true },
  { to: "/sales", label: "Sales", icon: ShoppingCart },
  { to: "/repairs", label: "Repairs", icon: Wrench },
  { to: "/inventory", label: "Stock", icon: Box },
];

export default function MobileNav() {
  const m = useMobileTokens();
  const { settings } = useSettings();
  const { user } = useAuth();
  const { pageNeedsUpgrade } = useLicense();

  const primary = PRIMARY.filter((item) => canAccess(user, item.to));
  const label = (item) =>
    item.to === "/repairs" ? settings.labels?.navRepairs || "Repairs" : item.label;

  return (
    <nav
      data-tour="nav-phone"
      className={`md:hidden fixed inset-x-4 z-40 flex items-stretch gap-1 p-2 rounded-[26px] ${m.floating}`}
      style={{
        bottom: "calc(18px + env(safe-area-inset-bottom))",
        boxShadow: m.dark ? "0 16px 36px rgba(0,0,0,0.55)" : "0 12px 30px rgba(15,23,42,0.12)",
      }}
      aria-label="Main"
    >
      {primary.map((item) => {
        const Icon = item.icon;
        const locked = pageNeedsUpgrade?.(item.to);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            data-tour={`tab-${item.to === "/" ? "dashboard" : item.to.slice(1)}`}
            className={({ isActive }) =>
              `relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 rounded-[19px] ${
                isActive
                  ? m.dark
                    ? "bg-white/10 text-white"
                    : "bg-neutral-900/[0.06] text-neutral-900"
                  : m.muted
              }`
            }
            style={{ height: 58 }}
          >
            {({ isActive }) => (
              <>
                <span className="relative grid place-items-center">
                  <Icon
                    style={{ width: ICON.lg - 2, height: ICON.lg - 2 }}
                    strokeWidth={isActive ? 2.1 : 1.9}
                  />
                  {/* A padlock on the corner of the icon rather than a tab
                      that vanishes: the bar stays four wide targets either
                      way, and a shop can see what paying would open. */}
                  {locked && (
                    <Lock
                      // Grey, not amber. A padlock is a fact about the plan, not a
                      // warning about the shop -- four amber marks across the
                      // bar made the app look like something had gone wrong.
                      className="absolute text-neutral-400 dark:text-neutral-500"
                      style={{ width: 13, height: 13, right: -7, top: -3 }}
                      strokeWidth={2.6}
                      aria-label="on a plan"
                    />
                  )}
                </span>
                <span className="text-[11px] font-semibold leading-none truncate max-w-full px-0.5">
                  {label(item)}
                </span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
