import type { CSSProperties } from "react";
import { SKILL_ICONS } from "../stacks/icons";

function luminance(hex: string) {
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const initial = (name: string) => (name.length <= 3 ? name : name[0].toUpperCase());

/** A skill as a tile: the brand logo when simple-icons has it, an initial otherwise. */
export function Mark({ name, size = 36, tint }: { name: string; size?: number; tint?: string }) {
  const icon = SKILL_ICONS[name];
  const brand = icon && luminance(icon.hex) > 0.06 && luminance(icon.hex) < 0.9 ? `#${icon.hex}` : undefined;
  const color = brand ?? tint ?? "var(--ink-2)";
  const style = { width: size, height: size, "--mark": color } as CSSProperties;

  return (
    <span className={icon ? "mark" : "mark mark--letter"} style={style} aria-hidden="true">
      {icon ? (
        <svg viewBox="0 0 24 24" width={size * 0.56} height={size * 0.56} fill={brand ?? "currentColor"}>
          <path d={icon.path} />
        </svg>
      ) : (
        <span style={{ fontSize: size * (initial(name).length > 1 ? 0.3 : 0.44) }}>{initial(name)}</span>
      )}
    </span>
  );
}
