import type { ReactNode } from "react";
import { SKILL_ICONS } from "../stacks/icons";

export function Tag({ children }: { children: ReactNode }) {
  return <span className="font-mono text-xs uppercase tracking-wider text-accent">{children}</span>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="font-mono text-2xs uppercase tracking-[0.18em] text-text-muted">{children}</p>;
}

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
      {hint ? <span className="font-mono text-xs text-text-muted">{hint}</span> : null}
    </div>
  );
}

/** metahunt's Panel: bordered surface, title left, meta right, body below. */
export function Panel({
  title,
  meta,
  className = "",
  bodyClassName = "",
  children,
}: {
  title: string;
  meta?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={`flex flex-col border border-border bg-bg-card ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="font-display text-sm font-bold tracking-tight">{title}</h2>
        {meta ? <span className="font-mono text-2xs uppercase tracking-[0.12em] text-text-muted">{meta}</span> : null}
      </div>
      <div className={`flex flex-1 flex-col p-4 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function Bar({ value, dim = false, className = "h-1.5" }: { value: number; dim?: boolean; className?: string }) {
  return (
    <span className={`block w-full bg-bg-elev ${className}`} aria-hidden="true">
      <span
        className={`block h-full bg-(--fam) ${dim ? "opacity-50" : ""}`}
        style={{ width: `${Math.min(Math.max(value * 100, 2), 100)}%` }}
      />
    </span>
  );
}

export function Chip({ children, tone = "muted" }: { children: ReactNode; tone?: "fam" | "muted" | "strong" }) {
  const tones = {
    fam: "border-(--fam) text-(--fam)",
    strong: "border-border-strong text-text-primary",
    muted: "border-border text-text-secondary",
  };
  return <span className={`inline-flex items-center gap-1.5 border px-1.5 py-px font-mono text-xs ${tones[tone]}`}>{children}</span>;
}

function luminance(hex: string) {
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** A skill's brand logo when simple-icons has one, its initial otherwise. */
export function SkillMark({ name, size = 20 }: { name: string; size?: number }) {
  const icon = SKILL_ICONS[name];
  const lum = icon ? luminance(icon.hex) : 0;
  const color = icon && lum > 0.06 && lum < 0.9 ? `#${icon.hex}` : "var(--color-text-secondary)";
  return (
    <span
      aria-hidden="true"
      className="inline-grid shrink-0 place-items-center border border-border bg-bg-elev"
      style={{ width: size, height: size }}
    >
      {icon ? (
        <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill={color}>
          <path d={icon.path} />
        </svg>
      ) : (
        <span className="font-mono font-bold text-text-secondary" style={{ fontSize: size * 0.45 }}>
          {name[0].toUpperCase()}
        </span>
      )}
    </span>
  );
}
