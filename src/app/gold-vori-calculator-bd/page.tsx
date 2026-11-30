import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, ChevronDown, ChevronRight, Lock } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getRelatedTools, getToolBySlug } from "@/config/tools";
import { GoldPriceCalculatorClient } from "@/components/calculators/GoldPriceCalculatorClient";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { ToolCard } from "@/components/tools/ToolCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { AdSlot } from "@/components/monetization/AdSlot";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildWebApplicationSchema,
  type FaqItem,
} from "@/lib/schema";

const SLUG = "gold-vori-calculator-bd";
const tool = getToolBySlug(SLUG)!;

export const metadata: Metadata = {
  title: "Gold Price Calculator Bangladesh – Bhori, Ana, Roti & Point",
  description:
    "Calculate gold prices in Bangladesh using Bhori, Ana, Roti and Point. Instantly get gold value and optional making charges with our free BD gold calculator.",
  alternates: { canonical: `/${SLUG}` },
  openGraph: {
    title: "Gold Price Calculator Bangladesh – Bhori, Ana, Roti & Point",
    description:
      "Calculate gold and silver jewelry prices in Bangladesh with Bhori, Ana, Roti, Point conversions and optional proportional making charges.",
    url: `${siteConfig.url}/${SLUG}`,
    type: "website",
  },
  twitter: {
    title: "Gold Price Calculator Bangladesh – Bhori, Ana, Roti & Point",
    description:
      "Instant Bangladeshi gold & silver calculator for Bhori, Ana, Roti, Point and optional making charges.",
  },
};

const CONVERSION_TABLE = [
  {
    unitEn: "1 Bhori (Vori / Tola)",
    unitBn: "১ ভরি (তোলা)",
    ana: "16 Ana",
    roti: "96 Roti",
    point: "960 Point",
    grams: "11.664 g",
  },
  {
    unitEn: "1 Ana",
    unitBn: "১ আনা",
    ana: "1 Ana",
    roti: "6 Roti",
    point: "60 Point",
    grams: "0.729 g",
  },
  {
    unitEn: "1 Roti",
    unitBn: "১ রতি",
    ana: "0.1667 Ana",
    roti: "1 Roti",
    point: "10 Point",
    grams: "0.1215 g",
  },
  {
    unitEn: "1 Point",
    unitBn: "১ পয়েন্ট",
    ana: "0.0167 Ana",
    roti: "0.1 Roti",
    point: "1 Point",
    grams: "0.01215 g",
  },
] as const;

