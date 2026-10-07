import { cn } from "@/lib/utils";

export const SKILL_TONES = {
  required: "border-accent text-accent",
  optional: "border-border-strong text-text-secondary",
  have: "border-success text-success",
  missing: "border-danger text-danger",
  bonus: "border-border text-text-muted",
} as const;

export type SkillTone = keyof typeof SKILL_TONES;

// One knob, not two: `xs` is the old `compact`, `md` is the vacancy page's hero
// row, where skills are a headline fact rather than a footnote.
const SIZES = {
  xs: "px-1.5 py-[1px] text-2xs",
  sm: "px-2 py-[2px] text-xs",
  md: "px-2.5 py-1 text-sm",
} as const;

export type SkillSize = keyof typeof SIZES;

export function SkillChip({
  name,
  tone,
  size = "sm",
  hash = false,
  dotted = false,
}: {
  name: string;
  tone: SkillTone;
  size?: SkillSize;
  hash?: boolean;
  dotted?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center border font-mono select-none",
        SIZES[size],
        dotted && "border-dotted",
        SKILL_TONES[tone],
      )}
    >
      {hash ? "#" : null}
      <span>{name.toLowerCase()}</span>
    </span>
  );
}
