/**
 * The greys, shared by the desktop, phone and web builds.
 *
 * Tailwind's own neutral scale bottoms out at #0a0a0a. On a monitor in a
 * shop that is not "dark", it is off -- the app read as a hole cut in the
 * desk, every surface the same black, and the blue accent glowing out of a
 * void. The dark end is lifted here and given a slight cool cast, so the
 * page, the panels and the raised controls separate from one another the
 * way they already do in daylight.
 *
 * Only 600 and below the waterline are changed. The light end is
 * Tailwind's own, and these same values carry the app's darkest text, so
 * they stay well inside contrast on a white page.
 */
export default {
  theme: {
    extend: {
      colors: {
        neutral: {
          600: "#5A6170",
          700: "#414855",
          800: "#2E333E",
          900: "#22262F",
          950: "#1A1D24",
        },
      },
    },
  },
};
