"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/ui";
import {
  APPLICATION_ORIGIN_VALUES,
  APPLICATION_STATUS_VALUES,
  applicationsApi,
  type ApplicationOrigin,
  type ApplicationStatus,
} from "@/lib/api/applications";
import { APPLICATIONS_KEY } from "./ApplicationsBoard";

const inputCls =
  "border border-border bg-bg-card px-3 py-2 font-body text-sm text-text-primary outline-none focus:border-accent";

// Minimal manual-entry form. origin + company + role are required; status
// defaults to "saved". Collapsed behind a toggle so the board stays the focus.
export function NewApplicationForm() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [origin, setOrigin] = useState<ApplicationOrigin>("EXTERNAL");
  const [status, setStatus] = useState<ApplicationStatus>("saved");

  const create = useMutation({
    mutationFn: () =>
      applicationsApi.create({
        origin,
        status,
        companyName: companyName.trim(),
        roleTitle: roleTitle.trim(),
        jobUrl: jobUrl.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Application added");
      setCompanyName("");
      setRoleTitle("");
      setJobUrl("");
      void qc.invalidateQueries({ queryKey: APPLICATIONS_KEY });
    },
    onError: () => toast.error("Couldn't add application"),
  });

  if (!open) {
    return (
      <div>
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          + add application
        </Button>
      </div>
    );
  }

  const canSubmit = companyName.trim().length > 0 && roleTitle.trim().length > 0;

  return (
    <form
      className="flex flex-col gap-3 border border-border bg-bg-card p-4 shadow-brut-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) create.mutate();
      }}
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <input
          className={inputCls}
          placeholder="Company"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
        />
        <input
          className={inputCls}
          placeholder="Role"
          value={roleTitle}
          onChange={(e) => setRoleTitle(e.target.value)}
        />
        <input
          className={`${inputCls} md:col-span-2`}
          placeholder="Job URL (optional)"
          value={jobUrl}
          onChange={(e) => setJobUrl(e.target.value)}
        />
        <select
          className={inputCls}
          value={origin}
          onChange={(e) => setOrigin(e.target.value as ApplicationOrigin)}
        >
          {APPLICATION_ORIGIN_VALUES.map((o) => (
            <option key={o} value={o}>
              {o.toLowerCase()}
            </option>
          ))}
        </select>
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
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!canSubmit || create.isPending}>
          {create.isPending ? "adding…" : "add"}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>
          cancel
        </Button>
      </div>
    </form>
  );
}
