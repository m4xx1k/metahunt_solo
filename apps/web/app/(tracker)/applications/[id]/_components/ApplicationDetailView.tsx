"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/ui";
import { formatDateTime, formatRelative } from "@/lib/format";
import {
  APPLICATION_STATUS_VALUES,
  applicationsApi,
  type ApplicationDetail,
  type ApplicationStatus,
} from "@/lib/api/applications";
import { APPLICATIONS_KEY } from "../../_components/ApplicationsBoard";
import { RoundsSection } from "./RoundsSection";

// Read + drive one application: fields, status transitions, rounds and the event
// timeline. Owns the detail query; children stay dumb.
export function ApplicationDetailView({ id }: { id: string }) {
  const key = ["applications", id];
  const { data: app, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => applicationsApi.get(id),
  });

  if (isLoading) {
    return (
      <p className="font-mono text-2xs uppercase tracking-wider text-text-muted">loading…</p>
    );
  }
  if (!app) {
    return (
      <div className="flex flex-col gap-4">
        <p className="font-mono text-2xs uppercase tracking-wider text-text-muted">not found</p>
        <Link href="/applications" className="font-mono text-2xs uppercase text-accent">
          ← back
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/applications"
        className="font-mono text-2xs uppercase tracking-wider text-accent hover:underline"
      >
        ← all applications
      </Link>

      <header className="flex flex-col gap-2 border-b border-border pb-4">
        <h1 className="font-display text-2xl text-text-primary">{app.roleTitle}</h1>
        <p className="font-mono text-2xs uppercase tracking-wider text-text-secondary">
          {app.companyName}
        </p>
      </header>

      <StatusChanger app={app} detailKey={key} />

      <section className="grid gap-4 md:grid-cols-3">
        <Field label="origin" value={app.origin.toLowerCase()} />
        <Field label="channel" value={app.channel.toLowerCase()} />
        <Field label="source" value={app.sourceCode ?? "—"} />
        <Field label="applied" value={formatDateTime(app.appliedAt)} />
        <Field label="next action" value={app.nextAction ?? "—"} />
        <Field label="next action at" value={formatDateTime(app.nextActionAt)} />
        <Field label="recruiter" value={app.recruiterName ?? "—"} />
        <Field label="recruiter contact" value={app.recruiterContact ?? "—"} />
        <Field
          label="salary exp / offer"
          value={
            app.salaryExpectation || app.salaryOffered
              ? `${app.salaryExpectation ?? "—"} / ${app.salaryOffered ?? "—"} ${app.salaryCurrency ?? ""}`.trim()
              : "—"
          }
        />
        <Field
          label="job url"
          className="md:col-span-3"
          value={
            app.jobUrl ? (
              <a
                href={app.jobUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="break-all text-accent hover:underline"
              >
                {app.jobUrl}
              </a>
            ) : (
              "—"
            )
          }
        />
        {app.rejectionReason ? (
          <Field
            label="rejection reason"
            className="md:col-span-3"
            value={app.rejectionReason}
          />
        ) : null}
        {app.notes ? (
          <Field label="notes" className="md:col-span-3" value={app.notes} />
        ) : null}
      </section>

      <RoundsSection app={app} detailKey={key} />

      <EventsTimeline app={app} />
    </div>
  );
}

function StatusChanger({ app, detailKey }: { app: ApplicationDetail; detailKey: unknown[] }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<ApplicationStatus>(app.status);
  const [note, setNote] = useState("");

  const change = useMutation({
    mutationFn: () => applicationsApi.changeStatus(app.id, status, note.trim() || undefined),
    onSuccess: () => {
      toast.success("Status updated");
      setNote("");
      void qc.invalidateQueries({ queryKey: detailKey });
      void qc.invalidateQueries({ queryKey: APPLICATIONS_KEY });
    },
    onError: () => toast.error("Couldn't update status"),
  });

  const inputCls =
    "border border-border bg-bg-card px-3 py-2 font-body text-sm text-text-primary outline-none focus:border-accent";

  return (
    <section className="flex flex-col gap-3 border border-border bg-bg-card p-4 shadow-brut-sm">
      <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">status</span>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={inputCls}
          value={status}
          onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
        >
          {APPLICATION_STATUS_VALUES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <input
          className={`${inputCls} flex-1`}
          placeholder="note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button
          size="sm"
          disabled={change.isPending || status === app.status}
          onClick={() => change.mutate()}
        >
          {change.isPending ? "saving…" : "change"}
        </Button>
      </div>
    </section>
  );
}

function EventsTimeline({ app }: { app: ApplicationDetail }) {
  return (
    <section className="flex flex-col gap-3">
      <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">timeline</span>
      {app.events.length === 0 ? (
        <p className="font-mono text-2xs uppercase tracking-wider text-text-muted">no events</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {app.events.map((ev) => (
            <li
              key={ev.id}
              className="flex items-baseline justify-between gap-4 border-l-2 border-border pl-3"
            >
              <div className="min-w-0">
                <span className="font-mono text-2xs uppercase tracking-wider text-text-primary">
                  {ev.type.toLowerCase().replace(/_/g, " ")}
                </span>
                {ev.payload ? (
                  <span className="ml-2 truncate font-mono text-2xs text-text-muted">
                    {summarizePayload(ev.payload)}
                  </span>
                ) : null}
              </div>
              <span className="shrink-0 font-mono text-2xs text-text-muted">
                {formatRelative(ev.occurredAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function summarizePayload(payload: Record<string, unknown>): string {
  const from = payload.from;
  const to = payload.to;
  if (to !== undefined) return `${from ?? "∅"} → ${to}`;
  return Object.entries(payload)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(", ")
    .slice(0, 80);
}

function Field({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1 border border-border bg-bg-card p-4 ${className ?? ""}`}>
      <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">{label}</span>
      <span className="break-words font-body text-sm text-text-primary">{value}</span>
    </div>
  );
}
