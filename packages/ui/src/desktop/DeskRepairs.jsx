import React, { useEffect, useMemo, useState } from "react";
import { Plus, FileText, MessageCircle, Trash2, Wrench } from "lucide-react";
import {
  Workspace, Toolbar, SearchField, Segmented, SummaryStrip,
  List, ListGroup, ListRow, Detail, DetailSection, DetailRow,
  Tag, Empty, Primary, Quiet, useDeskTokens, useListKeys, useScrollIntoView,
} from "./kit";
import SignatureField from "../components/SignatureField";
import { useSettings } from "../lib/SettingsContext";
import { money } from "../lib/currency";
import { repairTotal, repairOwed, repairPaymentStatus } from "@techdesk/core";

// A bench is not a diary. The old page sorted jobs by the day they came
// in, which is the one thing about a repair nobody needs to know: what a
// shop asks of this screen is "what is on the bench, what is waiting on
// a part, and what can the customer come and collect".
const STAGE = {
  "received": { label: "Booked in", tone: "info" },
  "in progress": { label: "On the bench", tone: "warn" },
  "awaiting parts": { label: "Waiting on parts", tone: "bad" },
  "completed": { label: "Ready to collect", tone: "good" },
  "delivered": { label: "Collected", tone: "plain" },
};
const ORDER = ["in progress", "awaiting parts", "received", "completed", "delivered"];
const LIVE = ["received", "in progress", "awaiting parts"];

const clock = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" }) +
  " · " +
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const daysOn = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));

/**
 * The bench, as a desktop shows it.
 *
 * What was here was the phone's card list widened: every job a block six
 * bands deep, every block carrying its own ticket, WhatsApp, delete,
 * chevron and two dropdowns, and the detail -- IMEI, serial, notes, the
 * customer's signature -- hidden behind a chevron you had to click per
 * job. Comparing two jobs meant opening both and scrolling between them.
 *
 * Here the bench is a list grouped by stage, newest trouble first: what
 * is being worked on, what is stuck waiting for a part, what is booked
 * in, what is ready to collect. One job is open beside it in full, with
 * the signature pad and the notes always visible rather than behind a
 * chevron, and the stage dropdown acting on that job alone.
 */
