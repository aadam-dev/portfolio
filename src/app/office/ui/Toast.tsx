"use client";

import { useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

interface ToastItem {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

let list: ToastItem[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const drop = (id: number) => {
  list = list.filter((t) => t.id !== id);
  emit();
};

/** Say what just happened, optionally with one way back. */
export function toast(text: string, action?: ToastItem["action"]) {
  const id = Date.now() + Math.random();
  list = [...list.slice(-2), { id, text, action }];
  emit();
  window.setTimeout(() => drop(id), action ? 7000 : 3200);
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const none: ToastItem[] = [];

export function Toaster() {
  const items = useSyncExternalStore(subscribe, () => list, () => none);
  const calm = useReducedMotion();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[80] flex flex-col items-center gap-2 px-4 md:bottom-6">
      <AnimatePresence initial={false}>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout={!calm}
            initial={{ opacity: 0, transform: calm ? "translateY(0px)" : "translateY(10px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)" }}
            exit={{ opacity: 0, transition: { duration: 0.14 } }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="pointer-events-auto flex items-center gap-3 rounded-full border border-[var(--line-strong)] bg-[var(--surface-3)] py-2 pl-4 pr-2 text-[13px] text-[var(--foreground)] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)]"
          >
            <span className="py-1 pr-2">{t.text}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action!.run();
                  drop(t.id);
                }}
                className="o-press h-8 rounded-full bg-[var(--foreground)] px-3 text-[12.5px] font-medium text-[var(--background)]"
              >
                {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
