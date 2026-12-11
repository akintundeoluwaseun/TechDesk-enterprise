import { useEffect, useState } from "react";

// The width Tailwind calls `md`. Below it the app is a phone app; at or
// above it, the desktop one. One number, in one place, so the JS switch
// and the `md:` classes can never disagree about where the line is.
export const PHONE_MAX = 767;
const QUERY = `(max-width: ${PHONE_MAX}px)`;

/**
 * Is this a phone-width screen?
 *
 * The phone and desktop shells are different trees, not one tree with
 * different classes, so the choice has to be made in JavaScript: hiding
 * one of them with CSS would leave both in the DOM -- two sets of inputs
 * with the same ids, two of every heading, and every test seeing each
 * piece of text twice.
 *
 * Defaults to desktop where matchMedia does not exist (jsdom, an old
 * WebView), which is the safe way round: the desktop page works at any
 * width, where the phone page assumes a bottom bar and a thumb.
 */
export function useIsPhone() {
  const [phone, setPhone] = useState(
    () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia(QUERY);
    const onChange = (e) => setPhone(e.matches);
    setPhone(mq.matches);
    // Safari below 14 only has the deprecated pair, and the Android WebView
    // on older devices is in the same boat.
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", onChange);
      else mq.removeListener(onChange);
    };
  }, []);

  return phone;
}
