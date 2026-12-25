"use client";

import { createContext, useContext, useState } from "react";
import type { Mode } from "@/lib/office/look";

const keep = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/office; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
};
const Look = createContext<{ mode: Mode; menu: boolean; setMode: (m: Mode) => void; setMenu: (v: boolean) => void } | null>(null);
export const useLook = () => useContext(Look)!;

/** The Office root: holds the look and whether the side menu is open, and remembers both. */
export default function Shell({ start, children }: { start: { mode: Mode; menu: boolean }; children: React.ReactNode }) {
  const [mode, setModeState] = useState(start.mode);
  const [menu, setMenuState] = useState(start.menu);
  const setMode = (m: Mode) => {
    setModeState(m);
    keep("office_look", m);
  };
  const setMenu = (v: boolean) => {
    setMenuState(v);
    keep("office_menu", v ? "open" : "closed");
  };
  return (
    <Look.Provider value={{ mode, menu, setMode, setMenu }}>
      <div className="office theme-fixed min-h-[100dvh] bg-[var(--background)] text-[var(--foreground)]" data-mode={mode}>
        {children}
      </div>
    </Look.Provider>
  );
}
