import { SKILL_ICONS } from "./icons";

function isExtremeLuminance(hex: string): boolean {
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum < 0.08 || lum > 0.92;
}

function getLettermark(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.slice(0, 2);
}

export function SkillIcon({
  name,
  size = 16,
}: {
  name: string;
  size?: 16 | 24;
}) {
  const icon = SKILL_ICONS[name];

  if (icon) {
    const fill = isExtremeLuminance(icon.hex) ? "currentColor" : `#${icon.hex}`;
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        className="shrink-0"
        fill={fill}
        aria-hidden="true"
      >
        <path d={icon.path} />
      </svg>
    );
  }

  const mark = getLettermark(name);
  const sizeClass = size === 24 ? "w-6 h-6 text-[10px]" : "w-4 h-4 text-[8px]";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded bg-panel-2 font-mono font-semibold text-ink-2 select-none ${sizeClass}`}
      aria-hidden="true"
    >
      {mark}
    </span>
  );
}
