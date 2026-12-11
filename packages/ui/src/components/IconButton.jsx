import React from "react";

import { ICON, TAP } from "../lib/icons";

// A button whose target is 44x44 whatever the icon inside it measures.
//
// The phone app bar used to be three bare `<button><Icon/></button>`: no
// padding, so the hit area was the glyph itself -- a 20px bell, a 24px
// menu. Half the minimum, on the control every shop touches most. The fix
// is not a bigger icon, it is padding the target out around a correctly
// sized icon, which is what this does.
//
// Negative margin keeps the layout honest: the button claims 44x44 for the
// thumb while sitting on the same optical line as the text beside it.
export default function IconButton({
  icon: Icon,
  label,
  size = "md",
  tone = "",
  badge = false,
  badgeClass = "bg-sky-500",
  inset = true,
  className = "",
  ...rest
}) {
  const px = ICON[size] || ICON.md;
  return (
    <button
      type="button"
      aria-label={label}
      className={`relative inline-grid place-items-center shrink-0 rounded-full ${
        inset ? "-m-2 p-2" : "p-2"
      } ${tone} ${className}`}
      style={{ minWidth: TAP, minHeight: TAP }}
      {...rest}
    >
      <Icon style={{ width: px, height: px }} aria-hidden="true" />
      {badge && (
        <span
          className={`absolute rounded-full ${badgeClass}`}
          style={{ width: 8, height: 8, top: 8, right: 8 }}
          aria-hidden="true"
        />
      )}
    </button>
  );
}
