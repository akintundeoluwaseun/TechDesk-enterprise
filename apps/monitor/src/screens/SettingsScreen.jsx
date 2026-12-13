import React, { useEffect, useState } from "react";
import {
  Building2, Coins, LogOut, Phone, ShieldCheck, Sparkles, BellRing, BellOff,
  Sun, Moon, ChevronRight,
} from "lucide-react";
import { requestPermission } from "../notify";
import { useTheme, setTheme } from "../theme";
import { Chip, Row, ScreenTitle, SectionLabel, Surface, TAP } from "../kit";
import { CURRENCIES, currencyCode, setCurrency, money } from "../currency";

/** A paragraph of plain explanation, with its heading. No icon tile. */
function Note({ icon: Icon, title, children, tint = "text-ink-faint" }) {
  return (
    <div className="px-4 py-4 border-b border-line last:border-b-0">
      <div className="flex items-center gap-2.5 mb-1.5">
        <Icon className={tint} size={17} />
        <h3 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h3>
      </div>
      <p className="text-[13px] text-ink-soft leading-relaxed">{children}</p>
    </div>
  );
}

export default function SettingsScreen({ data, onSignOut, onTour }) {
  const business = data?.business || {};
  const branches = data?.branches || [];
  // Held in state as well as storage so the sample below updates as soon as
  // it is changed, rather than on the next screen.
  const [currency, setCurrencyState] = useState(currencyCode);
  // Not a switch: Monitor always notifies. This only says whether the phone
  // or browser lets it, and asks again if it hasn't been allowed yet.
  const [allowed, setAllowed] = useState(null);
  const [theme] = useTheme();
  useEffect(() => {
    requestPermission().then(setAllowed).catch(() => setAllowed(false));
  }, []);

  return (
    <div className="lg:max-w-3xl">
      <ScreenTitle title="Settings" sub="Your account, and how this app behaves." />

      <SectionLabel>This app</SectionLabel>
      <div className="px-4 lg:px-0">
        <Surface>
          <Row
            icon={allowed ? BellRing : BellOff}
            tone={allowed ? "good" : "warn"}
            title={`Notifications ${allowed ? "on" : allowed === false ? "blocked" : ""}`}
            sub={
              allowed
                ? "Every sale, and who still owes or hasn't collected, every 5 hours until it's sorted."
                : "Allow notifications for Monitor in your phone's settings, so you hear about every sale."
            }
            wrap
          />

          <div className="px-4 py-4 border-b border-line">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Appearance</h3>
              <Chip tone="plain">{theme === "dark" ? "Dark" : "Light"}</Chip>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-sunk border border-line">
              {[["light", "Light", Sun], ["dark", "Dark", Moon]].map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTheme(key)}
                  aria-pressed={theme === key}
                  style={{ minHeight: TAP - 6 }}
                  className={`flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
                    theme === key ? "bg-card text-ink border border-line" : "text-ink-faint hover:text-ink"
                  }`}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
          </div>

          <Row
            icon={Sparkles}
            tone="info"
            title="Take the tour"
            sub="A quick look round Monitor, one thing at a time."
            wrap
            onClick={onTour}
            right={<ChevronRight className="text-ink-faint" size={18} />}
            last
          />
        </Surface>
      </div>

      <SectionLabel>Your business</SectionLabel>
      <div className="px-4 lg:px-0">
        <Surface>
          <Row
            icon={Building2}
            tone="info"
            title={business.name || "Your business"}
            sub={`${branches.length} branch${branches.length === 1 ? "" : "es"} reporting to you`}
          />

          <div className="px-4 py-4">
            <div className="flex items-center gap-2.5 mb-1.5">
              <Coins className="text-amber-500" size={17} />
              <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Currency</h3>
            </div>
            <p className="text-[13px] text-ink-soft leading-relaxed mb-3">
              Branches send up figures, not a currency, so pick the one your shops sell in. It only
              changes how the numbers here are labelled.
            </p>
            <select
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value);
                setCurrencyState(e.target.value);
              }}
              style={{ minHeight: TAP }}
              className="w-full rounded-2xl px-3.5 text-[15px] bg-sunk border border-line text-ink outline-none focus:border-blue-500"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol}  {c.name} ({c.code})
                </option>
              ))}
            </select>
            <p className="text-[13px] text-ink-faint mt-2">Totals show as {money(45000, currency)}.</p>
          </div>
        </Surface>
      </div>

      <SectionLabel>Good to know</SectionLabel>
      <div className="px-4 lg:px-0">
        <Surface>
          <Note icon={ShieldCheck} title="Read only" tint="text-emerald-500">
            This app can look but never touch. Nothing you do here changes a sale, a repair or a
            stock count on any branch&rsquo;s computer.
          </Note>
          <Note icon={Phone} title="Adding a branch">
            On that shop&rsquo;s computer, open <b className="text-ink">Settings &rarr; Connect to HQ</b> and
            type your phone number. We text you a code &mdash; they ring you, you read it out.
          </Note>
        </Surface>
      </div>

      <div className="px-4 lg:px-0 mt-6">
        <button
          type="button"
          onClick={onSignOut}
          style={{ minHeight: 52 }}
          className="w-full lg:w-auto lg:px-10 rounded-2xl bg-card border border-rose-500/25 text-rose-600 dark:text-rose-400 font-semibold flex items-center justify-center gap-2 hover:bg-rose-500/10 transition-colors"
        >
          <LogOut size={17} /> Sign out
        </button>
        <p className="text-xs text-ink-faint text-center lg:text-left mt-5">TechDesk Monitor</p>
      </div>
    </div>
  );
}
