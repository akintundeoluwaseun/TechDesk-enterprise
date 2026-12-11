# The phone app, redesigned

December 2026. The brief was not "make the icons bigger": it was that
opening TechDesk on a phone felt like running the laptop app on a phone --
because it was. One set of pages, authored for a wide screen, reflowed
narrower until it fitted. This is what changed, and every choice made
without the owner in the room, so they can be argued with one at a time.

## What a phone now gets

A phone and a desktop are different shells, not one shell with different
classes:

| Screen | Phone | Desktop |
| --- | --- | --- |
| Dashboard | `mobile/MobileToday.jsx` | unchanged |
| Sales | `mobile/MobileSales.jsx` | unchanged |
| Repairs | `mobile/MobileRepairs.jsx` | unchanged |
| Inventory | `mobile/MobileStock.jsx` | unchanged |
| Everything else | the desktop page, at phone width | unchanged |

The shared vocabulary is `packages/ui/src/mobile/kit.jsx`: `Screen`,
`ScreenTitle`, `Surface`, `Chip`, `FilterRow`, `Row`, `BottomAction`,
`FadeOut`, `Empty`, `Sheet`, `SheetAction`. Nothing else should invent its
own card.

## The decisions

1. **Two trees, chosen in JavaScript** (`lib/useIsPhone.js`), not one tree
   hidden with `md:`. Hiding with CSS leaves both in the DOM: two of every
   input id, two of every heading, and a screen reader reading the page
   twice. Below 768px is the phone. Where `matchMedia` does not exist
   (jsdom, an old WebView) it answers "desktop", which is the safe way
   round.
2. **The bottom bar floats.** Inset 16px, rounded all the way round, the
   page scrolling under it. A full-width bar welded to the bottom edge with
   a hairline above it is what a web page does; this one change does more
   for "it's an app" than any amount of polish on the icons inside it.
3. **Four tabs, renamed for a shop**: Today, Sales, Repairs, Stock.
   "Dashboard" and "Inventory" are software words.
4. **The header lost two of its four controls.** Menu, theme, bell and
   avatar over a shop name and a caps tagline, in 56px, is a toolbar, not a
   header. The tagline is gone, the theme toggle lives in More (where it
   already was), and the menu moved onto the avatar -- which is where a
   phone keeps "me and my settings". The page under it supplies its own
   large title.
5. **Today replaces the dashboard on phones.** One question -- how is today
   going -- answered at 40px, with seven bars behind it for whether that is
   good or bad, two actions, and one "Needs you" list. The desktop's four
   tiles, three sparklines, six quick actions and two recent lists are
   right on a monitor and are eight stacked cards on a phone.
6. **Today compares with the same weekday last week**, not with yesterday.
   A Sunday is not a bad Monday.
7. **Lists show what a shop scans for; sheets hold what you can do.** A
   sale row is who, when, how much, and whether the money came in. The two
   dropdowns and seven buttons move into a bottom sheet, one action per
   row, delete last and in red. The same for a repair and a stock item.
8. **Status is a word in a coloured chip, never a bare colour.** READY TO
   COLLECT, WAITING ON A PART, ON THE BENCH.
9. **Repairs leads with what can be handed back.** Ready jobs sort first
   and carry a Hand over button; everything else sorts oldest-first,
   because the oldest job is the one going wrong.
10. **Stock leads with what is running out**, as one banner at the top
    rather than a red dot on seven rows you have to find, and the count is
    the right-hand column. The desktop table was 457px wide in a 412px
    viewport -- it was scrolling sideways.
11. **Every control is at least 44px**, on every page a phone can reach --
    not only the four redesigned ones. The settings tab strip, the report
    period filters, every Topbar action pill and the signature field were
    the last 34-42px offenders. Measured on a Pixel 7: Today, Sales,
    Repairs, Stock, Settings, Customers, Reports and Activity all come
    back with none.
12. **Empty states say what to do.** A new shop used to meet four tiles of
    0 and two empty lists; Today now says what will appear and why, and the
    bar chart does not draw seven empty stubs under a zero.
13. **Light mode on a phone is a white card on a soft grey ground**, not
    the desktop's neutral-100 on neutral-200, which is nearly no contrast
    at arm's length in a shop.
14. **The colour family did not change.** Same neutrals, same blue
    (`#2E6BFF -> #1D4FD8`), amber for owed money and anything on a plan,
    green for settled. Only the structure changed.
15. **The assistant button moved above the floating bar** instead of
    sitting on top of it.
16. **The forms are sheets on a phone.** New Sale, New Repair, Add Product
    and Add Customer come up from the bottom edge, full width, top corners
    rounded, clearing the gesture bar. They were centred cards with a 24px
    gutter all round, which at 390px spends a seventh of the screen on
    margin. The forms themselves are untouched.
17. **The tutorial no longer opens itself on a phone.** It opened on every
    single launch until someone found the "don't show this on startup"
    tick inside it -- eight paragraphs in front of a shop that opened the
    app to ring up a sale. It is still in the menu, and the guided tour
    still offers itself.

## Still open

- The first-run pile-up is only half dealt with. The tutorial no longer
  auto-opens on a phone (16, 17 above), but the guided tour, the
  what's-new modal, the "put your name on your receipts" prompt and the
  assistant can still queue up one after another on a shop's first
  evening. What a new shop should see first, in order, is a decision for
  the owner.
- Customers, Reports, Activity and Settings are still the desktop pages at
  phone width. They are not daily screens, which is why they were left.
- The phone's New Sale is still the desktop modal. The design canvas
  proposes a number-pad sheet; that is a separate piece of work.

## The design canvas

The six phone boards this was built from:
<https://claude.ai/artifact/WGJ7hogsDAApkKx5DyCpjd>
