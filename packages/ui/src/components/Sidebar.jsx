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
  ShieldCheck,
  MoreHorizontal,
} from "lucide-react";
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

// Eight identical pills in one column told a shop nothing about which of
// them it would reach for. They split the way the work does: the three a
// counter touches all day, then the four you open to look something up.
// Settings is neither, so it sits apart, at the bottom, with the extras.
const NAV_GROUPS = [
  {
    label: "Counter",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutGrid, end: true },
      { to: "/sales", label: "Sales (POS)", icon: ShoppingCart },
      { to: "/repairs", label: null, icon: Wrench }, // label filled from settings.labels.navRepairs
    ],
  },
  {
    label: "Records",
    items: [
      { to: "/inventory", label: "Inventory", icon: Box },
      { to: "/customers", label: "Customers", icon: Users },
      { to: "/reports", label: "Reports", icon: BarChart3 },
      { to: "/activity", label: "Activity Logs", icon: ClipboardList },
    ],
  },
];

const SETTINGS_ITEM = { to: "/settings", label: "Settings", icon: Settings };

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
  const dress = (item) => ({
    ...item,
    label: item.to === "/repairs" ? settings.labels?.navRepairs || "Repairs" : item.label,
    locked: pageNeedsUpgrade?.(item.to) ?? false,
  });
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => canAccess(user, item.to)).map(dress),
  })).filter((group) => group.items.length > 0);
  const settingsItem = canAccess(user, SETTINGS_ITEM.to) ? dress(SETTINGS_ITEM) : null;

  function handlePowerOff() {
    if (window.techdesk?.quit) {
      window.techdesk.quit();
    } else {
      window.close();
    }
  }

  // One row shape for everything in the menu, so Settings and More sit on the
  // same rhythm as the pages above them. The active page is marked by a bar
  // at the left edge and by weight -- not by a filled blue block, which made
  // every page look like a button someone had already pressed.
  const rowBase = `group relative flex items-center gap-2.5 h-9 rounded-lg text-[13.5px] transition-colors ${
    collapsed ? "justify-center" : "pl-3 pr-2.5"
  }`;
  const idle = t.dark
    ? "text-neutral-400 hover:text-white hover:bg-white/[0.04]"
    : "text-neutral-500 hover:text-neutral-900 hover:bg-black/[0.03]";
  const live = t.dark ? "text-white font-semibold bg-white/[0.06]" : "text-neutral-900 font-semibold bg-black/[0.04]";
  const hair = t.dark ? "border-white/[0.07]" : "border-black/[0.06]";

  function Row({ item }) {
    const Icon = item.icon;
    return (
      <NavLink
        to={item.to}
        end={item.end}
        data-tour={`nav-${item.to === "/" ? "dashboard" : item.to.slice(1)}`}
        title={collapsed ? item.label : undefined}
        className={({ isActive }) => `${rowBase} ${isActive ? live : idle}`}
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-blue-600 dark:bg-blue-500"
              />
            )}
            <Icon
              className={`w-[17px] h-[17px] shrink-0 ${isActive ? "text-blue-600 dark:text-blue-400" : ""}`}
              strokeWidth={isActive ? 2.3 : 1.9}
            />
            {!collapsed && <span className="truncate">{item.label}</span>}
            {item.locked && (
              <Lock
                className={`w-3 h-3 shrink-0 ${collapsed ? "" : "ml-auto"} ${t.textMuted}`}
                strokeWidth={2.4}
                aria-label="on a plan"
              />
            )}
          </>
        )}
      </NavLink>
    );
  }

  return (
    <aside
      className={`shrink-0 hidden md:flex flex-col h-screen sticky top-0 transition-all duration-200 ${
        collapsed ? "w-[64px]" : "w-[216px]"
      } ${t.sidebarBg}`}
    >
      {/* The shop, once, at the top -- its own logo if it has set one. */}
      <div className={`flex items-center gap-2.5 h-[52px] shrink-0 ${collapsed ? "justify-center" : "px-3"}`}>
        <ShopMark size={26} fallback="brand" rounded="rounded-md" className="w-[26px] h-[26px] shrink-0" />
        {!collapsed && (
          <div className="min-w-0">
            <div className={`text-[13.5px] font-semibold leading-none truncate ${t.textPrimary}`}>
              {settings.shopName}
            </div>
            {settings.tagline && (
              <div className={`text-[10.5px] leading-none truncate mt-1 ${t.textMuted}`}>{settings.tagline}</div>
            )}
          </div>
        )}
      </div>

      <div data-tour="sidebar-nav" className="flex-1 min-h-0 overflow-y-auto px-2 pt-1.5 pb-2">
        {groups.map((group, i) => (
          <div key={group.label} className={i === 0 ? "" : "mt-4"}>
            {!collapsed && (
              <div className={`px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${t.textMuted}`}>
                {group.label}
              </div>
            )}
            {collapsed && i > 0 && <div className={`mx-auto w-5 border-t mb-2 ${hair}`} />}
            <nav className="flex flex-col gap-px">
              {group.items.map((item) => (
                <Row key={item.to} item={item} />
              ))}
            </nav>
          </div>
        ))}
      </div>

      <div className={`border-t px-2 py-2 flex flex-col gap-px shrink-0 ${hair}`}>
        {settingsItem && <Row item={settingsItem} />}
        {/* The extras open as a sheet. They used to expand in place, which
            made the menu taller than a small phone could show -- and worse in
            landscape -- so the thing you wanted sat below the fold. */}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          title={collapsed ? "More" : undefined}
          className={`${rowBase} ${idle}`}
        >
          <MoreHorizontal className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} />
          {!collapsed && "More"}
          {unseenUpdate && (
            <span className={`flex w-1.5 h-1.5 ${collapsed ? "absolute top-1.5 right-3" : "ml-auto"}`}>
              <span className="absolute inset-0 rounded-full bg-sky-400 animate-ping" />
              <span className="relative w-1.5 h-1.5 rounded-full bg-sky-500" />
            </span>
          )}
        </button>
        {moreOpen && (
          <MoreSheet
            onClose={() => setMoreOpen(false)}
            items={moreItems({ user, unseenUpdate, openRestock, openChaser: () => openChaser(), openBrief, openWhatsNew })}
          />
        )}
        {/* The plan was a black slab the width of the menu -- the loudest
            thing on the desk, every hour of every day, for a shop that had
            already paid. It is a line now: still the one place a shop that
            never opens Settings finds out there is more, and still a receipt
            once bought. */}
        <button
          onClick={onOpenActivation}
          title={collapsed ? (onFree ? "See what upgrading adds" : tierLabel(tier)) : "Plan"}
          className={`${rowBase} ${idle}`}
        >
          <ShieldCheck
            className={`w-[17px] h-[17px] shrink-0 ${onFree ? "text-blue-600 dark:text-blue-400" : ""}`}
            strokeWidth={1.9}
          />
          {!collapsed &&
            (onFree ? (
              <>
                <span className="truncate">Free plan</span>
                <span className="ml-auto text-[11px] font-semibold text-blue-600 dark:text-blue-400">Upgrade</span>
              </>
            ) : (
              <span className="truncate">{tierLabel(tier)}</span>
            ))}
        </button>
      </div>

      <div className={`border-t px-2 py-2 shrink-0 ${hair}`}>
        <div className={`flex items-center gap-2.5 ${collapsed ? "flex-col gap-2" : "px-1"}`}>
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center font-semibold text-[11px] shrink-0 ${
              t.dark ? "bg-white/10 text-white" : "bg-neutral-900/[0.07] text-neutral-700"
            }`}
          >
            {user?.name?.[0] || "A"}
          </div>
          {!collapsed && (
            <div className="text-left min-w-0 flex-1">
              <div className={`text-[12.5px] font-medium leading-none truncate ${t.textPrimary}`}>{user?.name}</div>
              <div className={`text-[10.5px] leading-none mt-1 truncate ${t.textMuted}`}>{user?.role}</div>
            </div>
          )}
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
            <div className={`flex items-center gap-0.5 ${collapsed ? "flex-col" : ""}`}>
              <button
                onClick={signOut}
                title="Switch user"
                className={`p-1.5 rounded-md ${t.textMuted} ${t.dark ? "hover:bg-white/5" : "hover:bg-black/5"}`}
              >
                <Users className="w-[15px] h-[15px]" />
              </button>
              <button
                onClick={handlePowerOff}
                title="Power off"
                className={`p-1.5 rounded-md text-red-500 ${t.dark ? "hover:bg-white/5" : "hover:bg-black/5"}`}
              >
                <Power className="w-[15px] h-[15px]" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Narrowing the menu is something a shop does once, not something it
          needs under its thumb -- it sat at the top next to the shop's name,
          where it read as part of the logo. */}
      <button
        onClick={toggleCollapsed}
        aria-label={collapsed ? "Widen the sidebar" : "Narrow the sidebar"}
        title={collapsed ? "Widen the sidebar" : "Narrow the sidebar"}
        className={`border-t h-8 shrink-0 flex items-center gap-2 text-[11px] ${hair} ${
          collapsed ? "justify-center" : "px-3.5"
        } ${t.textMuted} ${t.dark ? "hover:bg-white/[0.04]" : "hover:bg-black/[0.03]"}`}
      >
        {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        {!collapsed && "Narrow"}
      </button>
    </aside>
  );
}
