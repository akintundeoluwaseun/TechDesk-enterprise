# Plans

How a shop pays for TechDesk by the month or the year, and what you do when
they ring.

## The short version

Everyone downloads the same app. The **desktop** app gives a shop seven full
days and then locks, with Activate always reachable. The **web app and the
phone** stay useful forever: add a sale, add a repair, two receipts a month.
Everything else shows an upgrade panel, every tab stays visible with a
padlock, and Settings is never locked.

A plan is bought with a code. Each device shows a six-digit **PIN**, and every
PIN can be sold **four** kinds of plan code — and a fresh one of each as soon
as the last is used:

| what they pay for | price |
| --- | --- |
| Business, a month | ₦5,000 |
| Business, a year | ₦40,000 |
| Enterprise, a month | ₦7,000 |
| Enterprise, a year | ₦70,000 |

A shop reads you their PIN on WhatsApp (0807 691 1614), pays, and you read
back the code for the tier **and the period** they bought. They type it in and
the locks come off while they are standing there. Thirty days for a month,
three hundred and sixty-five for a year.

**A code works once.** The moment it is used it is retired and that PIN moves
to a different one, which is waiting in the console for the next time they
pay. This is what stops a shop renewing itself for ever with the code it kept,
and it is what gives you something to sell them when the month runs out.

The **first** code a PIN is ever sold on a column is in the app's own table,
so it works in a shop with no data on a phone with no credit, which is most of
them. Every code after it is minted when you sell it, so it cannot be in a
table built months earlier: a renewal is checked with the server, once, and
the app says so plainly if it cannot reach us.

## Selling a plan

1. They hit something locked, or press Activate. The screen shows their PIN,
   the four prices and the WhatsApp button.
2. They send you the PIN.
3. Look the PIN up in the console (Shops → Look up a PIN → Plan codes) and
   take the code for the tier and period they paid for. That list is always
   the live one: a used code is replaced there the moment it is used.
   `secrets/plan-codes.csv` still holds the very first code for each column,
   which is the one that works without internet — use the console for
   everything after that.
4. Send it. `TD26-XXXX-XXXX-XXXX-XXXX`. Dashes, spaces and case do not matter,
   and the letters I, L and O are read back as 1, 1 and 0, so a misread down a
   phone line is usually forgiven.

## Rules the app follows

- **One code is one term, and the next term needs a different code.** A code
  already used starts nothing — not even after its month has run out — and
  the PIN moves to a fresh code the moment the old one is spent. Otherwise one
  code is a subscription nobody is paying for. The screen says "already been
  used up" and tells them to ask for a new one; the console already has it.
- **A code only works on its own PIN.** It is worthless on any other device.
- **A monthly code cannot buy a year.** The period is part of what gets
  hashed, so the two are not interchangeable even by accident.
- **Time only ever goes down.** Winding the clock back buys nothing: every
  look keeps the smallest number of days it has ever seen. The cost of that is
  real and deliberate — a machine whose clock is set far *forward* burns the
  term, and fixing the date does not give it back. That is a phone call: read
  them a fresh code and the new term starts from that moment.
- **Nothing is deleted, ever.** A lapsed shop keeps every sale, repair, item
  and customer, and Settings stays open so they can take a backup. Say this
  when they ring; it is the difference between a sale and a grudge.

## Shops who bought it outright

Anyone who bought a code before plans existed keeps **everything for 30 days**
from the day their own copy first runs a build that knows about plans — not
from a date in the source, so a shop that updates six months late still gets
their full month. A banner counts it down from the first morning, so nobody
discovers it by being locked out.

They are not downgraded in the records. The app still knows what they bought,
so you can always see it when they ring.

## Before any of this works: mint the table

**`npm run plans:generate` has not been run.** `planHashes.json` ships with
zero rows, and the app reads that as "plans are not live": nothing locks,
nothing counts down, no banner, no upgrade panel. That is deliberate — a build
that shipped an empty table and still counted days down would lock every shop
in the field out of software they had paid for, with no code on earth to let
them back in.

So, once, on a machine you trust:

```
npm run plans:generate
```

It writes three things:

| file | where it goes |
| --- | --- |
| `packages/ui/src/data/planHashes.json` | ships in the app, hashes only, loaded on demand (about 2 MB) |
| `packages/ui/src/data/planMeta.json` | ships in the app, tiny, read at startup |
| `secrets/plan-codes.csv` | stays with you |

Then commit the two files under `packages/`, and **back the CSV up somewhere
that is not the laptop that made it, today.**

`secrets/plan-codes.csv` is the business. It is the only copy of all eighty
thousand codes, it is not in git and never will be, and it cannot be recovered
from the app — the app ships hashes, which is exactly why nobody can read a
code out of the installer. The generator refuses to run a second time for that
reason; `--force` is the "I have moved the old one somewhere safe" switch, and
using it stops every code already sold from working the moment a shop updates.

The PINs are **not** new. They are read straight out of `activationHashes.json`
in the same order, so row 1,234 of the plan table is the same shop as row
1,234 of the activation table, and a device needs only the one row number it
already has.

## The Play Store build

No naira price and no WhatsApp number renders anywhere in it. Google does not
allow an Android app to point a customer at a price it can pay for anywhere
except through Google Play. The code box stays, so a shop that bought a code
any other way can still type it in.

## What this does and does not defend

The same as `ACTIVATION.md`, and for the same reasons: the table is inside the
app and the term is a record on the customer's own machine, so somebody
determined can change it. What stops the easy version is that a term must be
backed by a real code that hashes against this PIN's row for that tier and
that period — typing one into localStorage by hand does nothing.

Rotation closes the one that used to be easy. A shop that cleared the app's
data could type the code it was sold a second time, because the list of spent
codes lived only on that machine. Every code after the first is now minted and
spent in the database, so clearing the app's data changes nothing: the server
has seen it. The first code on a column is still only remembered on the
device, which is the price of it working with no internet at all.

What is actually enforced is the server side: head office sync and branch
connect check `businesses.plan`. HQ, multi-branch and LAN are the features
that cannot be taken for free, which is worth remembering when deciding what
belongs in which tier.