const FAQS: FaqItem[] = [
  {
    questionEn: "How many grams are in 1 Bhori of gold in Bangladesh?",
    answerEn:
      "In Bangladesh, 1 Bhori (also called Vori or Tola) equals exactly 11.664 grams. It is subdivided into 16 Ana, 96 Roti, or 960 Point, meaning 1 Ana = 0.729 grams, 1 Roti = 0.1215 grams, and 1 Point = 0.01215 grams.",
    questionBn: "বাংলাদেশে ১ ভরি স্বর্ণ সমান কত গ্রাম?",
    answerBn:
      "বাংলাদেশে ১ ভরি সমান ঠিক ১১.৬৬৪ গ্রাম। ১ ভরি = ১৬ আনা = ৯৬ রতি = ৯৬০ পয়েন্ট। সে হিসাবে ১ আনা = ০.৭২৯ গ্রাম, ১ রতি = ০.১২১৫ গ্রাম এবং ১ পয়েন্ট = ০.০১২১৫ গ্রাম।",
  },
  {
    questionEn: "How do you calculate gold price using Bhori, Ana, Roti, and Point?",
    answerEn:
      "Convert the full weight into Points first: Total Point = (Bhori × 960) + (Ana × 60) + (Roti × 10) + Point. Divide Total Point by 960 to get Total Bhori, then multiply Total Bhori by the current gold price per Bhori.",
    questionBn: "ভরি, আনা, রতি ও পয়েন্ট দিয়ে স্বর্ণের দাম কীভাবে হিসাব করা হয়?",
    answerBn:
      "প্রথমে পুরো ওজনকে পয়েন্টে রূপান্তর করুন: মোট পয়েন্ট = (ভরি × ৯৬০) + (আনা × ৬০) + (রতি × ১০) + পয়েন্ট। এরপর মোট পয়েন্টকে ৯৬০ দিয়ে ভাগ করে মোট ভরি বের করুন এবং প্রতি ভরির দাম দিয়ে গুণ করুন।",
  },
  {
    questionEn: "How is the making charge (মজুরি) calculated for jewelry?",
    answerEn:
      "Jewelry making charges in Bangladesh are typically quoted per Bhori and applied proportionally to the jewelry weight. For example, if the making charge is ৳6,000 per Bhori and your jewelry weighs 0.5 Bhori (8 Ana), the making charge is ৳3,000.",
    questionBn: "গহনার মজুরি (Making Charge) কীভাবে হিসাব করা হয়?",
    answerBn:
      "বাংলাদেশে সাধারণত প্রতি ভরি হিসেবে মজুরি ধরা হয় এবং ওজন অনুযায়ী আনুপাতিক হারে হিসাব করা হয়। যেমন প্রতি ভরি মজুরি ৬,০০০ টাকা হলে আধা ভরি (৮ আনা) গহনার মজুরি হবে ৩,০০০ টাকা।",
  },
  {
    questionEn: "Can I use this calculator for Silver (রূপা) as well?",
    answerEn:
      "Yes. Silver in Bangladesh uses the exact same Bhori, Ana, Roti, and Point weight system (1 Bhori = 960 Point = 11.664 grams). Switch the metal selector at the top to Silver and enter the current silver price per Bhori.",
    questionBn: "এই ক্যালকুলেটর দিয়ে কি রূপার দামও হিসাব করা যাবে?",
    answerBn:
      "হ্যাঁ। বাংলাদেশে রূপার ওজনেও একই ভরি, আনা, রতি ও পয়েন্ট (১ ভরি = ৯৬০ পয়েন্ট = ১১.৬৬৪ গ্রাম) পদ্ধতি ব্যবহৃত হয়। উপরে 'রূপা' নির্বাচন করে প্রতি ভরির দাম দিলেই হিসাব পাওয়া যাবে।",
  },
  {
    questionEn: "Why do I need to enter the gold price manually?",
    answerEn:
      "Gold prices in Bangladesh change frequently based on BAJUS announcements and differ by purity (22K, 21K, 18K, or traditional gold) and jeweler quotes. Entering the exact per-Bhori rate manually ensures your calculation reflects the real price you are buying or selling at—never an outdated or estimated rate.",
    questionBn: "স্বর্ণের প্রতি ভরির দাম কেন নিজে লিখতে হয়?",
    answerBn:
      "বাজুস (BAJUS)-এর ঘোষণা এবং ক্যারেট (২২, ২১, ১৮ ক্যারেট বা সনাতন) ভেদে স্বর্ণের দাম প্রায়ই পরিবর্তিত হয়। নিজে বর্তমান বাজারদর লিখলে কোনো পুরনো বা অনুমানকৃত দামের বদলে আপনার কেনাবেচার প্রকৃত হিসাব নিশ্চিত হয়।",
  },
];

