import { IS_DESKTOP_APP } from "../lib/platform";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Bell,
  Sun,
  ChevronDown,
  ChevronRight,
  Power,
  Settings as SettingsIcon,
  Users as UsersIcon,
  HelpCircle,
  X,
} from "lucide-react";
import { announcementFeedItems } from "../lib/announcements";
import { useTheme, useThemeTokens } from "../lib/ThemeContext";
import { useAuth, canAccess } from "../lib/AuthContext";
import { searchEverything } from "../lib/searchAll";
import { notificationFeed, notifStyle, timeAgo, isUnread, unreadCount } from "../lib/notifications";
import { useHelp } from "../lib/HelpContext";
import { db } from "../lib/db";
import ShopMark from "./ShopMark";
import { MOD_KEY_LABEL } from "./Topbar";

/**
 * The app's own bar, above every page.
 *
 * Search, the light switch, notifications and the account menu are the
 * app's, not any page's -- but they were rendered by Topbar, inside the
 * page, in the same wrapping flex row as that page's own buttons. On
 * Inventory, which has four, the row wrapped and the search box ended up
 * sitting between the page title and "Restock planner", with the bell and
 * the avatar in the middle of a row of page actions. Where the app's
 * controls were depended on how many buttons the page had.
 *
 * They live here now: one bar, pinned to the top of the content column,
 * the same on all eight pages. The page below it gets its title and its
 * own actions to itself. A phone never sees this -- MobileAppBar is its
 * equivalent, and has been since the first pass.
 */
