"use client";

import type { SubscriptionParams } from "@/lib/api/subscriptions";
import { SubscribeButton } from "./SubscribeButton";

// Roughly a vacancy a day is a digest someone keeps; ten is a firehose that
// gets muted. The nudge only appears at those edges — in between the rate
// speaks for itself.
const FIREHOSE_PER_DAY = 10;

function rateLabel(total: number, days: number): string | null {
  const perDay = total / days;
  if (perDay >= 1) return `≈ ${Math.round(perDay)} / день`;
  const perWeek = perDay * 7;
  // Never round a sub-weekly trickle up to "once a week" — the number exists
  // to be honest about how quiet the digest will be.
  if (perWeek >= 1) return `≈ ${Math.round(perWeek)} / тиждень`;
  return "рідше ніж раз на тиждень";
}

// What the current filter is worth, above the button that turns it into a
// digest. The count is the same `total` the list header shows — stated here
// because this is where the decision is made, not where the results are read.
export function SubscribeBlock({
  params,
  total,
  days,
  isFetching,
}: {
  params: SubscriptionParams;
  /** Null while the count is unknown (in flight, or the request failed). */
  total: number | null;
  /** Freshness window the total was counted over, so the rate is honest. */
  days: number;
  isFetching: boolean;
}) {
  // Only a known zero is an empty filter. An unknown count must never disable
  // the CTA — a failed /feed request would otherwise tell the user their
  // perfectly good filter matches nothing.
  const empty = total === 0;
  const firehose = total != null && total / days > FIREHOSE_PER_DAY;
  const rate = total != null && total > 0 ? rateLabel(total, days) : null;

  return (
    <div className="flex flex-col gap-3 border border-border bg-bg-card p-4">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">
          за цим фільтром
        </span>
        <span
          className={`font-display text-4xl font-bold leading-none tabular-nums ${
            total == null || empty ? "text-text-muted" : "text-accent"
          } ${isFetching ? "opacity-60" : ""}`}
        >
          {total ?? "—"}
        </span>
        {empty ? (
          <span className="font-mono text-2xs text-danger">нічого — послаб фільтр</span>
        ) : rate ? (
          <span className="font-mono text-2xs text-text-secondary">{rate}</span>
        ) : null}
        {firehose ? (
          <span className="font-mono text-2xs text-text-muted">це майже вся стрічка</span>
        ) : null}
      </div>
      <SubscribeButton params={params} disabled={empty} />
    </div>
  );
}
