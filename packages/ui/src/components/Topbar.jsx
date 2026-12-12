import React from "react";
import { useThemeTokens } from "../lib/ThemeContext";

// Ctrl on Windows/Linux, the Command glyph on a Mac -- shown on the search
// badge in DeskHeader and in the shortcuts list, so the hint matches the
// keyboard in front of you.
export const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || "");
export const MOD_KEY_LABEL = IS_MAC ? "\u2318" : "Ctrl";

/**
 * A page's own header: what this page is, and what you can do on it.
 *
 * Search, the light switch, the bell and the account menu used to be in
 * here too, in the same wrapping row as `action`. That made the app's
 * controls move about from page to page -- on Inventory, with four page
 * buttons, the row wrapped and the search box landed between the title
 * and "Restock planner". They are in DeskHeader now, one bar above every
 * page, and this is only ever the title, the line under it, and this
 * page's own buttons.
 */
export default function Topbar({ title, subtitle, action }) {
  const t = useThemeTokens();

  return (
    <div className="flex items-start justify-between gap-4 mb-5 md:mb-7 flex-wrap">
      <div className="min-w-0">
        <h1 className={`text-[22px] md:text-[28px] font-bold leading-tight tracking-[-0.02em] ${t.textPrimary}`}>
          {title}
        </h1>
        {subtitle && (
          <p className={`text-[13px] md:text-[15px] ${t.textSecondary} mt-0.5 md:mt-1.5`}>{subtitle}</p>
        )}
      </div>

      {action && <div className="flex flex-wrap items-center gap-2 md:gap-2.5">{action}</div>}
    </div>
  );
}
