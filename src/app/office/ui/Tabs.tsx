import Link from "next/link";

/** Section tabs as links, so each one has its own URL. A label like "Tasks · 4" shows its count apart. */
export default function Tabs({ base, tabs, on }: { base: string; tabs: [string, string][]; on: string }) {
  return (
    <div className="o-scroll-none -mx-4 mb-5 overflow-x-auto px-4 md:mx-0 md:px-0">
      <div className="seg" role="tablist">
        {tabs.map(([id, label]) => {
          const [name, count] = label.split(" · ");
          return (
            <Link key={id} href={`${base}?tab=${id}`} role="tab" aria-selected={on === id} className="seg-item inline-flex shrink-0 items-center gap-2">
              {name}
              {count && <span className="tabular-nums opacity-55">{count}</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
