"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

const noop = () => () => {};
/** True once the page is running in the browser, so portals have somewhere to go. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

const subs = new Map<string, (f: () => void) => () => void>();
const mq = (q: string) => {
  if (!subs.has(q))
    subs.set(q, (f) => {
      const m = window.matchMedia(q);
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    });
  return subs.get(q)!;
};
/** A media query's answer; null until the browser has given one, so nothing is drawn for the wrong case. */
export const useMedia = (q: string) => useSyncExternalStore<boolean | null>(mq(q), () => window.matchMedia(q).matches, () => null);
export const usePhone = () => useMedia("(max-width: 767px)");

/** The last thing that was open, so a closing sheet still has its content while it slides away. */
export function useLast<T>(v: T | null) {
  const [last, setLast] = useState(v);
  if (v !== null && v !== last) setLast(v);
  return v ?? last;
}

/** Portal into the Office root, so overlays keep the Office tokens and escape any transform. */
export function Portal({ children }: { children: React.ReactNode }) {
  const mounted = useMounted();
  if (!mounted) return null;
  const host = document.getElementById("office-portal");
  return host ? createPortal(children, host) : null;
}

const DRAWER = [0.32, 0.72, 0, 1] as const;

/**
 * A panel that slides in over the page: from the right on a desktop, from the
 * bottom on a phone (side "bottom" forces that everywhere). Escape or a click
 * outside closes it; focus goes in and comes back.
 */
export default function Sheet({ open, onClose, label, children, side = "right", width = 520 }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode; side?: "right" | "bottom"; width?: number }) {
  const phone = usePhone();
  const calm = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const bottom = side === "bottom" || phone === true;

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const el = panel.current;
      if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    }, 30);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
      if (e.key !== "Tab" || !panel.current) return;
      const els = [...panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", key);
      before?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  const off = calm ? "translate(0px, 0px)" : bottom ? "translate(0px, 100%)" : "translate(100%, 0px)";
  return (
    <Portal>
      <AnimatePresence>
        {open && (
          <div className={`fixed inset-0 z-[60] flex ${bottom ? "items-end justify-center" : "justify-end"}`}>
            <motion.div aria-hidden className="absolute inset-0 bg-[var(--o-scrim)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.16 } }} transition={{ duration: 0.2 }} onClick={onClose} />
            <motion.div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-label={label}
              tabIndex={-1}
              data-lenis-prevent
              initial={{ transform: off, opacity: calm ? 0 : 1 }}
              animate={{ transform: "translate(0px, 0px)", opacity: 1 }}
              exit={{ transform: off, opacity: calm ? 0 : 1, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
              transition={{ duration: 0.32, ease: DRAWER }}
              style={bottom ? undefined : { maxWidth: width }}
              className={`relative flex w-full flex-col overflow-hidden bg-[var(--surface)] shadow-[var(--o-shadow-3)] outline-none ${
                bottom ? "max-h-[92dvh] rounded-t-[22px] border-t border-[var(--line-strong)] pb-[env(safe-area-inset-bottom)] md:max-w-[560px] md:rounded-[22px] md:border md:mb-6" : "h-full border-l border-[var(--line-strong)]"
              }`}
            >
              {bottom && <span aria-hidden className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-[var(--ink-5)] md:hidden" />}
              {children}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
