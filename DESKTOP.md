# The desktop app, redesigned

December 2026, after the phone passes (see MOBILE.md). The web app and
the Windows app are the same pages -- `packages/ui` -- so this is one
redesign that lands in both. Every choice made without the owner in the
room is written down here, so they can be argued with one at a time.

## What was actually wrong

The app had one layout and two widths. What a 1440px monitor got was the
phone's screen stretched: one column of cards down the middle, every
record carrying every control it has, and three hundred pixels of empty
grey either side. Nothing used the second dimension.

The cost was not that it looked thin. It was that the screen could not
answer the questions a shop opens it with. "What has this customer
bought from me" needed two other pages and a mental join. "Which of
these two repairs has been on the bench longer" needed scrolling between
two cards. Forty sales meant forty copies of the same seven buttons and
two dropdowns, and the one sale you were actually looking at got no more
room than the thirty-nine you were not.

So this is not an edit of those pages. There is a desktop shell now, the
way there is a phone one.

## The shell

`packages/ui/src/desktop/` is to a monitor what `src/mobile/` is to a
phone: a design kit and a screen per page, chosen in JavaScript by
`useIsPhone()` so only one tree is ever built.

**`desktop/kit.jsx`** is the desktop's own vocabulary.

- **`Workspace`** -- two panes, the list on the left keeping its place
  and the open record on the right in full. It is exactly the window
  high (`100vh - 64px`); each pane scrolls on its own and the page never
  does. On a desktop the window is the frame, and scrolling the whole
  thing to reach a filter is a web page's habit, not an application's.
- **`Toolbar`**, **`Segmented`**, **`SearchField`** -- one row above the
  work: what this is, how to narrow it, the one thing to do next.
- **`SummaryStrip`** -- the figures that describe what is in the list, as
  one hairline-divided strip of label-over-number. Not tiles: a row of
  tiles is the dashboard's job, and four of them above every list made
  every page look like a dashboard.
- **`List` / `ListGroup` / `ListRow`** -- dense rows, `role="listbox"` and
  `role="option"`, three slots on one line (what it is, what state it is
  in, what it came to) so forty can be scanned down one column. Selected
  is a tint and a 2px rail, never a shadow: a row that lifts out of a
  list breaks the column it is being read in.
- **`Detail` / `DetailSection` / `DetailRow`** -- the open record, with
  its heading, its state and its actions pinned at the top and the body
  scrolling under them.
- **`useListKeys`** -- up and down walk the list, and never while
  something is being typed in. This is the thing a list on a desktop is
  expected to do and the old page could not, because there was no list,
  only cards.

## The six screens

1. **`DeskSales`** -- the day as a list grouped by the day it happened
   on, with the open sale beside it carrying the receipt buttons, the
   two dropdowns and the delete *once*, acting on the record you are
   looking at. The range control (Today / 7 days / All) carries its own
   counts, so narrowing never hides a number you then go looking for.
2. **`DeskRepairs`** -- a bench is not a diary. The old page sorted jobs
   by the day they came in, which is the one thing about a repair nobody
   needs. It is grouped by stage now -- on the bench, waiting on parts,
   booked in, ready to collect, collected -- newest trouble first. IMEI,
   serial, notes and the customer's signature were behind a per-card
   chevron; they are simply on the screen, because they are what you
   check a device against when it is handed back.
3. **`DeskStock`** -- the shelf as a list grouped by category, the open
   product in full: what it sells for, what it cost, what it makes, where
   the low-stock line sits and how many to order. A low-stock item is the
   only reason most shops open this page, so what to do about it is a
   sentence -- "Only 2 left, and you restock at 5. Order about 8 more" --
   not a number in a column.
4. **`DeskCustomers`** -- the book of names, and one customer in full:
   how to reach them, what they have spent, what they still owe, and
   **every sale and repair with their name on it, in one column**. That
   join is new; the old page could not do it at all.
5. **`DeskToday`** -- the dashboard, rebuilt around the only question a
   dashboard is for. The day's four figures stay. Under them the screen
   splits: **Waiting on you**, written as jobs with a number and a way in
   (finished repairs to collect, jobs stuck on parts, unpaid sales, stock
   to reorder), and **As it happened**, one feed of sales and repairs in
   the order they happened.