export default function GoldPriceCalculatorPage() {
  const related = getRelatedTools(SLUG);

  return (
    <>
      <JsonLd
        data={buildWebApplicationSchema({
          name: "Gold Price Calculator Bangladesh – Bhori, Ana, Roti & Point",
          description:
            "Calculate gold and silver jewelry prices in Bangladesh using Bhori, Ana, Roti, and Point with optional proportional making charges.",
          slug: SLUG,
          applicationCategory: "FinanceApplication",
        })}
      />
      <JsonLd data={buildFaqSchema(FAQS)} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Property & Gold", path: "/#tools" },
          { name: tool.titleEn, path: `/${SLUG}` },
        ])}
      />

      {/* Hero Header */}
      <section className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="print:hidden">
            <ol className="flex flex-wrap items-center gap-1 text-[13px] text-slate-500 dark:text-slate-400">
              <li>
                <Link
                  href="/"
                  className="hover:text-slate-900 dark:hover:text-white"
                >
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li>
                <Link
                  href="/#tools"
                  className="hover:text-slate-900 dark:hover:text-white"
                >
                  Property &amp; Gold
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li
                aria-current="page"
                className="font-medium text-slate-900 dark:text-white"
              >
                {tool.titleEn}
              </li>
            </ol>
          </nav>

          <div className="mt-6 flex items-start gap-4">
            <ToolIcon icon={tool.icon} category={tool.category} size="lg" />
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl dark:text-white">
                Gold Price Calculator Bangladesh
              </h1>
              <p className="mt-1 font-bangla text-[15px] text-slate-500 dark:text-slate-400">
                স্বর্ণ ও রূপার দাম ক্যালকুলেটর — ভরি, আনা, রতি ও পয়েন্ট অনুযায়ী সঠিক হিসাব
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-medium text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              1 Bhori = 16 Ana = 96 Roti = 960 Point = 11.664 g
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              100% Browser-Side · Manual Rate Entry
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <GoldPriceCalculatorClient />

        <AdSlot slotId="gold-vori-mid" size="banner" />

        {/* Server-Rendered SEO Guide, Conversion Table, Worked Example & FAQs */}
        <article className="mx-auto max-w-4xl space-y-12">
          {/* Traditional BD Measurement Conversion Table */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Bangladeshi Gold Measurement System (Bhori, Ana, Roti &amp; Point)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Jewelers across Bangladesh weigh gold and silver jewelry using the
              traditional{" "}
              <strong className="text-slate-900 dark:text-white">
                Bhori–Ana–Roti–Point
              </strong>{" "}
              system. Every unit converts cleanly into{" "}
              <strong className="text-slate-900 dark:text-white">Points</strong>{" "}
              and metric{" "}
              <strong className="text-slate-900 dark:text-white">grams</strong>,
              making it easy to verify a jewelry bill whether the shop quotes
              weight in traditional units or on a digital gram scale.
            </p>

            <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[13px]">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Unit
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Ana
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Roti
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Point
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Grams
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {CONVERSION_TABLE.map((row) => (
                      <tr
                        key={row.unitEn}
                        className="text-slate-700 dark:text-slate-300"
                      >
                        <th
                          scope="row"
                          className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900 dark:text-white"
                        >
                          {row.unitEn}
                          <span className="block font-bangla text-xs font-normal text-slate-500">
                            {row.unitBn}
                          </span>
                        </th>
                        <td className="px-5 py-3.5 tabular-nums">{row.ana}</td>
                        <td className="px-5 py-3.5 tabular-nums">{row.roti}</td>
                        <td className="px-5 py-3.5 font-medium tabular-nums text-slate-900 dark:text-white">
                          {row.point}
                        </td>
                        <td className="px-5 py-3.5 font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                          {row.grams}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Formula & Worked Bangladesh Example */}
          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Point-First Calculation Formula
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Converting everything to Points first guarantees zero rounding
                errors when combining Bhori, Ana, Roti, and Point:
              </p>
              <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                <p>
                  Total Point = (Bhori × 960) + (Ana × 60) + (Roti × 10) + Point
                </p>
                <p>Total Bhori = Total Point ÷ 960</p>
                <p>Total Grams = Total Bhori × 11.664</p>
                <p>Gold Value = Total Bhori × Price per Bhori</p>
                <p>Making Charge = Total Bhori × Making Charge per Bhori</p>
                <p>Final Price = Gold Value + Making Charge</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Worked Bangladesh Jewelry Example
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Suppose you are buying a gold necklace weighing{" "}
                <strong className="text-slate-900 dark:text-white">
                  1 Bhori 2 Ana 3 Roti 5 Point
                </strong>{" "}
                at{" "}
                <strong className="tabular-nums text-slate-900 dark:text-white">
                  ৳1,80,000 / Bhori
                </strong>{" "}
                with a making charge of{" "}
                <strong className="tabular-nums text-slate-900 dark:text-white">
                  ৳6,000 / Bhori
                </strong>
                :
              </p>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                <li className="border-l-2 border-amber-500 pl-3 tabular-nums">
                  <strong className="text-slate-900 dark:text-white">
                    Total Point:
                  </strong>{" "}
                  (1 × 960) + (2 × 60) + (3 × 10) + 5 ={" "}
                  <strong className="text-slate-900 dark:text-white">
                    1,115 Point
                  </strong>
                </li>
                <li className="border-l-2 border-amber-500 pl-3 tabular-nums">
                  <strong className="text-slate-900 dark:text-white">
                    Total Bhori &amp; Grams:
                  </strong>{" "}
                  1,115 ÷ 960 ={" "}
                  <strong className="text-slate-900 dark:text-white">
                    1.1615 Bhori
                  </strong>{" "}
                  (13.54725 g)
                </li>
                <li className="border-l-2 border-emerald-500 pl-3 tabular-nums">
                  <strong className="text-slate-900 dark:text-white">
                    Gold Value:
                  </strong>{" "}
                  (1,115 ÷ 960) × ৳1,80,000 ={" "}
                  <strong className="text-slate-900 dark:text-white">
                    ৳2,09,062.50
                  </strong>
                </li>
                <li className="border-l-2 border-sky-500 pl-3 tabular-nums">
                  <strong className="text-slate-900 dark:text-white">
                    Proportional Making Charge:
                  </strong>{" "}
                  (1,115 ÷ 960) × ৳6,000 ={" "}
                  <strong className="text-slate-900 dark:text-white">
                    ৳6,968.75
                  </strong>
                </li>
                <li className="border-l-2 border-slate-900 pl-3 tabular-nums dark:border-white">
                  <strong className="text-slate-900 dark:text-white">
                    Final Payable Total:
                  </strong>{" "}
                  ৳2,09,062.50 + ৳6,968.75 ={" "}
                  <strong className="text-amber-700 dark:text-amber-400">
                    ৳2,16,031.25
                  </strong>
                </li>
              </ul>
            </div>
          </section>

          {/* Practical Buying Guide */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Quick Checklist When Buying Gold Jewelry in Bangladesh
            </h2>
            <ul className="mt-4 grid gap-4 text-sm leading-relaxed text-slate-600 sm:grid-cols-2 dark:text-slate-400">
              <li>
                <strong className="text-slate-900 dark:text-white">
                  Verify hallmark &amp; karat:
                </strong>{" "}
                Confirm whether the quoted price per Bhori is for 22K, 21K, 18K,
                or traditional gold before comparing rates across jewelers.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">
                  Check weight on a digital gram scale:
                </strong>{" "}
                Cross-check the shop&apos;s gram reading against the{" "}
                <strong className="text-slate-900 dark:text-white">
                  Total Grams
                </strong>{" "}
                tile above (1 Bhori = 11.664 g).
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">
                  Confirm making charge &amp; VAT separately:
                </strong>{" "}
                Ask for the per-Bhori making charge (মজুরি) and applicable 5%
                jewelry VAT separately on your cash memo so every line item is
                transparent.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">
                  Keep the invoice for future exchange:
                </strong>{" "}
                Most Bangladeshi jewelers require the original cash memo showing
                exact Bhori/Ana/Roti/Point weight and purity for buyback or
                exchange.
              </li>
            </ul>
          </section>

          {/* FAQs */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Frequently asked questions
            </h2>
            <div className="mt-5 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {FAQS.map((faq) => (
                <details key={faq.questionEn} className="group">
                  <summary className="flex cursor-pointer items-start justify-between gap-4 px-5 py-4 select-none hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <span>
                      <span className="block text-[15px] font-semibold text-slate-900 dark:text-white">
                        {faq.questionEn}
                      </span>
                      <span className="mt-0.5 block font-bangla text-[13px] text-slate-500">
                        {faq.questionBn}
                      </span>
                    </span>
                    <ChevronDown
                      className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="space-y-2 px-5 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    <p>{faq.answerEn}</p>
                    <p className="font-bangla text-slate-500">{faq.answerBn}</p>
                  </div>
                </details>
              ))}
            </div>
          </section>

          {/* Related Tools */}
          {related.length > 0 && (
            <section className="print:hidden">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Related tools
              </h2>
              <ul className="mt-5 grid gap-4 sm:grid-cols-3">
                {related.map((r) => (
                  <li key={r.slug}>
                    <ToolCard tool={r} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      </div>
    </>
  );
}
