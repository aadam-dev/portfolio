import { CircleCheck, CirclePause, CircleX, Clock3 } from "lucide-react";
import type { HomeStatus } from "@/lib/office/homes";

const zone = "Africa/Accra";
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: zone });
export const moment = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: zone });

/** Always an icon and a word, so it never rests on colour alone. */
export function StatusChip({ status, endsIn }: { status: HomeStatus; endsIn: number | null }) {
  const soon = status === "live" && endsIn !== null && endsIn <= 14;
  const [Icon, label, tone] =
    status === "off" ? ([CirclePause, "Off", undefined] as const) : status === "expired" ? ([CircleX, "Ended", "late"] as const) : soon ? ([Clock3, endsIn! <= 0 ? "Ends today" : `Ends in ${endsIn} day${endsIn === 1 ? "" : "s"}`, "soon"] as const) : ([CircleCheck, "Live", "good"] as const);
  return (
    <span className="o-chip" data-tone={tone}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label}
    </span>
  );
}

/** Something the homes app could not tell us, said plainly. */
export function Trouble({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="card px-5 py-4 text-[14px] text-[var(--o-bad)]">
      {children}
    </p>
  );
}
