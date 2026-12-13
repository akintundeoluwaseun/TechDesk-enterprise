import React from "react";
import { Monitor, ChevronRight, Building2, Unplug } from "lucide-react";
import { Chip, Empty, Row, ScreenTitle, Surface } from "../kit";
import { sum } from "../insights";
import { ago } from "../format";
import { money } from "../currency";

export default function DevicesScreen({ data, insights, onOpenBranch }) {
  const branches = data?.branches || [];
  const live = insights?.ok;

  return (
    <div>
      <ScreenTitle title="Branches" sub="Every shop reporting to you, and the machines they report from." />

      {branches.length === 0 ? (
        <div className="px-4 lg:px-0">
          <Surface>
            <Empty
              icon={Building2}
              title="No branches yet"
              hint="Each branch connects from its own computer: Settings → Connect to HQ, then your phone number."
            />
          </Surface>
        </div>
      ) : (
        <div className="px-4 lg:px-0 m-stagger grid gap-4 lg:grid-cols-2 lg:items-start">
          {branches.map((b) => {
            const devices = b.devices || [];
            const online = devices.filter((d) => d.online).length;
            return (
              <Surface key={b.id}>
                <button
                  type="button"
                  onClick={() => onOpenBranch(b.id)}
                  className="w-full flex items-center gap-3.5 px-4 py-4 text-left hover:bg-ink/[0.03] transition-colors"
                >
                  <span className="shrink-0 grid place-items-center w-11 h-11 rounded-[15px] bg-blue-100 text-blue-600 dark:bg-blue-500/18 dark:text-blue-400">
                    <Building2 size={21} strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-bold tracking-[-0.02em] truncate">{b.name}</span>
                    <span className="block text-[13px] text-ink-faint mt-0.5">
                      {b.salesToday ?? 0} sale{(b.salesToday ?? 0) === 1 ? "" : "s"} today
                      {live ? ` · ${money(sum(insights, "today", b.id).revenue)}` : ""}
                    </span>
                  </span>
                  <ChevronRight className="text-ink-faint shrink-0" size={18} />
                </button>

                {/* A branch with nothing connected used to say nothing at all:
                    the card showed the name and the sales and stopped, which
                    reads as "fine". */}
                {devices.length === 0 ? (
                  <Row
                    icon={Unplug}
                    tone="warn"
                    title="Nothing connected here"
                    sub="Open TechDesk on the shop's computer or phone and connect it to HQ."
                    wrap
                    last
                    className="bg-ink/[0.02]"
                  />
                ) : (
                  <>
                    <div className="px-4 py-2 border-t border-line bg-ink/[0.02] flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-faint">
                        {devices.length === 1 ? "The machine" : "The machines"}
                      </span>
                      <Chip tone={online === devices.length ? "good" : online ? "warn" : "bad"} dot live={online > 0}>
                        {online} of {devices.length} reporting
                      </Chip>
                    </div>
                    {devices.map((d, i) => (
                      <Row
                        key={d.id}
                        icon={Monitor}
                        tone={d.online ? "good" : "plain"}
                        title={d.role === "manager" ? "Manager's computer" : "Shop floor"}
                        sub={[d.edition, d.online ? "reporting in" : `last seen ${ago(d.lastSeenAt)}`].filter(Boolean).join(" · ")}
                        right={<Chip tone={d.online ? "good" : "warn"} dot live={d.online}>{d.online ? "Online" : "Offline"}</Chip>}
                        last={i === devices.length - 1}
                        className="bg-ink/[0.02]"
                      />
                    ))}
                  </>
                )}
              </Surface>
            );
          })}
        </div>
      )}
    </div>
  );
}
