import React, { useState } from "react";
import ShopMark from "./ShopMark";
import { NavLink } from "react-router-dom";
import {
  LayoutGrid,
  ShoppingCart,
  Wrench,
  Box,
  Users,
  BarChart3,
  ClipboardList,
  Settings,
  Power,
  ChevronLeft,
  ChevronRight,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles, Sunrise, Wallet, PackageSearch, MoreHorizontal, ChevronDown } from "lucide-react";
import { useThemeTokens } from "../lib/ThemeContext";
import MoreSheet, { moreItems } from "./MoreSheet";
import { IS_DESKTOP_APP } from "../lib/platform";
import { useAuth, canAccess } from "../lib/AuthContext";
import { useSettings } from "../lib/SettingsContext";
import { useLicense } from "../lib/LicenseContext";
import { tierLabel } from "../lib/tier";
import { openWhatsNew, useUnseenUpdate } from "../lib/whatsNew";
import { openBrief } from "../lib/brief";
import { openChaser } from "../lib/chaser";
import { openRestock } from "../lib/restock";

const NAV_ITEMS_BASE = [
  { to: "/", label: "Dashboard", icon: LayoutGrid, end: true },
  { to: "/sales", label: "Sales (POS)", icon: ShoppingCart },
  { to: "/repairs", label: null, icon: Wrench }, // label filled from settings.labels.navRepairs
  { to: "/inventory", label: "Inventory", icon: Box },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/activity", label: "Activity Logs", icon: ClipboardList },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ onOpenActivation }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const t = useThemeTokens();
  const { settings } = useSettings();
  const { user, signOut } = useAuth();
  const { tier, pageNeedsUpgrade } = useLicense();
  // What this shop has, not how long until it stops working -- nothing stops
  // working any more. On the free tier this is an offer, and it is the only
  // place a shop that never opens Settings finds out there is more; on a paid
  // tier it is a receipt for what they bought.
  const onFree = tier === "free";
  const unseenUpdate = useUnseenUpdate();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("techdesk_sidebar_collapsed") === "1");

  function toggleCollapsed() {
    setCollapsed((c) => {
      localStorage.setItem("techdesk_sidebar_collapsed", !c ? "1" : "0");
      return !c;
    });
  }

  // Every tab a shop is allowed to see stays where it is, with a padlock on
  // the ones a plan opens. Hiding them would mean a shop never learns what it
  // is not buying, and a menu that changes shape when a plan lapses is a
  // shop convinced the update broke something.
  const visibleItems = NAV_ITEMS_BASE.filter((item) => canAccess(user, item.to)).map((item) => ({
    ...item,
    label: item.to === "/repairs" ? settings.labels?.navRepairs || "Repairs" : item.label,
    locked: pageNeedsUpgrade?.(item.to) ?? false,
  }));

  function handlePowerOff() {
    if (window.techdesk?.quit) {
      window.techdesk.quit();
    } else {
      window.close();
    }
  }

  return (
    <aside
      className={`shrink-0 hidden md:flex flex-col justify-between p-3 h-screen sticky top-0 transition-all duration-200 ${
        collapsed ? "w-[72px]" : "w-60"
      } ${t.sidebarBg}`}
    >
      <div>
        <div className="flex items-start gap-2 px-1 pt-1.5 pb-4">
          {/* The shop's logo if it has set one, TechDesk's mark if not. */}
          <ShopMark size={32} fallback="brand" rounded="rounded-lg" className="w-8 h-8 mt-0.5" />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className={`text-[15px] font-bold leading-tight truncate ${t.textPrimary}`}>
                {settings.shopName}
              </div>
              {settings.tagline && (
                <div className={`text-[11px] tracking-wide font-medium truncate mt-0.5 ${t.textMuted}`}>
                  {settings.tagline}
                </div>
              )}
            </div>
          )}
          <button
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Widen the sidebar" : "Narrow the sidebar"}
            title={collapsed ? "Widen the sidebar" : "Narrow the sidebar"}
            className={`shrink-0 grid place-items-center w-7 h-7 rounded-lg ${t.textMuted} ${
              t.dark ? "hover:bg-white/5" : "hover:bg-black/5"
            } ${collapsed ? "mx-auto" : ""}`}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav data-tour="sidebar-nav" className="flex flex-col gap-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                data-tour={`nav-${item.to === "/" ? "dashboard" : item.to.slice(1)}`}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    collapsed ? "justify-center" : ""
                  } ${
                    isActive
                      ? t.dark
                        ? "bg-neutral-800 text-white"
                        : "bg-blue-50 text-blue-600"
                      : t.dark
                      ? "text-neutral-300 hover:bg-white/5"
                      : "text-neutral-600 hover:bg-black/5"
                  }`
                }
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {item.locked && (
                  <Lock
                    className={`w-3.5 h-3.5 shrink-0 ${collapsed ? "" : "ml-auto"} ${t.textMuted}`}
                    strokeWidth={2.2}
                    aria-label="on a plan"
                  />
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-2">
        {/* The extras open as a sheet. They used to expand in place, which
            made the menu taller than a small phone could show -- and worse in
            landscape -- so the thing you wanted sat below the fold. */}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          title={collapsed ? "More" : undefined}
          className={`relative flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium ${collapsed ? "justify-center" : ""} ${
            t.dark ? "text-neutral-300 hover:bg-white/5" : "text-neutral-600 hover:bg-black/5"
          }`}
        >
          <MoreHorizontal className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
          {!collapsed && "More"}
          {unseenUpdate && (
            <span className="absolute top-1.5 left-[26px] flex w-2 h-2">
              <span className="absolute inset-0 rounded-full bg-sky-400 animate-ping" />
              <span className="relative w-2 h-2 rounded-full bg-sky-500" />
            </span>
          )}
        </button>
        {moreOpen && (
          <MoreSheet
            onClose={() => setMoreOpen(false)}
            items={moreItems({ user, unseenUpdate, openRestock, openChaser: () => openChaser(), openBrief, openWhatsNew })}
          />
        )}
        <button
          onClick={onOpenActivation}
          title={collapsed ? (onFree ? "See what upgrading adds" : tierLabel(tier)) : undefined}
          className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold ${
            onFree
              ? t.dark ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"
              : t.pillBg
          }`}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          {!collapsed && (onFree ? "Upgrade" : tierLabel(tier))}
        </button>

        <div
          className={`flex items-center gap-2 rounded-xl p-2.5 ${collapsed ? "flex-col" : "justify-between"} ${t.cardBg}`}
        >
          <div className={`flex items-center gap-3 min-w-0 ${collapsed ? "flex-col" : ""}`}>
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 ${
                t.dark ? "bg-white text-black" : "bg-blue-100 text-blue-600"
              }`}
            >
              {user?.name?.[0] || "A"}
            </div>
            {!collapsed && (
              <div className="text-left min-w-0">
                <div className={`text-sm font-semibold truncate ${t.textPrimary}`}>{user?.name}</div>
                <div className={`text-xs ${t.textSecondary}`}>{user?.role}</div>
              </div>
            )}
          </div>
          {/* Not on a phone -- at any width.
              This sidebar is hidden below the md breakpoint, which is a
              width, not a device. Turn a phone on its side and it is wide
              enough: the desktop sidebar appears, and with it a switch-user
              button and a power-off button on a shell that has neither
              staff accounts nor an app to quit. Android owns quitting, and
              the Users tab was removed from the phone for the same reason
              it should never have been offered here.

              Which is the lesson from the Users tab repeated: a breakpoint
              answers "how much room is there", never "which app is this". */}
          {/* The desktop app only -- not the web app, not a phone in
              desktop-site mode (see AuthContext's pinRequired). */}
          {IS_DESKTOP_APP && (
            <div className={`flex items-center gap-1 ${collapsed ? "flex-col" : ""}`}>
              <button onClick={signOut} title="Switch user" className={`p-1.5 rounded-lg ${t.textMuted}`}>
                <Users className="w-4 h-4" />
              </button>
              <button onClick={handlePowerOff} title="Power off" className="p-1.5 rounded-lg text-red-500">
                <Power className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
