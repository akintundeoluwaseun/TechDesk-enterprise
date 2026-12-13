# TechDesk Monitor

The owner's read-only view of every branch, on their phone. An Enterprise
feature, which is why it lives in this repo, but its own app: its own package
id (`com.techdesk.monitor`), its own version, and its own release tag.

## Running it

    npm install
    npm run dev

It talks to the live backend. To see it with data but without a real branch,
point the `hq-data` calls at fixtures in your browser's devtools, or connect a
desktop and let it sync.

## How it signs in

HQ types their registered number, a code is texted to it, and the app gets a
session token. Not Supabase Auth -- see `supabase/functions/README.md` in the
website repo for why.

The token is the only credential on the phone. It is kept through Capacitor
Preferences, which is real app storage on Android; losing it costs a sign-in,
not data.

**`session.js` boxes the Capacitor plugin rather than returning it.** Plugins
are Proxy objects, and returning one from an `async` function makes JavaScript
treat it as a thenable and call `.then()` on it -- which the proxy answers as a
plugin method that does not exist, so the await never settles and the app hangs
on its loading screen. That is not obvious from the outside, hence the comment
in the file and this note.

## Read only

Nothing in this app writes. There is no endpoint it could write through: the
functions it calls answer questions and nothing else.

## Building the APK

Push a `monitor-v*` tag, or run the **Build TechDesk Monitor for Android**
workflow by hand. Without the four `ANDROID_*` secrets it produces a
debug-signed APK, which side-loads but cannot be upgraded in place by a later
signed build.

## The design

Monitor shares the shop app's design language but not its code: it is its own
app, with its own React, so it cannot import `@techdesk/ui`. `src/kit.jsx`
repeats the phone kit's vocabulary on Monitor's own Tailwind tokens --
`ScreenTitle`, `Surface`, `Chip`, `FilterRow`, `Row`, `SectionLabel`,
`Figure`, `Spark`, `Meter`, `Empty` -- and every screen is composed from it.
If the shop app's kit changes, this is the file that has to follow.

The neutrals live in `index.css` as CSS variables, so one class serves both
themes (`bg-card` is white in light and neutral-900 in dark). They are the
phone app's neutrals: a white card on a soft grey ground, because light mode
on a phone is read outdoors at arm's length, where the old neutral-100 card on
a neutral-200 ground was almost no contrast at all.

What the redesign changed, and why:

- **The home screen answers one question.** It used to open with a dark banner
  carrying two orbiting glows, then four stat tiles, then four card lists of
  equal weight. One tile read "Need your attention" and was low stock, offline
  machines and unpaid customers added together -- a number nobody can act on.
  Now the screen reads as a decision: one sentence on how the business is
  doing, today's takings against the week with a fortnight drawn out, then one
  ranked **Needs you** list where each row is a sentence about one thing and
  carries its one action, then the branches by what they took, then one feed.
- **A machine that has gone quiet ranks above money.** While a branch is not
  reporting, every other figure on the screen is wrong.
- **One feed, not two.** "Latest sales" and "Recent activity" showed the same
  sale twice in different words.
- **The figures were already there.** `insights.js` worked out money for the
  assistant and the daily summary; the screens showed counts. `sum`, `trend`
  and `series` are exported from it now, so a screen and an answer cannot
  disagree about what a day took.
- **Reports is a report.** It had one number -- today's count of sales -- and a
  bar per branch. It now has periods, takings, profit, average sale, the
  change on the period before, branch by branch, best sellers, the bench and
  what is owed.
- **One blue.** The assistant, the daily summary, the tour and the navigation
  carried their own indigo-to-sky gradient. They all take `ACCENT` from the kit
  now, which is the shop app's blue.
- **Nothing is a card just for being there.** One radius, one hairline, no
  shadow stack, and the icon tiles are 15px-radius squares rather than the
  bubbles that were the loudest thing on every screen.

### Seeing it

    npm run build
    npx vite preview --port 4180
    node tests/screens.mjs      # from wherever you want the PNGs

The harness signs in with a fixture, walks every screen at phone and desktop
width in both themes, checks nothing scrolls sideways and nothing throws, and
leaves a `mon-*.png` per screen. It prints `problems: none` when it is happy.