export default function DeskRepairs({
  repairs = [],
  labels,
  statuses = [],
  payments = [],
  showOwed = false,
  onNew,
  onBlankTicket,
  ticketAction = "Print",
  onTicket,
  onWhatsApp,
  onDelete,
  onSetStatus,
  onSetPayment,
  onSetField,
}) {
  const d = useDeskTokens();
  const { settings } = useSettings();
  const fmt = (n) => money(n || 0, settings);
  const [view, setView] = useState("live");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(null);

  const views = useMemo(() => {
    const n = (f) => repairs.filter(f).length;
    return [
      { value: "live", label: "On the bench", count: n((r) => LIVE.includes(r.status)) },
      { value: "completed", label: "Ready", count: n((r) => r.status === "completed") },
      { value: "delivered", label: "Collected", count: n((r) => r.status === "delivered") },
      { value: "all", label: "All", count: repairs.length },
    ];
  }, [repairs]);

  const inView = useMemo(() => {
    if (view === "all") return repairs;
    if (view === "live") return repairs.filter((r) => LIVE.includes(r.status));
    return repairs.filter((r) => r.status === view);
  }, [repairs, view]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return inView;
    return inView.filter((r) =>
      [r.ticket, r.customerName, r.customerPhone, r.device, r.problem]
        .filter(Boolean)
        .some((x) => String(x).toLowerCase().includes(q)),
    );
  }, [inView, query]);

  // The open job follows the list, the same as Sales: narrowing until it
  // is gone used to leave a record you could no longer see still open,
  // and still editable, on the right.
  useEffect(() => {
    if (!shown.length) { setOpenId(null); return; }
    if (!shown.some((r) => r.id === openId)) setOpenId(shown[0].id);
  }, [shown, openId]);

  const open = shown.find((r) => r.id === openId) || null;
  useListKeys(shown, openId, (r) => setOpenId(r.id));
  useScrollIntoView(openId);

  const groups = useMemo(() => {
    const by = new Map();
    for (const r of shown) {
      const k = ORDER.includes(r.status) ? r.status : "received";
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(r);
    }
    for (const rows of by.values()) {
      rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return ORDER.filter((k) => by.has(k)).map((k) => [k, by.get(k)]);
  }, [shown]);

  // These count the whole bench, not the view. Scoped to the view,
  // "Ready to collect" read 0 while the app was telling the shop a
  // finished job was waiting -- because the view was the bench, and a
  // finished job is never on it.
  const owed = repairs.reduce((n, r) => n + repairOwed(r), 0);
  const waiting = repairs.filter((r) => r.status === "awaiting parts").length;
  const ready = repairs.filter((r) => r.status === "completed").length;
  const oldest = repairs
    .filter((r) => LIVE.includes(r.status))
    .reduce((n, r) => Math.max(n, daysOn(r.createdAt)), 0);

  const one = labels?.ticketSingular || "repair";
  const many = labels?.ticketPlural || "Repairs";

  return (
    <Workspace
      toolbar={
        <Toolbar
          title={labels?.navRepairs || "Repairs"}
          sub={`${shown.length} ${shown.length === 1 ? one.toLowerCase() : many.toLowerCase()} in view`}
          action={
            <div className="flex items-center gap-2">
              <Quiet icon={FileText} onClick={onBlankTicket} data-tour="blank-ticket">
                Blank ticket
              </Quiet>
              <Primary icon={Plus} onClick={onNew} data-tour="new-repair">
                New {one.toLowerCase()}
              </Primary>
            </div>
          }
        >
          <Segmented items={views} value={view} onChange={setView} />
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={`Ticket, customer, phone or ${(labels?.itemLabel || "device").toLowerCase()}`}
            data-tour="page-search"
          />
        </Toolbar>
      }
      summary={
        <SummaryStrip
          items={[
            { label: "In view", value: shown.length },
            { label: "Waiting on parts", value: waiting, tone: waiting > 0 ? "text-rose-500" : undefined },
            { label: "Ready to collect", value: ready, tone: ready > 0 ? "text-emerald-600 dark:text-emerald-400" : undefined },
            showOwed
              ? { label: "Owed on repairs", value: fmt(owed), tone: owed > 0 ? "text-amber-500" : undefined }
              : { label: "Longest on the bench", value: oldest ? `${oldest} days` : "—" },
          ]}
        />
      }
      list={
        <List
          head={`${shown.length} ${shown.length === 1 ? one.toLowerCase() : many.toLowerCase()}`}
          footer={
            <div className={`flex items-center justify-between text-[13px] ${d.muted}`}>
              <span>Arrow keys walk the list</span>
              {showOwed && owed > 0 && <span className="tabular-nums font-semibold">{fmt(owed)} owed</span>}
            </div>
          }
        >
          {groups.length === 0 ? (
            <Empty
              icon={Wrench}
              title={query ? "Nothing matches that" : `No ${many.toLowerCase()} here`}
              hint={
                query
                  ? "Try the ticket number, or part of the customer's name."
                  : "Book one in and it appears on the bench."
              }
            />
          ) : (
            groups.map(([key, rows]) => (
              <React.Fragment key={key}>
                <ListGroup label={STAGE[key]?.label || key} right={`${rows.length}`} />
                {rows.map((r) => {
                  const age = daysOn(r.createdAt);
                  return (
                    <ListRow
                      key={r.id}
                      selected={r.id === openId}
                      onClick={() => setOpenId(r.id)}
                      title={r.device || one}
                      sub={`${r.customerName || "—"} · ${r.ticket}`}
                      meta={
                        repairOwed(r) > 0 && LIVE.includes(r.status) === false ? (
                          <Tag tone="warn">owed</Tag>
                        ) : null
                      }
                      right={repairTotal(r) > 0 ? fmt(repairTotal(r)) : "—"}
                      rightSub={age === 0 ? "today" : `${age}d`}
                      tone={repairOwed(r) > 0 ? "text-amber-500" : undefined}
                    />
                  );
                })}
              </React.Fragment>
            ))
          )}
        </List>
      }
      detail={
        open ? (
          <Detail
            eyebrow={open.ticket}
            title={open.device || one}
            sub={[open.customerName, open.customerPhone, clock(open.createdAt)].filter(Boolean).join(" · ")}
            chips={
              <>
                <Tag tone={STAGE[open.status]?.tone || "plain"}>{STAGE[open.status]?.label || open.status}</Tag>
                <Tag tone={repairPaymentStatus(open) === "Paid" ? "good" : "bad"}>
                  {repairPaymentStatus(open)}
                </Tag>
                {repairOwed(open) > 0 && <Tag tone="warn">{fmt(repairOwed(open))} owed</Tag>}
                <Tag>{daysOn(open.createdAt) === 0 ? "booked in today" : `${daysOn(open.createdAt)} days on the bench`}</Tag>
              </>
            }
            actions={
              <div data-tour="repair-actions" className="flex items-center gap-1.5 flex-wrap">
                <Quiet icon={FileText} title={ticketAction} onClick={() => onTicket(open)} data-tour={`ticket-${open.id}`}>
                  Ticket
                </Quiet>
                <Quiet icon={MessageCircle} onClick={() => onWhatsApp(open)}>WhatsApp</Quiet>
                <Quiet icon={Trash2} danger onClick={() => onDelete(open)}>Delete</Quiet>
              </div>
            }
            footer={
              <div className="flex items-baseline justify-between">
                <span className={`text-[14px] ${d.muted}`}>
                  {repairOwed(open) > 0 ? "Still owed" : "Job total"}
                </span>
                <span className={`text-[24px] font-bold tabular-nums tracking-[-0.02em] ${
                  repairOwed(open) > 0 ? "text-amber-500" : d.title
                }`}>
                  {fmt(repairOwed(open) > 0 ? repairOwed(open) : repairTotal(open))}
                </span>
              </div>
            }
          >
            {/* Where the job stands, first, because that is the thing
                anyone opening a repair came to change. */}
            <DetailSection title="Where it stands">
              <div data-tour="repair-status" className="flex items-center gap-2 mb-3">
                <label className="flex-1">
                  <span className={`block text-[12px] mb-1 ${d.faint}`}>Stage</span>
                  <select
                    value={open.status}
                    aria-label={`${one} status`}
                    onChange={(e) => onSetStatus(open, e.target.value)}
                    className={`w-full h-10 rounded-xl pl-3 text-[14.5px] outline-none ${d.field} ${d.title}`}
                  >
                    {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="flex-1">
                  <span className={`block text-[12px] mb-1 ${d.faint}`}>Payment</span>
                  <select
                    value={repairPaymentStatus(open)}
                    aria-label="Payment"
                    onChange={(e) => onSetPayment(open, e.target.value)}
                    className={`w-full h-10 rounded-xl pl-3 text-[14.5px] outline-none ${d.field} ${d.title}`}
                  >
                    {payments.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
              </div>
              <DetailRow label="Job total">{fmt(repairTotal(open))}</DetailRow>
              <DetailRow label="Paid">{fmt(Number(open.amountPaid) || 0)}</DetailRow>
              <DetailRow
                label="Still owed"
                tone={repairOwed(open) > 0 ? "text-amber-500 font-semibold" : undefined}
              >
                {fmt(repairOwed(open))}
              </DetailRow>
            </DetailSection>

            <DetailSection title={labels?.problemLabel || "What is wrong with it"}>
              <p className={`text-[15px] leading-relaxed ${d.body}`}>
                {open.problem || "Nothing was written down."}
              </p>
            </DetailSection>

            {/* These were behind a chevron, one job at a time. They are
                what you check a device against when it is handed back,
                so they are simply on the screen. */}
            <DetailSection title={`The ${(labels?.itemLabel || "device").toLowerCase()}`}>
              <DetailRow label={labels?.itemLabel || "Device"}>{open.device || "—"}</DetailRow>
              <DetailRow label="IMEI">{open.imei || "Not taken"}</DetailRow>
              <DetailRow label="Serial">{open.serial || "Not taken"}</DetailRow>
            </DetailSection>

            <DetailSection title="Notes">
              <p className={`text-[15px] leading-relaxed ${open.notes ? d.body : d.muted}`}>
                {open.notes || "No notes on this job."}
              </p>
            </DetailSection>

            <DetailSection title="Customer's signature">
              <SignatureField
                value={open.signature}
                onChange={(signature) => onSetField(open, "signature", signature)}
              />
            </DetailSection>
          </Detail>
        ) : (
          <Empty
            icon={Wrench}
            title="Nothing open"
            hint={`Pick a job on the left, or book a new one in.`}
            action={<Primary icon={Plus} onClick={onNew}>New {one.toLowerCase()}</Primary>}
          />
        )
      }
    />
  );
}
