import React, { useMemo, useState } from "react";
import { Search, Plus, Wrench, MessageCircle, Trash2, ArrowRight } from "lucide-react";
import { Screen, ScreenTitle, Surface, Chip, FilterRow, BottomAction, FadeOut, Empty, Sheet, SheetAction, useMobileTokens } from "./kit";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";
import { repairTotal, repairOwed } from "@techdesk/core";

// How a shop thinks about the bench, not how the record stores it. Five
// statuses is the right vocabulary for a ticket and the wrong one for a
// filter bar on a 390px screen.
const BUCKETS = {
  waiting: ["received", "awaiting parts"],
  fixing: ["in progress"],
  ready: ["completed"],
};
const TONE = {
  received: "plain",
  "awaiting parts": "warn",
  "in progress": "info",
  completed: "good",
  delivered: "plain",
};
const WORD = {
  received: "BOOKED IN",
  "awaiting parts": "WAITING ON A PART",
  "in progress": "ON THE BENCH",
  completed: "READY TO COLLECT",
  delivered: "COLLECTED",
};

const daysIn = (iso) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days in`;
};

/**
 * Repairs, as a phone shows them.
 *
 * The one thing a repair shop needs off this screen is which device can be
 * handed back and paid for. The desktop page is a chronological list of
 * identical cards with a <select> on each -- the ready one looks exactly
 * like the one booked in an hour ago. Here, ready jobs come first and carry
 * the action; everything else is a card with its state in a word.
 */
export default function MobileRepairs({
  repairs, labels, statuses = [], onNew, onBlankTicket, onSetStatus, onWhatsApp, onDelete,
}) {
  const m = useMobileTokens();
  const { settings } = useSettings();
  const [bucket, setBucket] = useState("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(null);

  const live = useMemo(() => repairs.filter((r) => r.status !== "delivered"), [repairs]);

  const counts = useMemo(
    () => ({
      all: live.length,
      waiting: live.filter((r) => BUCKETS.waiting.includes(r.status)).length,
      fixing: live.filter((r) => BUCKETS.fixing.includes(r.status)).length,
      ready: live.filter((r) => BUCKETS.ready.includes(r.status)).length,
    }),
    [live]
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = query ? repairs : live;
    return pool
      .filter((r) => bucket === "all" || (BUCKETS[bucket] || []).includes(r.status))
      .filter(
        (r) =>
          !q ||
          [r.ticket, r.device, r.problem, r.customerName, r.customerPhone]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
      )
      .sort((a, b) => {
        // Ready first -- that is the row someone is standing at the counter
        // waiting for -- then oldest, because that is the one going wrong.
        const ar = a.status === "completed" ? 0 : 1;
        const br = b.status === "completed" ? 0 : 1;
        if (ar !== br) return ar - br;
        return new Date(a.createdAt) - new Date(b.createdAt);
      });
  }, [repairs, live, bucket, query]);

  const ticket = labels?.ticketSingular || "Repair";
  const repair = open && repairs.find((r) => r.id === open);

  return (
    <>
      <Screen>
        <ScreenTitle
          title={labels?.navRepairs || "Repairs"}
          sub={`${counts.all} on the bench${counts.ready ? ` · ${counts.ready} ready to collect` : ""}`}
        />

        <div className="px-4 pb-3">
          <div className={`flex items-center gap-2.5 px-4 rounded-[16px] ${m.surface}`} style={{ minHeight: 48 }}>
            <Search className={`w-5 h-5 shrink-0 ${m.muted}`} strokeWidth={1.9} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a device, name or ticket"
              aria-label="Search repairs"
              className={`bg-transparent outline-none text-[15px] flex-1 min-w-0 self-stretch ${m.title}`}
            />
          </div>
        </div>

        <FilterRow
          items={[
            { value: "all", label: "All", count: counts.all },
            { value: "waiting", label: "Waiting", count: counts.waiting },
            { value: "fixing", label: "Fixing", count: counts.fixing },
            { value: "ready", label: "Ready", count: counts.ready },
          ]}
          value={bucket}
          onChange={setBucket}
          className="pb-1"
        />

        <div className="px-4 flex flex-col gap-2.5 pt-2">
          {shown.length === 0 ? (
            <Empty
              icon={Wrench}
              title={query ? "Nothing matches that" : repairs.length === 0 ? "Nothing on the bench" : `Nothing ${bucket === "all" ? "on the bench" : "here"}`}
              hint={
                query
                  ? "Try a phone number or a device."
                  : repairs.length === 0
                    ? "Book in a job and TechDesk makes the ticket, keeps the fault and price, and tells you when it has sat too long."
                    : "Book one in and it lands here."
              }
              action={!query && repairs.length === 0 ? { label: "Book one in", onClick: onNew, tour: "new-repair-mobile" } : undefined}
            />
          ) : (
            shown.map((r) => {
              const isReady = r.status === "completed";
              return (
                <Surface
                  key={r.id}
                  tone={isReady ? "good" : r.status === "awaiting parts" ? "warn" : undefined}
                  onClick={() => setOpen(r.id)}
                  className="p-4"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <Chip tone={TONE[r.status] || "plain"} dot>
                      {WORD[r.status] || String(r.status || "").toUpperCase()}
                    </Chip>
                    <span className={`text-[12px] shrink-0 ${m.muted}`}>{daysIn(r.createdAt)}</span>
                  </div>
                  <p className={`text-[17px] font-bold tracking-[-0.02em] mt-2.5 truncate ${m.title}`}>
                    {r.device} {r.problem ? <span className="font-semibold">· {r.problem}</span> : null}
                  </p>
                  <p className={`text-[13px] mt-0.5 truncate ${m.muted}`}>
                    {[r.customerName, r.customerPhone].filter(Boolean).join(" · ")}
                  </p>
                  {isReady && (
                    <div className="flex items-center justify-between mt-3.5">
                      <span className={`text-[17px] font-bold tabular-nums ${m.title}`}>
                        {money(repairTotal(r), settings)}
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); onSetStatus?.(r, "delivered"); }}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onSetStatus?.(r, "delivered"); } }}
                        style={{ minHeight: 44 }}
                        className={`inline-flex items-center gap-2 px-4 rounded-full text-[14px] font-bold ${
                          m.dark ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"
                        }`}
                      >
                        Hand over <ArrowRight className="w-[17px] h-[17px]" strokeWidth={2.6} />
                      </span>
                    </div>
                  )}
                </Surface>
              );
            })
          )}
        </div>
      </Screen>

      <FadeOut />
      {/* One call to action, not two: the first-run empty state
          already carries the button. */}
      {repairs.length > 0 && (
        <BottomAction icon={Plus} onClick={onNew} data-tour="new-repair-mobile">
          Book {ticket.toLowerCase() === "ticket" ? "a repair" : `a ${ticket.toLowerCase()}`}
        </BottomAction>
      )}

      {repair && (
        <Sheet
          title={repair.device || ticket}
          sub={[repair.ticket && `#${repair.ticket}`, repair.customerName, repair.customerPhone]
            .filter(Boolean)
            .join(" · ")}
          onClose={() => setOpen(null)}
        >
          <Surface className="p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className={`text-[14px] ${m.body}`}>{repair.problem || "Job"}</span>
              <span className={`text-[15px] font-bold tabular-nums ${m.title}`}>
                {money(repairTotal(repair), settings)}
              </span>
            </div>
            {repairOwed(repair) > 0 && (
              <div className={`flex items-baseline justify-between gap-3 mt-2 pt-2 border-t ${m.hairline}`}>
                <span className={`text-[14px] font-semibold ${m.dark ? "text-amber-300" : "text-amber-700"}`}>
                  Still owed
                </span>
                <span className={`text-[14px] font-bold tabular-nums ${m.dark ? "text-amber-300" : "text-amber-700"}`}>
                  {money(repairOwed(repair), settings)}
                </span>
              </div>
            )}
          </Surface>

          {/* Where the job is, as five taps rather than a dropdown. This is
              the control this page exists for. */}
          {statuses.length > 0 && (
            <div className="mt-4">
              <p className={`text-[13px] font-semibold mb-2 ${m.muted}`}>Where it is</p>
              <div className="flex flex-col gap-2">
                {statuses.map((s) => {
                  const active = repair.status === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onSetStatus?.(repair, s)}
                      style={{ minHeight: 48 }}
                      className={`w-full flex items-center justify-between px-4 rounded-[14px] text-[15px] font-semibold capitalize ${
                        active
                          ? m.dark ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"
                          : `${m.body} ${m.sunk}`
                      }`}
                    >
                      {WORD[s] ? WORD[s].toLowerCase() : s}
                      {active && <span className="text-[12px] font-bold opacity-70">NOW</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2">
            <SheetAction icon={MessageCircle} onClick={() => onWhatsApp?.(repair)}>
              Message the customer
            </SheetAction>
            <SheetAction icon={Trash2} danger onClick={() => { setOpen(null); onDelete?.(repair); }}>
              Delete this {ticket.toLowerCase()}
            </SheetAction>
          </div>
        </Sheet>
      )}
    </>
  );
}
