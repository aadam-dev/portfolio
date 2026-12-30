import type { CSSProperties } from "react";
import mark from "@/lib/mark.json";

/**
 * The Rising A: an A whose crossbar is three rising bars.
 * The bars rise once on arrival, and again when whatever holds the mark (a `group`) is hovered or focused.
 * `busy` keeps them moving while something is under way; `level` (0 to 1) raises them one after another
 * to show how far along it is. Still for anyone who asks for less motion.
 */
export default function Mark({ size = 24, busy, level, still, className = "", accent = "var(--accent)" }: { size?: number; busy?: boolean; level?: number; still?: boolean; className?: string; accent?: string }) {
  const m = size <= 32 ? mark.small : mark.large;
  const mode = level !== undefined ? "level" : busy ? "busy" : still ? undefined : "rise";
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" data-mark={mode} className={`shrink-0 ${className}`} style={level !== undefined ? ({ "--level": level } as CSSProperties) : undefined}>
      <path d={m.legs} fill="none" stroke="currentColor" strokeWidth={m.weight} strokeMiterlimit={10} />
      {m.bars.map(([x, y, width, height], i) => (
        <g key={x} className="mark-bar" style={{ "--i": i } as CSSProperties}>
          <rect x={x} y={y} width={width} height={height} fill={accent} />
        </g>
      ))}
    </svg>
  );
}

/** Just the bars, for a button or a line of text that is waiting. */
export function RisingBars({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" data-mark="busy" className={`shrink-0 ${className}`}>
      {[6, 10, 14].map((h, i) => (
        <rect key={h} x={1 + i * 5} y={15 - h} width={4} height={h} fill="currentColor" style={{ "--i": i } as CSSProperties} />
      ))}
    </svg>
  );
}
