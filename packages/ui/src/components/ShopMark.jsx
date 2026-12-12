import React from "react";
import { useSettings } from "../lib/SettingsContext";
import { useThemeTokens } from "../lib/ThemeContext";
import BrandMark from "./BrandMark";

/**
 * The shop, as a picture.
 *
 * A shop uploads its logo in Settings and it went exactly one place: the
 * receipt. Everywhere the app itself showed the shop -- the sidebar, the
 * phone's header, the menu sheet -- it showed a letter in a circle, or
 * TechDesk's own mark, so the thing the owner had chosen to represent
 * their business was the one thing their business never appeared as.
 *
 * One component, one image, everywhere. Without a logo it falls back to
 * the shop's own initial, not the signed-in person's: this is the shop,
 * and on a phone the person is named in words right beside it.
 *
 * `fallback="brand"` keeps TechDesk's mark where that is what a blank
 * shop should show -- the sidebar, which is the product's own chrome.
 */
export default function ShopMark({ size = 36, className = "", fallback = "initial", rounded = "rounded-full" }) {
  const { settings } = useSettings();
  const t = useThemeTokens();
  const box = { width: size, height: size };

  if (settings?.logo) {
    return (
      <img
        src={settings.logo}
        alt=""
        aria-hidden="true"
        style={box}
        className={`shrink-0 object-cover ${rounded} ${className}`}
      />
    );
  }

  if (fallback === "brand") {
    return <BrandMark className={`shrink-0 ${className}`} />;
  }

  const letter = (settings?.shopName || "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      style={{ ...box, fontSize: Math.round(size * 0.4) }}
      className={`shrink-0 grid place-items-center font-bold ${rounded} ${
        t.dark ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"
      } ${className}`}
    >
      {letter}
    </span>
  );
}
