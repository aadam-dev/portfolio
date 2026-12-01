import type { StickerKind } from "@/lib/office/desk";

export const STICKER_NAME: Record<StickerKind, string> = {
  star: "Gold star",
  bolt: "Bolt",
  heart: "Heart",
  smile: "Smile",
  ring: "Coffee ring",
  ship: "Ship it label",
  "tape-a": "Orange tape",
  "tape-b": "Green tape",
  "tape-c": "Striped tape",
  flag: "Accra tag",
};

export const STICKER_SIZE: Record<StickerKind, [number, number]> = {
  star: [64, 64],
  bolt: [56, 64],
  heart: [60, 56],
  smile: [60, 60],
  ring: [84, 84],
  ship: [112, 44],
  "tape-a": [120, 30],
  "tape-b": [120, 30],
  "tape-c": [120, 30],
  flag: [92, 40],
};

const edge = { stroke: "#fbf7ee", strokeWidth: 3.5, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };

/** Drawn stickers: die-cut shapes with a white edge, washi tape and a couple of labels. */
export function StickerArt({ kind, scale = 1 }: { kind: StickerKind; scale?: number }) {
  const [w, h] = STICKER_SIZE[kind];
  const box = { width: Math.round(w * scale), height: Math.round(h * scale), viewBox: `0 0 ${w} ${h}`, "aria-hidden": true, className: "block drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]" };
  switch (kind) {
    case "star":
      return (
        <svg {...box}>
          <path d="M32 6l7.6 16.4 17.9 2.1-13.2 12.3 3.5 17.7L32 45.7 16.2 54.5l3.5-17.7L6.5 24.5l17.9-2.1z" fill="#f5c443" {...edge} />
          <path d="M32 14l5 11 12 1.4" fill="none" stroke="#fff3c4" strokeWidth="2.5" strokeLinecap="round" opacity=".8" />
        </svg>
      );
    case "bolt":
      return (
        <svg {...box}>
          <path d="M33 5L9 36h15l-5 23 28-33H31z" fill="#ff5b1f" {...edge} />
        </svg>
      );
    case "heart":
      return (
        <svg {...box}>
          <path d="M30 50S7 36 7 20.5C7 12 13.5 7 20 7c4.5 0 8 2.3 10 5.8C32 9.3 35.5 7 40 7c6.5 0 13 5 13 13.5C53 36 30 50 30 50z" fill="#e8557a" {...edge} />
          <path d="M17 15c-2.5 1-4 3.2-4 6" fill="none" stroke="#ffd0dc" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "smile":
      return (
        <svg {...box}>
          <circle cx="30" cy="30" r="24" fill="#f5c443" {...edge} />
          <circle cx="22" cy="25" r="3" fill="#211b12" />
          <circle cx="38" cy="25" r="3" fill="#211b12" />
          <path d="M20 35c2.5 5 6 7 10 7s7.5-2 10-7" fill="none" stroke="#211b12" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "ring":
      return (
        <svg {...box} className="block">
          <circle cx="42" cy="42" r="33" fill="none" stroke="#8a5a2b" strokeWidth="5" opacity=".34" strokeDasharray="150 9 40 4" />
          <circle cx="42" cy="42" r="29.5" fill="none" stroke="#8a5a2b" strokeWidth="1.5" opacity=".22" />
        </svg>
      );
    case "ship":
      return (
        <svg {...box}>
          <rect x="3" y="3" width="106" height="38" rx="19" fill="#1e3b2e" {...edge} />
          <text x="56" y="28" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1.5" fill="#d9f2df" fontFamily="var(--font-sans)">
            SHIP IT
          </text>
        </svg>
      );
    case "flag":
      return (
        <svg {...box}>
          <path d="M3 3h70l16 17-16 17H3z" fill="#f4f0e6" stroke="#211b12" strokeOpacity=".2" />
          <circle cx="14" cy="20" r="4" fill="#211b12" opacity=".55" />
          <text x="46" y="25.5" textAnchor="middle" fontSize="14" fontWeight="700" letterSpacing="2" fill="#211b12" fontFamily="var(--font-sans)">
            ACC
          </text>
        </svg>
      );
    default: {
      const fill = kind === "tape-a" ? "#ff8a5c" : kind === "tape-b" ? "#8fbf8a" : "#e9dfc6";
      return (
        <svg {...box} className="block drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]">
          <defs>
            <pattern id={`o-${kind}`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="12" height="12" fill={fill} />
              {kind === "tape-c" ? <rect width="5" height="12" fill="#ff5b1f" opacity=".75" /> : <rect width="1.5" height="12" fill="#fff" opacity=".28" />}
            </pattern>
          </defs>
          <path d="M0 2l4 3.5L0 9l4 3.5L0 16l4 3.5L0 23l4 3.5L1 30h118l-3-3.5 4-3.5-4-3.5 4-3.5-4-3.5 4-3.5-4-3.5L119 0H1z" fill={`url(#o-${kind})`} opacity=".92" />
        </svg>
      );
    }
  }
}
