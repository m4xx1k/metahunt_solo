"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import {
  APPLICATION_STATUS_VALUES,
  applicationsApi,
  type Application,
  type ApplicationStatus,
} from "@/lib/api/applications";
import { NewApplicationForm } from "./NewApplicationForm";

export const APPLICATIONS_KEY = ["applications"];

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  saved: "saved",
  applied: "applied",
  screening: "screening",
  interviewing: "interviewing",
  offer: "offer",
  accepted: "accepted",
  rejected: "rejected",
  ghosted: "ghosted",
  withdrawn: "withdrawn",
};

// Pipeline board: one column per status, applications grouped into their current
// column. Owns the list query so the cards stay dumb presenters.
export function ApplicationsBoard() {
  const { data: apps, isLoading } = useQuery({
    queryKey: APPLICATIONS_KEY,
    queryFn: () => applicationsApi.list(),
  });

  const byStatus = (status: ApplicationStatus): Application[] =>
    (apps ?? []).filter((a) => a.status === status);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <h1 className="font-display text-2xl text-text-primary">applications</h1>
        <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">
          {apps ? `${apps.length} tracked` : ""}
        </span>
      </div>

      <NewApplicationForm />

      {isLoading ? (
        <p className="font-mono text-2xs uppercase tracking-wider text-text-muted">loading…</p>
      ) : (apps?.length ?? 0) === 0 ? (
        <div className="border border-dashed border-border bg-bg-card p-6">
          <p className="font-mono text-2xs uppercase tracking-wider text-text-secondary">
            no applications yet — add one above
          </p>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {APPLICATION_STATUS_VALUES.map((status) => {
            const col = byStatus(status);
            return (
              <section key={status} className="flex w-64 shrink-0 flex-col gap-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">
                    {STATUS_LABEL[status]}
                  </span>
                  <span className="font-mono text-2xs text-text-muted">{col.length}</span>
                </div>
                <div className="flex flex-col gap-3">
                  {col.map((app) => (
                    <ApplicationCard key={app.id} app={app} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ApplicationCard({ app }: { app: Application }) {
  const facts = [app.sourceCode, app.origin.toLowerCase()].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/applications/${app.id}`}
      className="block border border-border bg-bg-card p-3 shadow-brut-sm transition-transform hover:translate-x-[2px] hover:translate-y-[2px]"
    >
      <p className="truncate font-display text-sm text-text-primary">{app.roleTitle}</p>
      <p className="mt-1 truncate font-mono text-2xs uppercase tracking-wider text-text-secondary">
        {app.companyName}
      </p>
      {facts && (
        <p className="mt-2 truncate font-mono text-2xs uppercase tracking-wider text-text-muted">
          {facts}
        </p>
      )}
    </Link>
  );
}