6. **`DeskReports`** -- the figures as one strip, the chart given the
   width it actually wants, and the four tables beside and under it where
   they can be read against each other. The tables are real `<table>`s;
   they were nested grids where the header and the rows each declared
   their own column count and only agreed by accident.

## The rest, one at a time

1. **The app's own controls are not a page's.** Search, the light switch,
   notifications and the account menu were rendered by `Topbar`, inside
   the page, in the same wrapping flex row as that page's buttons -- so
   where the app's controls sat depended on how many buttons the page
   happened to have. They are `components/DeskHeader.jsx` now: one bar,
   identical on every page. `Topbar` draws no chrome and no page uses it.
2. **The shop's face is in the desktop bar too.** The avatar drew the
   signed-in person's initial; it draws `ShopMark`, the same picture as
   the sidebar, the phone header and Settings.
3. **A record's actions belong to the record.** Two sales on screen, one
   Delete button. Everything that used to be repeated per card is on the
   open record.
4. **The two "Recent" lists are one feed.** They looked like one list
   split in two and were not: different lists at different moments, and
   reading the morning off them meant interleaving two columns by eye.
   The Quick Actions panel went with them -- it repeated four links the
   sidebar already has.
5. **The hero is a band.** The greeting was eight centimetres of dark
   gradient with a planet orbiting in it. What it has to say is a date, a
   name and one sentence, and that fits on a line.
6. **Reports reads like money, not like a dataset.** The axes printed the
   raw row (`2026-11-14`, `140000`); they say `Nov 14` and `₦140k`. The
   line is the app's blue with an area under it, the grid lost its
   vertical rules, and the tooltip formats as currency.
7. **Every dropdown is drawn by the app.** A native `<select>` is painted
   by the operating system -- on Windows a grey rectangle with a square
   corner -- and the app has dozens. One rule in `index.css` hides the OS
   arrow and draws the app's own, skipping any select that already draws
   one so none gets two. They stay real `<select>`s, so the OS still
   opens its own list, which on a phone is a proper wheel.
8. **The sidebar leads with the shop.** The mark grew from 24px to 32px,
   the name and its line sit beside it as one block, and "Collapse" -- a
   grey pill as wide as a nav item, for something you do once -- is a
   quiet square on the brand's own row.
9. **The figures in a strip describe the shop, not only the view.** On
   the bench, "Ready to collect" scoped to the view read 0 while the app
   was telling the shop a finished job was waiting -- because the view
   was the bench, and a finished job is never on it.
10. **No Email button.** `DeskCustomers` has WhatsApp and Call. The app
    does not send mail on the shop's behalf, and `noEmailSending.test.js`
    fails the build if it starts.

## What this removed

`components/PeriodGroup.jsx` and its Today / This Week / This Month /
Older collapsing, which was a phone's answer to a long list on a screen
that has room for the list. `pages/periodGrouping.test.jsx` went with it;
`desktop/deskGrouping.test.jsx` tests what replaced it. `Topbar` lost its
chrome, and then its last caller. Stock's four helpers moved to
`lib/stock.js` so the CSV export and the screen cannot disagree about
what "low stock" means.

## Checked

- 79 → 80 test files, 614 passing, across `core`, `ui`, `platform`,
  `editions` and `monitor`; all three apps build.
- Chromium at 1280px and 1440px, light and dark, every page: no sideways
  scroll, no console errors.
- The phone pass re-run after every change: Pixel 7 at 412px, all six
  screens and all five tool sheets, no overflow and no errors.

## Still open

- The Windows app has never been rendered on a real Windows PC in this
  project. Everything above was checked in Chromium. The OS-drawn parts
  that remain are the native scroll bars and the window chrome.
- The assistant's floating robot sits in the window's bottom-right
  corner. The detail footer and the dashboard feed now keep a lane clear
  for it, but it is still an object the layout has to work around rather
  than a part of the layout.
- Repairs has no way to add a part or change the price from the open job;
  that still means the modal. The detail pane is the natural place for
  it, and is the next thing to build there.
