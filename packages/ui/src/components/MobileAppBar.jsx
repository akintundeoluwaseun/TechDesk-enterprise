import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Search,
  LayoutGrid,
  ShoppingCart,
  Wrench,
  Box,
  Users,
  BarChart3,
  ClipboardList,
  Settings,
  HelpCircle,
  Sparkles, Sunrise, Wallet, PackageSearch } from "lucide-react";
import { useTheme, useThemeTokens } from "../lib/ThemeContext";
import { useAuth, canAccess } from "../lib/AuthContext";
import { useSettings } from "../lib/SettingsContext";
import { useLicense } from "../lib/LicenseContext";
import { tierLabel } from "../lib/tier";
import { useHelp } from "../lib/HelpContext";
import MobileMenu from "../mobile/MobileMenu";
import MobileNotices from "../mobile/MobileNotices";
import IconButton from "./IconButton";
import { searchEverything } from "../lib/searchAll";
import { notificationFeed, notifStyle, timeAgo, isUnread, unreadCount } from "../lib/notifications";
import { IS_ANDROID_APP, IS_DESKTOP_APP } from "../lib/platform";
import { useCloseOnBack } from "../lib/useCloseOnBack";
import { announcementFeedItems } from "../lib/announcements";
import { db } from "../lib/db";
import { openWhatsNew, useUnseenUpdate } from "../lib/whatsNew";
import { openBrief } from "../lib/brief";
import { openChaser } from "../lib/chaser";
import { openRestock } from "../lib/restock";

// The phone's persistent header, and behind its menu button the whole app.
//
// The drawer used to list four pages -- the four the bottom bar already
// shows were left out of it, and search, notifications and help were only
// ever in the desktop topbar, which hides itself on a phone. So the menu
// was half an app. It now carries every destination the sidebar has, plus
// the three app-wide controls, because on a phone this IS the menu.
// Every route the app has, so nothing can go unreachable on a phone.
// `onBar` marks the four the floating nav already carries: the menu leaves
// those out rather than listing them a second time one tap above the tabs
// that already do it, which is what a sidebar does and a phone does not.
const MENU_ITEMS = [
  { to: "/", label: "Today", icon: LayoutGrid, end: true, onBar: true },
  { to: "/sales", label: "Sales", icon: ShoppingCart, onBar: true },
  { to: "/repairs", label: "Repairs", icon: Wrench, onBar: true },
  { to: "/inventory", label: "Stock", icon: Box, onBar: true },
  { to: "/customers", label: "Customers", icon: Users, sub: "Who buys from you, and who owes" },
  { to: "/reports", label: "Reports", icon: BarChart3, sub: "What the shop took, and what it made" },
  { to: "/activity", label: "What has happened", icon: ClipboardList, sub: "Every change, and who made it" },
  { to: "/settings", label: "Settings", icon: Settings, sub: "Your shop, your staff, your receipts" },
];

