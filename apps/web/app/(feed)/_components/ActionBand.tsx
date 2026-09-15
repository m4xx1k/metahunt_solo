"use client";

import Link from "next/link";

import type { SampleCandidate } from "@/lib/api/cv";
import { CvDropzone } from "./CvDropzone";

/** Whose skills the feed is currently scored against. */
export type BandMode = "none" | "sample" | "cv";

// The one step between picking a direction and subscribing: give the feed a CV.
// It owns the whole width the upload control used to float in, so the offer is
// legible instead of being a lone button pushed right by `ml-auto`. Once the
// feed is scored it shrinks to a confirmation — the profile itself belongs to
// the CV rail, and restating it here is what made the page feel doubled.
export function ActionBand({
  mode,
  busy,
  onUpload,
  samples,
  sampleLabel,
  onPickSample,
  onClearSample,
}: {
  mode: BandMode;
  busy: boolean;
  onUpload: () => void;
  samples: SampleCandidate[];
  /** Label of the sample in view; only read in `sample` mode. */
  sampleLabel?: string;
  onPickSample: (candidateId: string) => void;
  onClearSample: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {mode === "cv" ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="font-mono text-2xs uppercase tracking-wider text-success">
            ✓ стрічка під твій стек
          </span>
          <span className="font-mono text-2xs text-text-muted">збіг — на кожній картці</span>
          <UploadLink busy={busy} onUpload={onUpload} label="замінити CV" />
        </div>
      ) : mode === "sample" ? (
        // A sample is a preview, not a profile: say so, and keep both exits
        // (swap the sample, drop it) on screen — there is no CV rail to hold them.
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-mono text-2xs uppercase tracking-wider text-accent">
              приклад{sampleLabel ? ` · ${sampleLabel}` : ""}
            </span>
            <span className="font-mono text-2xs text-text-muted">чужий профіль, не твій</span>
            <UploadLink busy={busy} onUpload={onUpload} label="завантажити своє CV" />
          </div>
          <SampleRow
            samples={samples}
            activeLabel={sampleLabel}
            onPick={onPickSample}
            onClear={onClearSample}
          />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="flex flex-col gap-1">
              <p className="font-display text-sm font-bold text-text-primary">
                Скинь CV — побачиш, що з цього твоє
              </p>
              <p className="max-w-[58ch] font-body text-xs leading-relaxed text-text-secondary">
                Стрічка стане під твій стек. Фільтри лишаються твої — CV нічого не ховає.
              </p>
            </div>
            <CvDropzone onClick={onUpload} busy={busy} />
          </div>
          <SampleRow samples={samples} onPick={onPickSample} onClear={onClearSample} />
        </>
      )}

      {/* Every upload path is above this line, so the notice is never off-screen
          when a real file is submitted. */}
      <Link
        href="/privacy#cv"
        className="self-end font-mono text-[9px] uppercase tracking-wider text-text-muted transition-colors hover:text-accent"
      >
        AI processed · raw text not stored
      </Link>
    </div>
  );
}

function UploadLink({
  busy,
  onUpload,
  label,
}: {
  busy: boolean;
  onUpload: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onUpload}
      disabled={busy}
      className="ml-auto font-mono text-2xs uppercase tracking-wider text-text-secondary underline-offset-4 transition-colors hover:text-accent hover:underline disabled:opacity-60"
    >
      {busy ? "читаю…" : label}
    </button>
  );
}

function SampleRow({
  samples,
  activeLabel,
  onPick,
  onClear,
}: {
  samples: SampleCandidate[];
  activeLabel?: string;
  onPick: (candidateId: string) => void;
  onClear: () => void;
}) {
  if (samples.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-2xs uppercase tracking-wider text-text-muted">
      <span>{activeLabel ? "інший приклад:" : "нема під рукою? приклад:"}</span>
      {samples.map((s) => (
        <button
          key={s.candidateId}
          type="button"
          onClick={() => onPick(s.candidateId)}
          className={
            s.label === activeLabel
              ? "border border-accent bg-accent/10 px-2.5 py-1 text-accent"
              : "border border-border px-2.5 py-1 text-text-secondary transition-colors hover:border-accent hover:text-accent"
          }
        >
          {s.label}
        </button>
      ))}
      {activeLabel ? (
        <button
          type="button"
          onClick={onClear}
          className="underline underline-offset-4 transition-colors hover:text-accent"
        >
          прибрати
        </button>
      ) : null}
    </div>
  );
}
