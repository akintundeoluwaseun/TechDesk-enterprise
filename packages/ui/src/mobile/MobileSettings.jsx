import React from "react";
import { ArrowLeft, Store, Users, Smartphone, Sparkles, Cloud, ChevronRight } from "lucide-react";
import { Screen, ScreenTitle, Surface, useMobileTokens } from "./kit";
import { TAP } from "../lib/icons";

/**
 * Settings, on a phone.
 *
 * What was here was the desktop page at 412px: five tabs -- Shop, Users,
 * Device, Plan, Account -- squeezed into one strip across the top, the
 * whole of a section inside a card inside the page, pale grey on pale
 * grey, and the last line of it under the floating bar. Five one-word
 * labels in a row is a desktop idea: it asks you to guess which of five
 * drawers a thing is in, from a word, before you can look in any of them.
 *
 * A phone asks it the other way round. One list, each row saying in a
 * line what is behind it, and tapping one opens that section on its own
 * screen with a back arrow -- the shape every phone's own settings app
 * has. The sections themselves are unchanged: the same components the
 * desktop renders, in a phone's padding, with room under them for the bar.
 */

// What each section is, in the words of the person who owns the shop.
// Keyed by the tab keys SettingsPage already uses, so a deep link or a
// search result still lands in the right place.
const ABOUT = {
  shop: {
    icon: Store,
    label: "Your shop",
    sub: "Name, logo, what you do, and what prints on a receipt",
  },
  users: {
    icon: Users,
    label: "Staff",
    sub: "Who can use this, and what each of them may touch",
  },
  device: {
    icon: Smartphone,
    label: "This device",
    sub: "Backups, bringing data in, and what this one holds",
  },
  plan: {
    icon: Sparkles,
    label: "Your plan",
    sub: "What you are on, what the others open, what they cost",
  },
  account: {
    icon: Cloud,
    label: "Account",
    sub: "Your cloud records, head office, and getting help",
  },
};

export default function MobileSettings({ tabs = [], tab, onSelect, onBack, children }) {
  const m = useMobileTokens();
  const open = tabs.find((x) => x.key === tab) || null;
  const about = open ? ABOUT[open.key] : null;

  // A section, on its own screen.
  if (open) {
    return (
      <Screen>
        <header className="flex items-center gap-1 px-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            style={{ minWidth: TAP, minHeight: TAP }}
            className={`grid place-items-center rounded-full ${m.body}`}
          >
            <ArrowLeft className="w-6 h-6" strokeWidth={1.8} />
          </button>
          <h1 className={`text-[17px] font-semibold truncate ${m.title}`}>
            {about?.label || open.label}
          </h1>
        </header>
        {/* The section's own components, in a phone's margins. They were
            written for a desktop card, so they get the page instead of
            another card around them, and td-touch raises every control in
            them to a thumb -- see the rule in index.css. */}
        <div className="td-touch px-4 pt-1">{children}</div>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenTitle title="Settings" sub="Everything about this shop, and this phone" />
      <div className="px-4">
        <Surface className="px-4">
          {tabs.map((x, i) => {
            const a = ABOUT[x.key] || { label: x.label, sub: "" };
            const Icon = a.icon || Store;
            return (
              <button
                key={x.key}
                type="button"
                data-tour={`settings-tab-${x.key}`}
                onClick={() => onSelect?.(x.key)}
                style={{ minHeight: TAP + 16 }}
                className={`w-full flex items-center gap-3.5 py-3 text-left ${
                  i === tabs.length - 1 ? "" : `border-b ${m.hairline}`
                }`}
              >
                <span
                  className={`shrink-0 grid place-items-center w-11 h-11 rounded-[15px] ${
                    m.dark ? "bg-white/[0.06] text-neutral-300" : "bg-neutral-100 text-neutral-600"
                  }`}
                >
                  <Icon className="w-[22px] h-[22px]" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[16px] font-semibold tracking-[-0.01em] ${m.title}`}>
                    {a.label}
                  </span>
                  {a.sub && (
                    <span className={`block text-[13px] leading-snug mt-0.5 ${m.muted}`}>{a.sub}</span>
                  )}
                </span>
                <ChevronRight className={`w-5 h-5 shrink-0 ${m.muted}`} />
              </button>
            );
          })}
        </Surface>
      </div>
    </Screen>
  );
}