export default function DeskHeader() {
  const { toggleDark } = useTheme();
  const t = useThemeTokens();
  const navigate = useNavigate();
  const { user, isAdmin, signOut } = useAuth();
  const { openHelp } = useHelp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef(null);

  // The badge next to the search box advertised a shortcut that was never
  // actually wired up -- this makes it real.
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === "Escape" && document.activeElement === searchRef.current) {
        setQuery("");
        searchRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const [clearedAt, setClearedAt] = useState(() => db.getNotifClearedAt());

  // The same feed the phone's app bar shows, so the two never disagree.
  const notifFeed = useMemo(() => notificationFeed(clearedAt, 8, announcementFeedItems()), [clearedAt]);
  const unread = unreadCount(notifFeed, clearedAt);
  const hasAlerts = isAdmin && unread > 0;

  // Closing and clearing are separate on purpose. They used to be the same
  // action, so glancing at the bell and shutting it again wiped everything.
  function closeNotifications() {
    setNotifOpen(false);
  }

  function clearNotifications() {
    db.clearNotifications();
    setClearedAt(db.getNotifClearedAt());
  }

  const searchResults = useMemo(
    () => searchEverything(query, (path) => canAccess(user, path)),
    [query, user]
  );

  function goTo(path) {
    setQuery("");
    navigate(path);
  }

  function handlePowerOff() {
    if (window.techdesk?.quit) {
      window.techdesk.quit();
    } else {
      window.close();
    }
  }

  function handleSwitchUser() {
    signOut();
  }

  // Three grey circles at the end of the bar read as three unrelated buttons
  // someone had dropped there. They are tools: one shape, flat, with the
  // hover doing the work a filled circle used to do.
  const iconBtn = `w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
    t.dark ? "hover:bg-white/[0.06]" : "hover:bg-black/[0.05]"
  }`;
  const hair = t.dark ? "bg-white/[0.09]" : "bg-black/[0.09]";

  return (
    <header
      className={`hidden md:flex sticky top-0 z-30 items-center gap-1.5 px-5 lg:px-7 h-16 border-b backdrop-blur-xl ${
        t.dark ? "border-white/[0.07] bg-neutral-950/70" : "border-black/[0.06] bg-white/60"
      }`}
    >
        {/* A 420px pill floating in an empty bar read as a form someone had
            left open. It is a field at the end of a row of tools now: the
            same height as the buttons beside it, and only as wide as a thing
            you type two words into. */}
        <div className="relative min-w-0 flex-1 max-w-[380px]">
          <div
            className={`flex items-center gap-2.5 h-10 rounded-xl px-3.5 border transition-colors focus-within:border-blue-500 ${
              t.dark ? "border-white/[0.09] bg-white/[0.03]" : "border-black/[0.09] bg-black/[0.02]"
            }`}
          >
            <Search className={`w-[18px] h-[18px] shrink-0 ${t.textMuted}`} />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search anything..."
              className="bg-transparent outline-none text-[15px] flex-1 min-w-0"
            />
            {query ? (
              <button onClick={() => setQuery("")} className={t.textMuted}>
                <X className="w-4 h-4" />
              </button>
            ) : (
              <span
                title={`Press ${MOD_KEY_LABEL}+K to search`}
                className={`text-[11.5px] font-medium tracking-wide whitespace-nowrap ${t.textMuted}`}
              >
                {MOD_KEY_LABEL}+K
              </span>
            )}
          </div>
          {query && (
            <div className={`absolute top-full mt-2 w-full rounded-xl overflow-hidden z-20 ${t.cardBg}`}>
              {searchResults.length === 0 ? (
                <div className={`px-4 py-3 text-[15px] ${t.textMuted}`}>No results</div>
              ) : (
                searchResults.map((r, i) => (
                  <button
                    key={i}
                    onClick={() => goTo(r.path)}
                    className={`w-full text-left px-4 py-3 text-[15px] flex items-center justify-between ${
                      t.dark ? "hover:bg-white/5" : "hover:bg-black/5"
                    }`}
                  >
                    <span className={t.textPrimary}>{r.label}</span>
                    <span className={`text-[13px] ${t.textMuted}`}>{r.type}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="ml-auto" aria-hidden="true" />

        <button onClick={toggleDark} aria-label="Switch light and dark" className={iconBtn}>
          <Sun className={`w-[20px] h-[20px] ${t.textSecondary}`} />
        </button>

        {isAdmin && (
        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen((o) => !o);
              setMenuOpen(false);
            }}
            className={`relative ${iconBtn}`}
          >
            <Bell className={`w-[20px] h-[20px] ${t.textSecondary}`} />
            {hasAlerts && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-blue-500" />}
          </button>
          {notifOpen && (
            <div className={`absolute right-0 top-full mt-2 w-96 rounded-2xl overflow-hidden z-20 shadow-xl ${t.cardBg}`}>
              <div className={`px-4 py-3 flex items-center justify-between border-b ${t.divider}`}>
                <div className="flex items-center gap-2">
                  <Bell className={`w-4 h-4 ${t.textSecondary}`} />
                  <span className={`font-semibold text-sm ${t.textPrimary}`}>Notifications</span>
                  {unread > 0 && (
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        t.dark ? "bg-blue-500/20 text-blue-400" : "bg-blue-100 text-blue-600"
                      }`}
                    >
                      {unread} new
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {notifFeed.length > 0 && (
                    <button
                      onClick={clearNotifications}
                      className={`text-xs font-medium px-2.5 py-1 rounded-lg ${t.textSecondary} ${
                        t.dark ? "hover:bg-white/5" : "hover:bg-black/5"
                      }`}
                    >
                      Clear
                    </button>
                  )}
                  <button
                    onClick={closeNotifications}
                    aria-label="Close notifications"
                    className={`p-1 rounded-lg ${t.textMuted} ${
                      t.dark ? "hover:bg-white/5" : "hover:bg-black/5"
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="max-h-96 overflow-y-auto">
                {notifFeed.length === 0 ? (
                  <div className={`px-4 py-6 text-center text-sm ${t.textMuted}`}>Nothing new</div>
                ) : (
                  notifFeed.map((item, i) => {
                    const style = notifStyle(item.type);
                    const Icon = style.Icon;
                    const fresh = isUnread(item, clearedAt);
                    return (
                      <div
                        key={item.id || i}
                        className={`flex gap-3 px-4 py-3 border-b ${t.divider} ${
                          fresh ? (t.dark ? "bg-blue-500/10" : "bg-blue-50") : ""
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            t.dark ? style.dark : style.light
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className={`text-sm font-semibold ${t.textPrimary}`}>{style.label}</span>
                            <span className={`text-xs shrink-0 flex items-center gap-1.5 ${t.textMuted}`}>
                              {timeAgo(item.createdAt)}
                              {fresh && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />}
                            </span>
                          </div>
                          <p className={`text-xs mt-0.5 ${t.textSecondary}`}>{item.message}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                onClick={() => {
                  setNotifOpen(false);
                  navigate("/activity");
                }}
                className={`w-full px-4 py-3 text-sm font-medium flex items-center justify-center gap-1 ${
                  t.dark ? "text-blue-400 hover:bg-white/5" : "text-blue-600 hover:bg-black/5"
                }`}
              >
                View all notifications <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
        )}

        <div className={`w-px h-6 mx-2 ${hair}`} aria-hidden="true" />

        <div className="relative">
          <button
            onClick={() => {
              setMenuOpen((o) => !o);
              setNotifOpen(false);
            }}
            className={`flex items-center gap-1 h-10 pl-1.5 pr-1.5 rounded-xl transition-colors ${
              t.dark ? "hover:bg-white/[0.06]" : "hover:bg-black/[0.05]"
            }`}
          >
            <ShopMark size={30} rounded="rounded-lg" className="w-[30px] h-[30px]" />
            <ChevronDown className={`w-4 h-4 ${t.textMuted}`} />
          </button>
          {menuOpen && (
            <div className={`absolute right-0 top-full mt-2 w-60 rounded-xl overflow-hidden z-20 ${t.cardBg}`}>
              <div className={`px-4 py-3 border-b ${t.divider}`}>
                <div className={`text-[15px] font-semibold ${t.textPrimary}`}>{user?.name}</div>
                <div className={`text-[13px] mt-0.5 ${t.textMuted}`}>{user?.role}</div>
              </div>
              {isAdmin && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    navigate("/settings");
                  }}
                  className={`w-full flex items-center gap-2 px-4 py-3 text-[15px] ${t.textPrimary} ${
                    t.dark ? "hover:bg-white/5" : "hover:bg-black/5"
                  }`}
                >
                  <SettingsIcon className="w-[18px] h-[18px]" /> Settings
                </button>
              )}
              <button
                onClick={() => {
                  setMenuOpen(false);
                  handleSwitchUser();
                }}
                className={`w-full flex items-center gap-2 px-4 py-3 text-[15px] ${t.textPrimary} ${
                  t.dark ? "hover:bg-white/5" : "hover:bg-black/5"
                }`}
              >
                <UsersIcon className="w-[18px] h-[18px]" /> Switch user
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  openHelp();
                }}
                className={`w-full flex items-center gap-2 px-4 py-3 text-[15px] ${t.textPrimary} ${
                  t.dark ? "hover:bg-white/5" : "hover:bg-black/5"
                }`}
              >
                <HelpCircle className="w-[18px] h-[18px]" /> Help
              </button>
{IS_DESKTOP_APP && (
              <button
                onClick={handlePowerOff}
                className={`w-full flex items-center gap-2 px-4 py-3 text-[15px] text-red-500 ${
                  t.dark ? "hover:bg-white/5" : "hover:bg-black/5"
                }`}
              >
                <Power className="w-[18px] h-[18px]" /> Power off
              </button>
              )}
            </div>
          )}
        </div>
    </header>
  );
}
