"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/ui";
import { formatDateTime } from "@/lib/format";
import {
  INTERVIEW_ROUND_OUTCOME_VALUES,
  INTERVIEW_ROUND_TYPE_VALUES,
  applicationsApi,
  type ApplicationDetail,
  type InterviewRound,
  type InterviewRoundOutcome,
  type InterviewRoundType,
} from "@/lib/api/applications";

const inputCls =
  "border border-border bg-bg-card px-3 py-2 font-body text-sm text-text-primary outline-none focus:border-accent";

// Interview rounds for an application: the ordered list + inline outcome edit +
// an add-round form. All mutations invalidate the parent detail query.
export function RoundsSection({
  app,
  detailKey,
}: {
  app: ApplicationDetail;
  detailKey: unknown[];
}) {
  const qc = useQueryClient();
  const invalidate = () => void qc.invalidateQueries({ queryKey: detailKey });

  return (
    <section className="flex flex-col gap-3">
      <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">rounds</span>
      {app.rounds.length === 0 ? (
        <p className="font-mono text-2xs uppercase tracking-wider text-text-muted">no rounds yet</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {app.rounds.map((round) => (
            <RoundRow key={round.id} appId={app.id} round={round} onDone={invalidate} />
          ))}
        </ul>
      )}
      <AddRoundForm appId={app.id} onDone={invalidate} />
    </section>
  );
}

function RoundRow({
  appId,
  round,
  onDone,
}: {
  appId: string;
  round: InterviewRound;
  onDone: () => void;
}) {
  const update = useMutation({
    mutationFn: (outcome: InterviewRoundOutcome) =>
      applicationsApi.updateRound(appId, round.id, { outcome }),
    onSuccess: () => {
      toast.success("Round updated");
      onDone();
    },
    onError: () => toast.error("Couldn't update round"),
  });

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border border-border bg-bg-card p-4 shadow-brut-sm">
      <div className="min-w-0">
        <p className="font-display text-sm text-text-primary">
          #{round.seq} · {round.type.replace(/_/g, " ")}
        </p>
        <p className="mt-1 font-mono text-2xs uppercase tracking-wider text-text-muted">
          {round.scheduledAt ? formatDateTime(round.scheduledAt) : "not scheduled"}
        </p>
      </div>
      <select
        className={inputCls}
        value={round.outcome}
        disabled={update.isPending}
        onChange={(e) => update.mutate(e.target.value as InterviewRoundOutcome)}
      >
        {INTERVIEW_ROUND_OUTCOME_VALUES.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </li>
  );
}

function AddRoundForm({ appId, onDone }: { appId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<InterviewRoundType>("recruiter_screen");
  const [scheduledAt, setScheduledAt] = useState("");

  const add = useMutation({
    mutationFn: () =>
      applicationsApi.addRound(appId, {
        type,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
      }),
    onSuccess: () => {
      toast.success("Round added");
      setScheduledAt("");
      setOpen(false);
      onDone();
    },
    onError: () => toast.error("Couldn't add round"),
  });

  if (!open) {
    return (
      <div>
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          + add round
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border border-border bg-bg-card p-4 shadow-brut-sm">
      <select
        className={inputCls}
        value={type}
        onChange={(e) => setType(e.target.value as InterviewRoundType)}
      >
        {INTERVIEW_ROUND_TYPE_VALUES.map((t) => (
          <option key={t} value={t}>
            {t.replace(/_/g, " ")}
          </option>
        ))}
      </select>
      <input
        type="datetime-local"
        className={inputCls}
        value={scheduledAt}
        onChange={(e) => setScheduledAt(e.target.value)}
      />
      <Button size="sm" disabled={add.isPending} onClick={() => add.mutate()}>
        {add.isPending ? "adding…" : "add"}
      </Button>
      <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
        cancel
      </Button>
    </div>
  );
}
