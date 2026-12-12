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

## The second pass

18. **A sale is the whole phone, with a number pad.** `MobileNewSale` is a
    two-pane screen -- what they are buying, then the money -- not the
    desk's dialogue reflowed into a column eight screens long. The amount
    paid is keyed on a pad, because a shop keys 74000 standing up with one
    thumb and the phone keyboard is one comma away from 740000. Paid in
    full / Part paid / Owing is a segmented control, and the button says
    what it will do with the money: "Take N20,700", "Take N4,000 now", or
    "Save it, nothing paid yet". Choosing Part paid scrolls the pad into
    view, and Part paid with nothing keyed says "Key in what they are
    paying" rather than quietly recording that they paid nothing.
19. **Both screens write the sale through one `saveSale()`.** A sale is the
    one record that moves stock, sets what a customer owes and carries the
    cost price every later profit figure is worked out from. Two copies of
    that would drift, and the drift would surface months later as a report
    that does not add up. `lib/saveSale.js` is now the only place either
    screen writes one, and a test pins it.
20. **Serials are one link for the sale, not one under every line.** Most
    of what a shop sells -- a charger, a pouch, a screen guard -- has no
    serial, and a prompt under every row turned a two-item sale into six
    rows of grey text. Tap it once and every unit gets its own box, still
    labelled "unit 2 of 3".
21. **A discount, a signature and how they paid are folded away** behind
    one row. The common sale is four taps; the complete one is still
    possible.
22. **Customers is a list, not a table.** Whoever owes is at the top, with
    the figure; everyone else is in order of when they last came. Calling,
    WhatsApp, editing and deleting are in the sheet, one per row -- the
    desktop row had the pencil and the bin 16px apart under one thumb.
    What a customer has spent and what they owe is still the owner's only.
23. **Reports is written out, not a collapsed grid.** Every table on that
    page is `grid-cols-1` below md, which turns each row into four
    unlabelled stacked numbers. The phone gets one hero for what came in,
    a day-by-day bar, and each breakdown as a label on the left with its
    number on the right -- the one table shape that survives at 390px.
    Dates read "13 Nov", not "2026-11-13".
24. **The page tours no longer fire on a phone.** Every step points at the
    desktop page -- the toolbar's New sale button, the filter bar, the row
    of receipt buttons -- and a phone renders none of it, so each tour was
    dropping all of its steps and silently re-trying on every visit. The
    screens teach themselves instead: a first-run empty state on Sales,
    Repairs, Stock and Customers that says what the screen is for and
    carries the one button that matters. Help in the menu still replays
    the welcome tour.
25. **One call to action on an empty screen, not two.** The bottom bar is
    hidden while a list has nothing in it, because the empty state already
    carries the button.
26. **No "who still owes you" reminders over the top of a sale.** Three of
    them landed exactly on the keypad and the Take button. A full-screen
    flow marks itself busy (`lib/busy.js`), the five-hourly check holds
    off, and nothing is dropped: a reminder that was due goes out as soon
    as the flow closes.
27. **The assistant's bubble is thumb-sized.** Its X was 16px and its two
    buttons 30px, in the corner of a bubble, on a phone held at arm's
    length in a shop.

## The third pass: the shell and the money

The first two passes gave every page a phone screen and left the app
around them alone -- the menu was still the desktop sidebar slid in from
the left, notifications were still a web tray dropped from the top of the
screen, and paying was still one dialogue box with a flat list of three
grey rows in it. The shop's words for it: "it's like you only design the
pages", and "if I click on subscribe, it will not just show a long list."

28. **The menu is a sheet from the thumb, not a sidebar from the edge.**
    `mobile/MobileMenu.jsx`. Who you are and what you are paying for at
    the top, then only the places the floating bar cannot reach, then the
    tools. The four tabs the bar already carries are marked `onBar` and
    left out of it, instead of being listed a second time one tap above
    the tabs that already do it.
29. **No second sheet called More.** Restock, money owed, the morning
    brief, what's new and the help tour are rows in the same list. Two
    sheets deep for "show me who owes me" is one more than a phone asks
    for.
30. **Notifications are a sheet too** (`mobile/MobileNotices.jsx`), with
    each notice a card: what happened in plain words first, the kind and
    the time under it, a dot only on what came in since you last looked.
    Clearing is a thumb-sized button at the foot, never a small word next
    to the close button -- glancing at the bell should not be able to wipe
    the list.
31. **A notice with no time of its own says nothing, not "20799d ago".**
    Low stock is a state, not an event, so it borrows the product's
    timestamp and falls back to the epoch to sort last. That stand-in was
    being read out to the shop as an age. `timeAgo` now returns nothing
    for it, on the desktop as well.
32. **Subscribing is a flow, one question per screen**
    (`mobile/MobilePlans.jsx`): month or year, then the plans side by side
    with their prices and the first things each opens, then that plan on
    its own page, then how to pay for it, and only then the receipt
    details. The money itself did not move: every handler is the one the
    desktop screen already used, and `ActivationModal` still owns all of
    it.
