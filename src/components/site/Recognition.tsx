"use client";

import { useLocale } from "next-intl";
import Reveal from "@/components/ui/Reveal";

type Item = {
  rank: string;
  title: string;
  detail: string;
  image: string;
  source: string;
};

const ITEMS: Item[] = [
  {
    rank: "Top 4%",
    title: "Vercel deployers worldwide",
    detail: "1,100 deployments, 50 projects, 176 days shipping, 1.6M requests served",
    image: "/images/recognition/vercel-wrapped-2026.png",
    source: "Vercel, 2026 year in review",
  },
  {
    rank: "Top 20%",
    title: "GitHub contributors",
    detail: "411 public commits, 104 active days, mostly TypeScript",
    image: "/images/recognition/github-wrapped-2026.png",
    source: "GitHub Wrapped, 2026",
  },
];

const L10N: Record<string, { eyebrow: string; heading: string; view: string; items: Pick<Item, "title" | "detail" | "source">[] }> = {
  fr: {
    eyebrow: "Reconnaissance · 2026",
    heading: "L'année, vue par les plateformes.",
    view: "Voir la carte",
    items: [
      { title: "Déployeurs Vercel dans le monde", detail: "1 100 déploiements, 50 projets, 176 jours de mise en ligne, 1,6 M de requêtes servies", source: "Vercel, bilan 2026" },
      { title: "Contributeurs GitHub", detail: "411 commits publics, 104 jours actifs, surtout en TypeScript", source: "GitHub Wrapped, 2026" },
    ],
  },
  ar: {
    eyebrow: "تقدير · 2026",
    heading: "العام كما تراه المنصات.",
    view: "عرض البطاقة",
    items: [
      { title: "من مطوّري النشر على Vercel عالمياً", detail: "1,100 عملية نشر، 50 مشروعاً، 176 يوم نشر، 1.6 مليون طلب", source: "Vercel، حصاد 2026" },
      { title: "من المساهمين على GitHub", detail: "411 مساهمة علنية، 104 أيام نشاط، أغلبها TypeScript", source: "GitHub Wrapped، 2026" },
    ],
  },
};

export default function Recognition() {
  const locale = useLocale();
  const l = L10N[locale];
  const items = ITEMS.map((x, i) => ({ ...x, ...(l?.items[i] ?? {}) }));

  return (
    <div className="mt-20 md:mt-28 grid grid-cols-1 md:grid-cols-12 gap-8">
      <div className="md:col-span-4">
        <p className="eyebrow mb-4">{l?.eyebrow ?? "Recognition · 2026"}</p>
        <h3
          className="font-display text-white"
          style={{ fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)", letterSpacing: "-0.02em", lineHeight: 1.05 }}
        >
          {l?.heading ?? "The year, as the platforms saw it."}
        </h3>
      </div>
      <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {items.map((it, i) => (
          <Reveal key={it.image} delay={i * 0.08}>
            <a
              href={it.image}
              target="_blank"
              rel="noopener"
              className="group block h-full border border-[var(--line)] p-6 md:p-8 transition-colors hover:border-[var(--ink-3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <p
                className="font-display text-white tabular-nums"
                style={{ fontSize: "clamp(2.5rem, 5vw, 3.75rem)", letterSpacing: "-0.03em", lineHeight: 1 }}
              >
                {it.rank}
              </p>
              <p className="mt-3 text-[14px] text-white">{it.title}</p>
              <p className="mt-2 text-[13px] leading-[1.6] text-[var(--ink-3)]">{it.detail}</p>
              <p className="mt-6 flex flex-col gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--ink-4)]">
                <span>{it.source}</span>
                <span className="text-[var(--ink-2)] group-hover:text-white transition-colors">
                  {l?.view ?? "View the card"} ↗
                </span>
              </p>
            </a>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
