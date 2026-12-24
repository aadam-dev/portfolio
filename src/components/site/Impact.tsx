"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import Reveal from "@/components/ui/Reveal";
import Recognition from "@/components/site/Recognition";

const STATS: { value: string; label: string; note?: string }[] = [
  { value: "20+", label: "Systems in production", note: "For 17 businesses, 7 of them full operating systems" },
  { value: "50+", label: "SMEs through the deal cycle", note: "Private equity and venture capital" },
  { value: "GHS 177K", label: "First month of trading", note: "PrimeTijara, team of five" },
  { value: "GHS 40K+", label: "Raised from 11 donors", note: "Madina basketball court" },
];

const STATS_L10N: Record<string, { label: string; note?: string }[]> = {
  fr: [
    { label: "Systèmes en production", note: "Pour 17 entreprises, dont 7 systèmes d'exploitation complets" },
    { label: "PME menées à travers le cycle d'investissement", note: "Capital-investissement et capital-risque" },
    { label: "Premier mois d'activité", note: "PrimeTijara, équipe de cinq" },
    { label: "Collectés auprès de 11 donateurs", note: "Terrain de basket de Madina" },
  ],
  ar: [
    { label: "أنظمة قيد التشغيل", note: "لـ 17 شركة، منها 7 أنظمة تشغيل كاملة" },
    { label: "شركة صغيرة ومتوسطة عبر دورة الاستثمار", note: "الأسهم الخاصة ورأس المال المخاطر" },
    { label: "الشهر الأول من التداول", note: "PrimeTijara، فريق من خمسة" },
    { label: "جُمعت من 11 متبرعاً", note: "ملعب كرة السلة في مدينة" },
  ],
};
const ORG_L10N: Record<string, string[]> = {
  fr: ["Dirigé par des enseignants de Harvard, promotion 4", "Aspire Institute", "1 sur 10 sélectionnés par VCTF, le ministère des Finances et la Banque mondiale"],
  ar: ["بإشراف أعضاء هيئة تدريس من هارفارد، الدفعة الرابعة", "Aspire Institute", "واحد من 10 اختارهم VCTF ووزارة المالية والبنك الدولي"],
};

const FELLOWSHIPS: { title: string; org: string; year: string }[] = [
  { title: "Aspire Leadership Programme", org: "Harvard faculty-led, Cohort 4", year: "2025" },
  { title: "AI-Integrated Leadership Program", org: "Aspire Institute", year: "2026" },
  { title: "VC Analyst Program", org: "1 of 10 selected by VCTF, Ministry of Finance and the World Bank", year: "" },
];

export default function Impact() {
  const t = useTranslations("impact");
  const locale = useLocale();
  const stats = STATS.map((x, i) => ({ ...x, ...(STATS_L10N[locale]?.[i] ?? {}) }));
  const fellowships = FELLOWSHIPS.map((f, i) => ({ ...f, org: ORG_L10N[locale]?.[i] ?? f.org }));
  return (
    <section
      id="impact"
      aria-labelledby="impact-heading"
      className="relative px-4 md:px-6 py-24 md:py-32 border-t border-[var(--line)]"
    >
      <div className="max-w-[1280px] mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 mb-12 md:mb-16">
          <div className="md:col-span-7">
            <h2
              id="impact-heading"
              className="font-display text-white text-balance"
              style={{
                fontSize: "clamp(2.25rem, 6vw, 4.5rem)",
                lineHeight: 0.98,
                letterSpacing: "-0.03em",
              }}
            >
              {t("heading")}{" "}
            </h2>
          </div>
          <p className="md:col-span-5 text-[15px] md:text-[16px] leading-[1.65] text-[var(--ink-2)] text-pretty">
            From the CV and the case studies: the businesses on my
            systems, the deals evaluated as an analyst, one shop&apos;s first
            month and one court&apos;s fundraise.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-0 border-y border-[var(--line)]">
          {stats.map((s, i) => (
            <Reveal
              key={s.label}
              delay={i * 0.08}
              className={`p-6 md:p-10 ${
                i % 2 === 0 ? "border-r border-[var(--line)]" : ""
              } ${
                i < 3 ? "md:border-r" : "md:border-r-0"
              } ${
                i < 2 ? "border-b md:border-b-0 border-[var(--line)]" : ""
              }`}
            >
              <AnimatedValue value={s.value} />
              <p className="mt-2 text-[13px] md:text-[14px] text-white">{s.label}</p>
              {s.note && (
                <p className="mt-1 font-mono text-[11.5px] uppercase tracking-[0.16em] text-[var(--ink-4)]">
                  {s.note}
                </p>
              )}
            </Reveal>
          ))}
        </div>

        <Recognition />

        {/* Fellowships */}
        <div className="mt-20 md:mt-28 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-4">
            <p className="eyebrow mb-4">{t("fellowships")}</p>
            <h3
              className="font-display text-white"
              style={{
                fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)",
                letterSpacing: "-0.02em",
                lineHeight: 1.05,
              }}
            >
              Selected global programs.
            </h3>
          </div>
          <div className="md:col-span-8">
            <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {fellowships.map((f) => (
                <li
                  key={f.title}
                  className="flex items-center justify-between gap-6 py-5 md:py-6"
                >
                  <div className="min-w-0">
                    <p
                      className="font-display text-white"
                      style={{
                        fontSize: "clamp(1.25rem, 2.2vw, 1.65rem)",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {f.title}
                    </p>
                    <p className="mt-1 text-[13px] text-[var(--ink-3)]">{f.org}</p>
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--ink-4)]">
                    {f.year}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function AnimatedValue({ value }: { value: string }) {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [display, setDisplay] = useState(value);
  const started = useRef(false);

  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;

    const match = value.match(/^([^0-9-]*)(\d+)(.*)$/);
    if (!match) return;
    const [, prefix, numStr, suffix] = match;
    const target = parseInt(numStr, 10);
    if (Number.isNaN(target)) return;

    const steps = 36;
    const stepMs = 900 / steps;
    let current = 0;

    const t = setInterval(() => {
      current += target / steps;
      if (current >= target) {
        setDisplay(value);
        clearInterval(t);
      } else {
        setDisplay(`${prefix}${Math.floor(current)}${suffix}`);
      }
    }, stepMs);
    return () => clearInterval(t);
  }, [inView, value]);

  return (
    <motion.p
      ref={ref}
      initial={{ opacity: 0, y: 8 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="font-display text-white tabular-nums"
      style={{
        fontSize: "clamp(2.5rem, 6vw, 4.5rem)",
        letterSpacing: "-0.03em",
        lineHeight: 1,
      }}
    >
      {display}
    </motion.p>
  );
}
