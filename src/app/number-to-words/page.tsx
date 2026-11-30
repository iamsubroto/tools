import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, ChevronDown, ChevronRight, Lock } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getRelatedTools, getToolBySlug } from "@/config/tools";
import { NumberToWordsClient } from "@/components/calculators/NumberToWordsClient";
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

const SLUG = "number-to-words";
const tool = getToolBySlug(SLUG)!;

export const metadata: Metadata = {
  title: "Number to Words Converter (Bangla & English + Taka Cheque Mode)",
  description:
    "Convert Bangla or English numbers into words instantly in South Asian (Lakh, Crore), International (Million, Billion), and Taka cheque formats. Free & offline.",
  alternates: { canonical: `/${SLUG}` },
  openGraph: {
    title: "Number to Words Converter (Bangla & English) — Tools BD",
    description:
      "Instant Bangla & English number to words converter with South Asian Lakh/Crore, International, and Bangladesh Taka cheque mode.",
    url: `${siteConfig.url}/${SLUG}`,
    type: "website",
  },
  twitter: {
    title: "Number to Words Converter (Bangla & English)",
    description:
      "Convert any number to Bangla and English words with Lakh/Crore and Taka cheque formatting.",
  },
};

const SCALE_TABLE = [
  {
    power: "10³",
    southAsianDigits: "1,000",
    bangla: "এক হাজার",
    englishSouthAsian: "One thousand",
    englishInternational: "One thousand",
  },
  {
    power: "10⁵",
    southAsianDigits: "1,00,000",
    bangla: "এক লক্ষ (এক লাখ)",
    englishSouthAsian: "One lakh",
    englishInternational: "One hundred thousand",
  },
  {
    power: "10⁶",
    southAsianDigits: "10,00,000",
    bangla: "দশ লক্ষ",
    englishSouthAsian: "Ten lakh",
    englishInternational: "One million",
  },
  {
    power: "10⁷",
    southAsianDigits: "1,00,00,000",
    bangla: "এক কোটি",
    englishSouthAsian: "One crore",
    englishInternational: "Ten million",
  },
  {
    power: "10⁹",
    southAsianDigits: "1,00,00,00,000",
    bangla: "একশ কোটি",
    englishSouthAsian: "One hundred crore",
    englishInternational: "One billion",
  },
  {
    power: "10¹²",
    southAsianDigits: "1,00,00,00,00,000",
    bangla: "এক লক্ষ কোটি",
    englishSouthAsian: "One lakh crore",
    englishInternational: "One trillion",
  },
  {
    power: "10¹⁵",
    southAsianDigits: "1,00,00,00,00,00,000",
    bangla: "দশ কোটি কোটি",
    englishSouthAsian: "Ten crore crore",
    englishInternational: "One quadrillion",
  },
] as const;

const CHEQUE_EXAMPLES = [
  {
    amount: "৳12,345",
    bangla: "বারো হাজার তিনশ পঁয়তাল্লিশ টাকা মাত্র",
    english: "Twelve thousand three hundred forty-five Taka only",
  },
  {
    amount: "৳1,250.50",
    bangla: "এক হাজার দুইশ পঞ্চাশ টাকা পঞ্চাশ পয়সা মাত্র",
    english: "One thousand two hundred fifty Taka and fifty Paisa only",
  },
  {
    amount: "৳5,00,000",
    bangla: "পাঁচ লক্ষ টাকা মাত্র",
    english: "Five lakh Taka only",
  },
  {
    amount: "৳1,00,00,000",
    bangla: "এক কোটি টাকা মাত্র",
    english: "One crore Taka only",
  },
] as const;

