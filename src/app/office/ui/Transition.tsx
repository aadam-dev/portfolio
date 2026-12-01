"use client";

import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

/** Each section settles in as you arrive: a short fade and a few pixels of rise, or just the fade. */
export default function Transition({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const calm = useReducedMotion();
  return (
    <motion.div key={path} initial={{ opacity: 0, transform: calm ? "translateY(0px)" : "translateY(6px)" }} animate={{ opacity: 1, transform: "translateY(0px)" }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} className="min-h-[100dvh]">
      {children}
    </motion.div>
  );
}
