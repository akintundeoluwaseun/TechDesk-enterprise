import React from "react";
import { NavLink } from "react-router-dom";
import { LayoutGrid, ShoppingCart, Wrench, Box, Lock } from "lucide-react";
import { useThemeTokens } from "../lib/ThemeContext";
import { useAuth, canAccess } from "../lib/AuthContext";
import { useSettings } from "../lib/SettingsContext";
import { useLicense } from "../lib/LicenseContext";
import { ICON, TAP } from "../lib/icons";

// The phone's bottom bar: the four things a shop touches all day. Everything
// else lives in the app bar's drawer, so this stays four wide targets rather
// than eight cramped ones.
//
// It used to be a 10px label under a 22px icon on a 2.5-padded row -- a web
// page's nav, and the single loudest reason the app "doesn't look like an
// app" on a phone. What makes a bar read as native is not decoration: it is
// a target big enough to hit without aiming, a label you can read at arm's
// length, and a visible answer to "which screen am I on". So: 56px of bar
// plus the gesture inset, a 26px icon, a 12px label, and a pill that sits
// behind the icon of the tab you are on.
const PRIMARY = [
  { to: "/", label: "Dashboard", icon: LayoutGrid, end: true },
  { to: "/sales", label: "Sales", icon: ShoppingCart },
  { to: "/repairs", label: "Repairs", icon: Wrench },
  { to: "/inventory", label: "Inventory", icon: Box },
];

export default function MobileNav() {
  const t = useThemeTokens();
  const { settings } = useSettings();
  const { user } = useAuth();
  const { pageNeedsUpgrade } = useLicense();

  const primary = PRIMARY.filter((item) => canAccess(user, item.to));
  const label = (item) =>
    item.to === "/repairs" ? settings.labels?.navRepairs || "Repairs" : item.label;

  return (
    <nav
      className={`md:hidden fixed bottom-0 inset-x-0 z-40 flex items-stretch border-t ${t.divider} ${
        t.dark ? "bg-neutral-950" : "bg-white"
      }`}
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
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
              `flex flex-col items-center justify-center gap-1 flex-1 min-w-0 pt-2 pb-2.5 text-xs font-medium ${
                isActive ? t.textPrimary : t.textMuted
              }`
            }
            style={{ minHeight: TAP + 16 }}
          >
            {({ isActive }) => (
              <>
                {/* The pill is the "you are here", not a colour change on a
                    10px word. It is also what gives the icon room to breathe,
                    so the bar reads as four buttons rather than four stamps. */}
                <span
                  className={`relative grid place-items-center rounded-full transition-colors ${
                    isActive ? (t.dark ? "bg-white/12" : "bg-neutral-900/8") : ""
                  }`}
                  style={{ width: 56, height: 30 }}
                >
                  <Icon
                    style={{ width: ICON.lg, height: ICON.lg }}
                    strokeWidth={isActive ? 2.2 : 1.8}
                  />
                  {/* A padlock on the corner of the icon rather than a tab that
                      vanishes: the bar stays four wide targets either way. */}
                  {locked && (
                    <Lock
                      className="absolute text-amber-500"
                      style={{ width: 13, height: 13, right: 8, top: -1 }}
                      strokeWidth={2.6}
                      aria-label="on a plan"
                    />
                  )}
                </span>
                <span className="truncate max-w-full px-0.5 leading-none">{label(item)}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