const FAQS: FaqItem[] = [
  {
    questionEn: "Can I type Bangla digits (০-৯) or a mix of Bangla and English digits?",
    answerEn:
      "Yes. You can type using Bangla digits (০-৯), English digits (0-9), or a mix of both, with or without commas and spaces. The converter normalizes digits automatically in real time.",
    questionBn: "আমি কি বাংলা অঙ্ক (০-৯) অথবা বাংলা ও ইংরেজি মিশিয়ে লিখতে পারব?",
    answerBn:
      "হ্যাঁ। আপনি বাংলা অঙ্ক (০-৯), ইংরেজি অঙ্ক (0-9) অথবা দুটো মিশিয়ে কমা বা স্পেসসহ লিখতে পারবেন—কনভার্টার স্বয়ংক্রিয়ভাবে তা রূপান্তর করে।",
  },
  {
    questionEn: "How do I format an amount in words for a Bangladesh bank cheque?",
    answerEn:
      "Turn on the Taka mode switch above. It automatically appends টাকা / Taka, converts decimal values into পয়সা / Paisa (rounded to 2 decimal places), and ends with মাত্র / only as required on Bangladesh bank cheques and invoices.",
    questionBn: "বাংলাদেশের ব্যাংক চেকের জন্য কথায় টাকা কীভাবে লিখব?",
    answerBn:
      "উপরের 'টাকা মোড' চালু করুন। এটি স্বয়ংক্রিয়ভাবে টাকা, দশমিকের অংশ পয়সা হিসেবে এবং শেষে 'মাত্র' বা 'only' যোগ করে চেক ও ইনভয়েসের উপযোগী ফরম্যাট তৈরি করে।",
  },
  {
    questionEn: "What is the difference between লক্ষ (Lakh) and লাখ (Lakh)?",
    answerEn:
      "Both mean 1,00,000 (one hundred thousand). লক্ষ is the formal spelling preferred in official deeds, bank cheques, and government documents, while লাখ is widely used in news and everyday speech. Use the লক্ষ / লাখ toggle to pick your preference.",
    questionBn: "বাংলায় 'লক্ষ' এবং 'লাখ'-এর মধ্যে পার্থক্য কী?",
    answerBn:
      "উভয়ের মানই ১,০০,০০০। দলিল, ব্যাংক চেক ও দাপ্তরিক কাজে সাধারণত 'লক্ষ' ব্যবহৃত হয় এবং সংবাদপত্র বা কথ্য ভাষায় 'লাখ' বেশি প্রচলিত। আপনি টগল ব্যবহার করে যেকোনোটি বেছে নিতে পারেন।",
  },
  {
    questionEn: "How large a number can this converter handle accurately?",
    answerEn:
      "Because all parsing and conversion run with string and BigInt arithmetic instead of floating-point numbers, it handles exact integers up to 21 digits (999 quintillion — well beyond 10¹⁵) without losing precision.",
    questionBn: "এই টুলটি কত বড় সংখ্যা নির্ভুলভাবে রূপান্তর করতে পারে?",
    answerBn:
      "ফ্লোটিং-পয়েন্টের বদলে BigInt ও স্ট্রিং লজিক ব্যবহার করায় এটি সর্বোচ্চ ২১ অঙ্কের সংখ্যা (১০¹⁵-এরও অনেক বেশি) কোনো নির্ভুলতা না হারিয়েই রূপান্তর করতে পারে।",
  },
  {
    questionEn: "Why are Bangla numbers 0–99 handled with a lookup table?",
    answerEn:
      "Unlike English, Bangla number names from 0 to 99 are irregular (for example, 21 is একুশ, 45 is পঁয়তাল্লিশ, 79 is উনআশি, and 99 is নিরানব্বই). Using a verified 100-entry lookup table ensures every spelling follows standard Bangladeshi usage.",
    questionBn: "০ থেকে ৯৯ পর্যন্ত বাংলা সংখ্যার জন্য আলাদা তালিকা কেন ব্যবহার করা হয়েছে?",
    answerBn:
      "ইংরেজির মতো বাংলায় ০ থেকে ৯৯ পর্যন্ত সংখ্যার বানান নির্দিষ্ট নিয়মে গঠিত হয় না (যেমন ২১ একুশ, ৪৫ পঁয়তাল্লিশ, ৯৯ নিরানব্বই)। তাই প্রতিটি বানানের নির্ভুলতা নিশ্চিত করতে ১০০টি মানের যাচাইকৃত তালিকা ব্যবহার করা হয়েছে।",
  },
];

