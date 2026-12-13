import React, { useCallback, useEffect, useState } from "react";
import { Monitor, RefreshCw } from "lucide-react";
import { api } from "./api";
import { session } from "./session";
import { notifyNewActivity, notifyNewSales, notifyReminders, requestPermission } from "./notify";
import BottomNav, { SideNav, ThemeButton } from "./components/BottomNav";
import { ACCENT } from "./kit";
import Tour, { tourDone } from "./components/Tour";
import Assistant from "./components/Assistant";
import DailyBrief, { briefDue } from "./components/DailyBrief";
import LoginScreen from "./screens/LoginScreen";
import HomeScreen from "./screens/HomeScreen";
import DevicesScreen from "./screens/DevicesScreen";
import BranchScreen from "./screens/BranchScreen";
import ReportsScreen from "./screens/ReportsScreen";
import SettingsScreen from "./screens/SettingsScreen";

// Often enough that the dashboard feels live when an owner is watching it,
// rare enough not to eat a data bundle sitting in a pocket.
const REFRESH_MS = 60_000;

export default function App() {
  const [token, setToken] = useState(undefined);   // undefined = still looking
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("home");
  const [branch, setBranch] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [touring, setTouring] = useState(false);
  // The figures behind the assistant and the daily summary (hq_insights).
  const [insights, setInsights] = useState(null);
  const [insightsAt, setInsightsAt] = useState(0);
  const [showBrief, setShowBrief] = useState(false);
  const loadInsights = useCallback(async (t, { ifOlderThan = 0 } = {}) => {
    if (!t || (ifOlderThan && Date.now() - insightsAt < ifOlderThan)) return;
    const res = await api.insights(t);
    if (res.ok) { setInsights(res); setInsightsAt(Date.now()); }
  }, [insightsAt]);

  useEffect(() => {
    session.get().then((t) => setToken(t || null));
  }, []);

  const load = useCallback(async (t, { quiet = false } = {}) => {
    if (!t) return;
    if (!quiet) setRefreshing(true);
    const res = await api.summary(t);
    setRefreshing(false);

    if (res.ok) {
      setData(res);
      setUpdatedAt(Date.now());
      setError("");
      // Anything in the feed this phone has not seen becomes a notification.
      // Deliberately not awaited: a slow or refused notification must never
      // hold up the numbers appearing on screen.
      const detailed = Array.isArray(res.recentSales);
      notifyNewActivity(res.activity, { skipSales: detailed }).catch(() => {});
      if (detailed) notifyNewSales(res.recentSales).catch(() => {});
      notifyReminders(res.owed, res.uncollected).catch(() => {});
      return;
    }
    // The session ended -- expired, or signed out from elsewhere. Clearing it
    // sends them to the sign-in screen instead of leaving a dead app that
    // refreshes into nothing.
    if (res.error === "no_session") {
      await session.clear();
      setToken(null);
      setData(null);
      return;
    }
    // Anything else, including being offline: keep showing what is already on
    // screen. Stale numbers are more use to a shop owner than an error page.
    setError(res.message || "Couldn't refresh just now.");
  }, []);

  // Asked once we know who they are, not on the splash screen -- a
  // permission prompt before the app has shown what it does is the one most
  // people refuse.
  useEffect(() => {
    if (!token) return;
    requestPermission().catch(() => {});
  }, [token]);

  // The tour, once, the first time there's a dashboard to show round.
  useEffect(() => {
    if (!data || tourDone()) return undefined;
    const t = setTimeout(() => setTouring(true), 900);
    return () => clearTimeout(t);
  }, [data]);

  useEffect(() => {
    if (!token) return;
    load(token);
    const id = setInterval(() => load(token, { quiet: true }), REFRESH_MS);
    return () => clearInterval(id);
  }, [token, load]);

  // The figures: on start, then every five minutes while Monitor is open.
  useEffect(() => {
    if (!token) return undefined;
    loadInsights(token);
    const id = setInterval(() => loadInsights(token), 5 * 60_000);
    return () => clearInterval(id);
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // The daily summary, the first time Monitor opens each day -- after the
  // tour on a very first start, never on top of it.
  useEffect(() => {
    if (insights?.ok && !touring && tourDone() && briefDue(insights.today)) setShowBrief(true);
  }, [insights, touring]);

  if (token === undefined) {
    return (
      <div className="min-h-screen grid place-items-center">
        <div className="w-14 h-14 rounded-[20px] grid place-items-center animate-pulse" style={{ background: ACCENT }}>
          <Monitor className="text-white" size={26} />
        </div>
      </div>
    );
  }

  if (token === null) {
    return (
      <div className="relative min-h-screen">
        <div className="relative z-10">
          <LoginScreen
            onSignedIn={async (t) => {
              await session.set(t);
              setToken(t);
            }}
          />
        </div>
      </div>
    );
  }

  async function signOut() {
    await api.logout(token);
    await session.clear();
    setToken(null);
    setData(null);
    setTab("home");
    setBranch(null);
  }

  function openBranch(branchId) {
    const found = (data?.branches || []).find((b) => b.id === branchId);
    if (found) setBranch(found);
  }

  function go(next) {
    setBranch(null);
    setTab(next);
    window.scrollTo({ top: 0 });
  }

  const screen = branch ? (
    <BranchScreen token={token} branch={branch} insights={insights} onBack={() => setBranch(null)} />
  ) : tab === "home" ? (
    <HomeScreen data={data} insights={insights} updatedAt={updatedAt} onOpenBranch={openBranch} onSeeAll={() => go("devices")} />
  ) : tab === "devices" ? (
    <DevicesScreen data={data} insights={insights} onOpenBranch={openBranch} />
  ) : tab === "reports" ? (
    <ReportsScreen data={data} insights={insights} />
  ) : (
    <SettingsScreen data={data} onSignOut={signOut} onTour={() => { go("home"); setTimeout(() => setTouring(true), 300); }} />
  );

  return (
    // A phone gets one column and a bar at the bottom; a computer gets a
    // sidebar and the full width, laid out as a dashboard rather than a
    // phone screen stretched sideways.
    <div className="relative min-h-screen">
      <SideNav
        tab={tab}
        onChange={go}
        business={data?.business}
        onRefresh={() => load(token)}
        refreshing={refreshing}
        onTour={() => { go("home"); setTimeout(() => setTouring(true), 300); }}
        onSignOut={signOut}
      />

      <div className="relative z-10 lg:pl-64">
        <div className="mx-auto w-full max-w-md lg:max-w-6xl lg:px-6">
          <header className="flex items-center gap-3 px-4 pt-4 pb-3 lg:hidden">
            <div className="w-9 h-9 rounded-[12px] grid place-items-center shrink-0" style={{ background: ACCENT }}>
              <Monitor className="text-white" size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-semibold tracking-[-0.01em] leading-tight truncate">
                {data?.business?.name || "Your business"}
              </div>
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-faint mt-0.5">Monitor</div>
            </div>
            <ThemeButton className="w-11 h-11 rounded-full bg-card border border-line grid place-items-center text-ink-soft" />
            <button
              onClick={() => load(token)}
              aria-label="Refresh"
              className="w-11 h-11 rounded-full bg-card border border-line grid place-items-center text-ink-soft"
            >
              <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
            </button>
          </header>
          <div className="hidden lg:block h-8" />

          {error && (
            <p className="mx-4 lg:mx-0 mb-3 px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[13px]">
              {error} Showing the last update.
            </p>
          )}

          {/* Clears the floating nav on a phone, plus the gesture bar underneath it. */}
          <main key={branch ? `b-${branch.id}` : tab} className="m-fade pb-[calc(112px+env(safe-area-inset-bottom))] lg:pb-12">
            {screen}
          </main>
        </div>
      </div>

      {!branch && <BottomNav tab={tab} onChange={go} />}
      {touring && <Tour onDone={() => setTouring(false)} />}
      {!touring && (
        <Assistant
          insights={insights}
          offline={data?.stats?.devicesNeedingAttention || 0}
          onNeedInsights={() => loadInsights(token, { ifOlderThan: 2 * 60_000 })}
        />
      )}
      {showBrief && (
        <DailyBrief
          insights={insights}
          owner={data?.business?.ownerName}
          offline={data?.stats?.devicesNeedingAttention || 0}
          onClose={() => setShowBrief(false)}
        />
      )}
    </div>
  );
}
