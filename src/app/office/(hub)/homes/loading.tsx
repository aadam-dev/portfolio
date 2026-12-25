import { Page } from "../../ui/parts";

/** Holds the page's shape while the houses are fetched. */
export default function Loading() {
  return (
    <Page>
      <p className="sr-only" role="status">
        Loading homes
      </p>
      <div aria-hidden className="motion-safe:animate-pulse">
        <div className="h-10 w-48 rounded-xl bg-[var(--tint)]" />
        <div className="mt-4 h-4 w-80 max-w-full rounded-lg bg-[var(--tint)]" />
        <div className="mt-8 grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <div className="h-80 rounded-3xl bg-[var(--tint)]" />
          <div className="h-56 rounded-3xl bg-[var(--tint)]" />
        </div>
      </div>
    </Page>
  );
}