export default function MobileAppBar({ onOpenActivation }) {
  const t = useThemeTokens();
  const { dark, toggleDark } = useTheme();
  const { settings } = useSettings();
  const { user, signOut } = useAuth();
  const { tier } = useLicense();
  const restricted = false;
  const { openHelp } = useHelp();
  const unseenUpdate = useUnseenUpdate();
  const [drawer, setDrawer] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  // This is exactly the bug report "the back button closes the whole app":
  // opening either panel is just local state, so it left nothing on the
  // WebView's own history for Android's back gesture to land on, and it
  // fell through to the OS. Now each panel owns one entry while it's open.
  useCloseOnBack(drawer, () => setDrawer(false));
  useCloseOnBack(notifOpen, () => setNotifOpen(false));
  const [query, setQuery] = useState("");
  const [clearedAt, setClearedAt] = useState(() => db.getNotifClearedAt());
  const navigate = useNavigate();

  const items = MENU_ITEMS.filter((i) => canAccess(user, i.to)).map((i) =>
    i.to === "/repairs" ? { ...i, label: settings.labels?.navRepairs || "Repairs" } : i
  );
  const initial = (user?.name || "?").charAt(0).toUpperCase();

  // Recomputed when the panel opens or is cleared, which is the only time a
  // phone is looking at it.
  // Passed, not merely depended on -- see the note in Topbar. The same bug
  // was in both surfaces, which is what sharing a feed but not a call site
  // gets you.
  const feed = useMemo(() => notificationFeed(clearedAt, 8, announcementFeedItems()), [notifOpen, clearedAt]);
  const unread = unreadCount(feed, clearedAt);

  const results = useMemo(
    () => searchEverything(query, (path) => canAccess(user, path)),
    [query, user]
  );

  function go(to) {
    setDrawer(false);
    setQuery("");
    navigate(to);
  }

  // What used to be a second sheet called More, hidden behind a row inside
  // the menu. Two sheets deep for "show me who owes me" is one more than a
  // phone should ask for, so they are rows in the same list now.
  const tools = [
    canAccess(user, "/inventory") && {
      label: "Restock planner", sub: "What to buy, and how much", icon: PackageSearch,
      onClick: () => { setDrawer(false); openRestock(); },
    },
    canAccess(user, "/sales") && {
      label: "Money owed", sub: "Everyone who still owes you", icon: Wallet,
      onClick: () => { setDrawer(false); openChaser(); },
    },
    {
      label: "Morning brief", sub: "Where the shop stands today", icon: Sunrise,
      onClick: () => { setDrawer(false); openBrief(); },
    },
    {
      label: "What's new", sub: "What changed in this version", icon: Sparkles, dot: unseenUpdate,
      onClick: () => { setDrawer(false); openWhatsNew(); },
    },
    {
      label: "How to use TechDesk", sub: "The guided tour, and the basics", icon: HelpCircle,
      onClick: () => { setDrawer(false); openHelp(); },
    },
  ].filter(Boolean);

  return (
    <>
      {/* Android 15 draws apps edge to edge, so without this the shop name
          renders behind the clock and the battery. It is zero on a desktop,
          so the same header is correct in both shells.

          Four controls used to live up here -- menu, theme, bell, avatar --
          over a shop name and a shouty caps tagline, in 56px. On a phone
          that is a toolbar, not a header: it competes with the page's own
          title for the top of the screen and leaves no room for either. So
          the tagline is gone, the theme toggle moved into More where it was
          already duplicated, and the menu moved onto the avatar, which is
          where a phone keeps "me and my settings". What is left is the shop
          you are in, anything new, and you. The page under it supplies its
          own large title. */}
      <header
        style={{ paddingTop: "env(safe-area-inset-top)" }}
        className={`md:hidden sticky top-0 z-30 flex items-center gap-2 px-5 h-14 box-content ${
          dark ? "bg-neutral-950" : "bg-neutral-100"
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className={`text-[15px] font-bold leading-tight truncate ${t.textPrimary}`}>
            {settings.shopName}
          </div>
        </div>

        <IconButton
          icon={Bell}
          label="Notifications"
          badge={unread > 0}
          badgeClass="bg-blue-500"
          className={t.textSecondary}
          onClick={() => {
            setDrawer(false);
            setNotifOpen((o) => !o);
          }}
        />

        {/* The avatar is the menu. It carries the tour's target because the
            tour's first step is "tap here to open it", and this is now the
            only thing that does. */}
        <button
          type="button"
          data-tour="menu-button"
          aria-label="Menu"
          onClick={() => {
            setNotifOpen(false);
            setDrawer(true);
          }}
          className={`relative shrink-0 w-11 h-11 -mr-1.5 grid place-items-center`}
        >
          <span
            className={`w-9 h-9 rounded-full grid place-items-center text-[13px] font-bold ${
              dark ? "bg-white text-black" : "bg-neutral-900 text-white"
            }`}
          >
            {initial}
          </span>
          {unseenUpdate && (
            <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-sky-500 ring-2 ring-neutral-950" aria-hidden="true" />
          )}
        </button>
      </header>

      {notifOpen && (
        <MobileNotices
          feed={feed}
          unread={unread}
          isFresh={(item) => isUnread(item, clearedAt)}
          styleFor={notifStyle}
          timeAgo={timeAgo}
          onClear={() => {
            db.clearNotifications();
            setClearedAt(db.getNotifClearedAt());
          }}
          onSeeAll={() => {
            setNotifOpen(false);
            navigate("/activity");
          }}
          onClose={() => setNotifOpen(false)}
        />
      )}

      {/* "You", as a sheet from the thumb. See mobile/MobileMenu.jsx for
          why this is no longer a drawer from the left. */}
      {drawer && (
        <MobileMenu
          shopName={settings.shopName}
          userName={user?.name}
          initial={initial}
          planTitle={tier === "free" ? "You are on the free TechDesk" : tierLabel(tier)}
          planLine={
            tier === "free"
              ? "See what Business and Enterprise open up"
              : "Tap to renew, or see what you get"
          }
          planTone={restricted ? "warn" : "accent"}
          onPlan={() => {
            setDrawer(false);
            onOpenActivation?.();
          }}
          places={items.filter((i) => !i.onBar)}
          tools={tools}
          search={{ value: query, onChange: setQuery, results }}
          onGo={go}
          dark={dark}
          onToggleDark={toggleDark}
          showSignOut={IS_DESKTOP_APP}
          onSignOut={signOut}
          onQuit={() => (window.techdesk?.quit ? window.techdesk.quit() : window.close())}
          onClose={() => { setDrawer(false); setQuery(""); }}
        />
      )}

    </>
  );
}
