// One icon scale for the whole app, and one minimum for anything a thumb
// has to hit.
//
// Before this there were eight icon sizes live on a single phone screen --
// 11, 14, 15x20, 16, 18, 21, 22 and 40 -- because every button picked its
// own. That is what "some icons are too small, some are too big" is: not a
// wrong number anywhere, just no agreed number anywhere.
//
// Three sizes is enough for a phone:
//   sm  beside text, inside a row, on a chip
//   md  a control in the app bar or a toolbar
//   lg  the bottom bar, where the icon IS the target
//
// TAP is the floor Apple and Google both publish for a touch target, and
// it is not negotiable: an icon drawn at 20px needs padding out to 44, not
// a bigger glyph. Drawing the icon bigger to make it hittable is how you
// get a bar full of giant mismatched symbols.
export const ICON = { sm: 18, md: 22, lg: 26 };
export const TAP = 44;

/** Tailwind-friendly pixel size for an icon at one of the three steps. */
export function iconSize(step = "md") {
  return ICON[step] || ICON.md;
}
