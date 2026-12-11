import React, { createContext, useContext, useState } from "react";
import { PHONE_MAX } from "./useIsPhone";

const STORAGE_KEY = "techdesk_hide_startup_tutorial";
const HelpContext = createContext(null);

// A phone does not get a wall of text over the app on launch.
//
// The tutorial opened on every single startup until someone found the
// "don't show this on startup" tick inside it -- on a desktop that is a
// panel beside the app you are already looking at, and on a phone it is
// the whole screen, eight paragraphs of it, in front of a shop that
// opened the app to ring up a sale. It is still one tap away in the menu,
// and the guided tour still offers itself; it simply stops being the
// first thing a phone shows.
function phoneWidth() {
  try {
    return typeof window !== "undefined"
      && typeof window.matchMedia === "function"
      && window.matchMedia(`(max-width: ${PHONE_MAX}px)`).matches;
  } catch {
    return false;
  }
}

export function HelpProvider({ children }) {
  const [open, setOpen] = useState(() => localStorage.getItem(STORAGE_KEY) !== "1" && !phoneWidth());

  function dismiss(dontShowAgain) {
    if (dontShowAgain) localStorage.setItem(STORAGE_KEY, "1");
    setOpen(false);
  }

  return (
    <HelpContext.Provider value={{ open, openHelp: () => setOpen(true), dismiss }}>
      {children}
    </HelpContext.Provider>
  );
}

export function useHelp() {
  const ctx = useContext(HelpContext);
  if (!ctx) throw new Error("useHelp must be used within HelpProvider");
  return ctx;
}