export default function NumberToWordsPage() {
  const related = getRelatedTools(SLUG);

  return (
    <>
      <JsonLd
        data={buildWebApplicationSchema({
          name: "Bangla & English Number to Words Converter",
          description:
            "Convert Bangla or English numbers into words with South Asian (Lakh/Crore), International (Million/Billion), and Taka cheque formatting.",
          slug: SLUG,
          applicationCategory: "UtilitiesApplication",
        })}
      />
      <JsonLd data={buildFaqSchema(FAQS)} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Bangla & Text", path: "/#tools" },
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
                  Bangla &amp; Text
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
                Number to Words Converter
              </h1>
              <p className="mt-1 font-bangla text-[15px] text-slate-500 dark:text-slate-400">
                সংখ্যা থেকে কথায় রূপান্তর (বাংলা ও ইংরেজি — চেক, ইনভয়েস ও দলিল)
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-medium text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Lakh / Crore, International &amp; Taka Cheque Mode
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              100% Browser-Side · BigInt Precision
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <NumberToWordsClient />

        <AdSlot slotId="number-to-words-mid" size="banner" />

        {/* Server-Rendered SEO Guide, Scale Table, Worked Examples & FAQs */}
        <article className="mx-auto max-w-4xl space-y-12">
          {/* Numbering System Comparison Table */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              South Asian (Lakh / Crore) vs International Numbering System
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Bangladesh, India, Nepal, and Pakistan group large numbers as{" "}
              <strong className="text-slate-900 dark:text-white">
                3-2-2
              </strong>{" "}
              from the right (e.g., <code className="tabular-nums">1,23,45,678</code>),
              using thousand, lakh (10⁵), and crore (10⁷). International banking
              and global reports group digits in threes (
              <code className="tabular-nums">12,345,678</code>) using million,
              billion, and trillion.
            </p>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-semibold">Power</th>
                    <th className="py-2.5 pr-3 font-semibold">South Asian Digits</th>
                    <th className="py-2.5 pr-3 font-semibold">Bangla</th>
                    <th className="py-2.5 pr-3 font-semibold">English (BD)</th>
                    <th className="py-2.5 font-semibold">International</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {SCALE_TABLE.map((row) => (
                    <tr key={row.power}>
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {row.power}
                      </td>
                      <td className="py-2.5 pr-3 font-medium tabular-nums text-slate-900 dark:text-white">
                        {row.southAsianDigits}
                      </td>
                      <td className="py-2.5 pr-3 font-bangla text-slate-800 dark:text-slate-200">
                        {row.bangla}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">
                        {row.englishSouthAsian}
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-400">
                        {row.englishInternational}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Worked Bangladesh Cheque & Invoice Examples */}
          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Worked Bangladesh cheque &amp; invoice examples
              </h2>
              <ul className="mt-4 space-y-3.5 text-sm">
                {CHEQUE_EXAMPLES.map((ex) => (
                  <li
                    key={ex.amount}
                    className="border-l-2 border-emerald-500 pl-3"
                  >
                    <p className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {ex.amount}
                    </p>
                    <p className="mt-0.5 font-bangla leading-relaxed text-slate-700 dark:text-slate-300">
                      {ex.bangla}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {ex.english}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Tips for writing bank cheques in Bangladesh
              </h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Always end with &ldquo;only&rdquo; or &ldquo;মাত্র&rdquo;:
                  </strong>{" "}
                  Closing the amount line prevents anyone from adding extra
                  words after your written sum.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Match digits and words exactly:
                  </strong>{" "}
                  Banks in Bangladesh check that the figure box (e.g.,{" "}
                  <span className="tabular-nums">1,25,000/-</span>) matches the
                  words line; mismatches can cause cheque dishonor.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Decimals vs Paisa:
                  </strong>{" "}
                  Outside Taka mode, decimals are read digit by digit (e.g.,{" "}
                  <span className="tabular-nums">12.50</span> reads as{" "}
                  <em>twelve point five zero</em>). In Taka mode,{" "}
                  <span className="tabular-nums">.50</span> is read as{" "}
                  <em>fifty Paisa</em>.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Use লক্ষ for formal documents:
                  </strong>{" "}
                  For property deeds, government tenders, and bank drafts, keep
                  the Bangla toggle on <span className="font-bangla">লক্ষ</span>.
                </li>
              </ul>
            </div>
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
            <section>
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
