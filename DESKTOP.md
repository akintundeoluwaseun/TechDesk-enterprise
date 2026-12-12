# The desktop app, redesigned

December 2026, straight after the phone passes (see MOBILE.md). The web
app and the Windows app are the same pages -- `packages/ui` -- so this is
one pass that lands in both. Every choice made without the owner in the
room is written down here, so they can be argued with one at a time.

## The one structural change

**The app's own controls are not a page's.** Search, the light switch,
notifications and the account menu were rendered by `Topbar`, inside the
page, in the *same wrapping flex row* as that page's own buttons. On
Inventory, which has four of them, the row wrapped and the search box
ended up sitting between the page title and "Restock planner", with the
bell and the avatar in the middle of a row of page actions. Where the
app's controls sat depended on how many buttons the page happened to
have.

They are in `components/DeskHeader.jsx` now: one bar, sticky at the top
of the content column, identical on all eight pages, with a hairline and
a blur so the page scrolls under it. `Topbar` is 40 lines again and is
only ever the title, the line under it, and this page's own buttons.
A phone never renders it -- `MobileAppBar` has been its equivalent since
the first phone pass.

## The rest, one at a time

1. **The shop's face is in the desktop bar too.** The avatar drew the
   signed-in person's initial; it draws `ShopMark` now, the same picture
   as the sidebar, the phone header and Settings.
2. **A sale is two columns and a footer, not six stacked bands.** It was
   the invoice, then the customer SHOUTED in capitals, then the items,
   then the total, then two full-width dropdowns, then seven buttons --
   six bands for one sale, eleven of them down the page. Now: who and
   what on the left, the money big and tabular on the right, and
   everything you can *do* on one row under a rule. The customer's name
   is written the way they wrote it.
3. **A repair's two status fields are two pills, not two half-width
   labelled form fields.** They took as much of the card as the repair
   did, and said twice what the chips on the top line already say.
4. **The dashboard tiles have one anatomy.** The second line said a
   different kind of thing on each: a fact, then "View all", then
   "Today", then "View items". The whole tile is already a link, so all
   four now state a fact -- "3 sales rung up", "on the bench now",
   "finished today", "need reordering" -- and the trend moved from an
   80px box floating over that line to a strip across the foot, in a
   fixed slot so the tile with no trend still lines up.
5. **Reports reads like money, not like a dataset.** The axes printed
   the raw row: `2026-11-14` along the bottom, `140000` up the side. They
   say `Nov 14` and `₦140k` now. The line is the app's blue with an area
   under it rather than near-black on white, the grid lost its vertical
   rules, the tooltip is rounded and formats as currency, and the two
   raw dates that used to sit under the chart's corners are gone --
   the axis says it.
6. **Three figures outrank five counts.** Revenue, Profit and Outstanding
   are 30px tabular under a small caps label; Cost of goods, Discounts,
   Sales, Repairs and Completed are 19px. They were all the same weight.
7. **Narrowing a list is one row.** Inventory had a full-width search bar
   -- the second one on screen, under the app's own -- and then three
   more full-width boxes below it: four bands of chrome before the first
   product. The search and its three filters share one row now, and on
   Sales, Repairs and Customers the list filter is a 420px box rather
   than a page-wide bar, because that is what it does.
8. **Every dropdown is drawn by the app.** A native `<select>` is painted
   by the operating system -- on Windows a grey rectangle with a square
   corner -- and the app has dozens of them, so they were the single
   thing that most made a page look assembled rather than designed. One
   rule in `index.css` hides the OS arrow and draws the app's own, and
   skips any select that already draws one (Inventory's three) so none
   gets two. They stay real `<select>`s, so the OS still opens its own
   list, which on a phone is a proper wheel.
9. **The sidebar leads with the shop.** The mark grew from 24px to 32px,
   the shop's name and its line sit beside it as one block, and
   "Collapse" -- a grey pill as wide as a nav item, for something you do
   once -- is a quiet square on the brand's own row.

## Still open

- The Windows app has never been rendered on a real Windows PC in this
  project; everything above was checked in Chromium at 1280px and 1440px,
  light and dark. The OS-drawn parts that remain are the native scroll
  bars and the window chrome.
- The assistant's floating robot sits over the bottom-right of a long
  table. On a phone it was moved above the nav bar; on a desktop it still
  overlaps the last row of Inventory.
- `Recent Sales` on the dashboard has no dividers and a lot of air next
  to `Recent Repairs`, which has rows. They should be the same list.