33. **The price is in naira, and a year is offered.** The in-app checkout
    is monthly and quotes in dollars; a year has always been bought by
    transfer, with the PIN sent over and the code sent back. The picker
    says which is which instead of quietly offering a year and charging
    for a month. None of this shows in the Play build, where Google's
    prices and Google's checkout are the only ones allowed.
34. **A paid shop is told the truth about its own licence.** "Ended" now
    means a licence the server knows about that has run down -- not a
    shop whose licence was simply never looked up, which is every shop
    that has been offline. And a phone is not told its features are open
    "on this computer".

35. **Settings is a list you tap into, not five tabs in a strip.**
    `mobile/MobileSettings.jsx`. Shop, Users, Device, Plan, Account asked
    you to guess which of five drawers a thing was in, from one word,
    before you could look in any of them. Now each row says in a line what
    is behind it -- Your shop, Staff, This device, Your plan, Account --
    and opens on its own screen with a back arrow. The sections themselves
    are the same components the desktop renders: rewriting 1,800 lines of
    forms twice is how two shells drift apart.
36. **A desktop section, raised to a thumb.** Those forms come out at 42px
    inputs, 36px pill buttons and 20px contact links on a phone. One CSS
    rule scoped to the phone Settings screen (`.td-touch`, in index.css)
    puts a 44px floor under every control inside one, and gives their
    cards the phone's own white-on-grey surface and padding instead of a
    pale card on a pale page. No desktop card anywhere changes.
37. **The assistant's bubble sits above the bar, not in the middle of a
    form.** It was 168px up, which on the Settings page put it across the
    Email field. The floating bar's top edge is about 116px with the safe
    area, so it belongs just above that.

## The fourth pass: one face, the log, and the tools

38. **The shop's own face, everywhere the shop appears.**
    `components/ShopMark.jsx`. The logo a shop uploads in Settings reached
    its receipts and nothing else: the phone's header and menu showed the
    initial of whoever was signed in, and the desktop sidebar showed
    TechDesk's own mark. All three now draw the shop -- its logo if it has
    one, the first letter of its name if not -- from one component, so the
    picture in Settings and the picture in the header are the same
    picture. The sidebar keeps the TechDesk mark as its fallback: an empty
    shop name in the corner of a desktop window is not a brand.
39. **Activity is a log, not a report.** `mobile/MobileActivity.jsx`. The
    desktop page opens with seven counter tiles -- how many sales, how
    many repairs, how many settings changes -- above the thing you came
    for. A phone gets the log itself: a search box, chips for only the
    kinds this shop has actually done, and the entries grouped under
    Today, Yesterday and then the date. Nobody scrolling a log at the
    counter needs to be told how many rows it has.
40. **The tools stop being dialogs.** The morning brief, what's new, the
    restock planner, the money chaser, the guide and the assistant are
    panels rather than pages, and they were the last desktop-shaped thing
    left: a card in the middle of the screen, a 20px X in its corner.
    Every one of them now rises from the bottom of a phone with the same
    grabber the menu and the notices have, and stays a centred dialog on
    a desktop. One way in, one way out, across the whole app.
41. **A 44px floor inside a tool, in one rule.** `.td-tool` in index.css.
    Their controls were a mouse's: 26px plus and minus either side of a
    quantity, a 16px heading that was secretly the button that opened a
    section, a 20px close. The rule raises buttons, links and form
    controls inside a tool to 44px in *both* directions -- the icon-only
    ones need the width as much as the height, which is the one thing the
    Settings rule does not do -- and only below 768px.
42. **The guide names each place before explaining it.**
    `mobile/MobileGuide.jsx`. "How to use TechDesk" was eight paragraphs
    run together down one column behind grey tiles, with a keyboard
    shortcut list under them on a device with no keyboard. Now each place
    is its own card, named in bold, in the colour that place uses
    elsewhere in the app, so the guide teaches the colour too.
43. **A short list ends where it ends.** The chaser and the restock
    planner were pinned to 94% of the screen height whatever they held, so
    a shop with nobody to chase got its answer and then a field of empty
    grey. They now take only the room they need, and "Nobody to chase
    right now" is a card with a tick on it rather than a line of text
    floating in that field.
44. **Four actions on a debtor, not four pills.** Message, Call, They paid
    and Promised wrapped onto two ragged lines of 30px pills on a phone.
    They are a grid of real buttons now, Message across the top because
    that is what the tool is for. The desktop keeps the pills: a row of
    wide buttons in a 480px dialog looks like a form.

Login, the account gate and onboarding were audited in this pass and left
alone. They were built phone-first -- a 64px PIN keypad, full-width
buttons, an animated story that is already the phone's -- and there was
nothing in them to raise.

## Still open

- The first-run order is better but not settled: the guided tour, the
  what's-new modal and the "put your name on your receipts" prompt can
  still follow one another on a shop's first evening. They queue rather
  than stack, and a brand-new install is no longer shown what's new, but
  which of them a new shop should meet first is the owner's call.
- The phone's ring-up does not have a barcode scanner path. The desktop
  one adds an item on an exact SKU match and Enter; a phone would want
  the camera, which is a separate piece of work.

## The design canvas

The six phone boards this was built from:
<https://claude.ai/artifact/WGJ7hogsDAApkKx5DyCpjd>
