import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Lock,
} from "lucide-react";
import rawRates from "@/data/rates.json";
import { ratesSchema } from "@/data/rates.schema";
import { siteConfig } from "@/config/site";
import { getRelatedTools, getToolBySlug } from "@/config/tools";
import { BdGovPensionCalculatorClient } from "@/components/calculators/BdGovPensionCalculatorClient";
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

const SLUG = "bd-govt-pension-calculator";
const pensionConfig = ratesSchema.parse(rawRates).govtPensionBd;
const tool = getToolBySlug(SLUG)!;

export const metadata: Metadata = {
  title: "Bangladesh Govt Employee Pension & Retirement Calculator (BD)",
  description:
    "Calculate Bangladesh government monthly pension, 50% gratuity, 18-month PRL lump grant & BKKB welfare benefits using official Finance Division rules.",
  alternates: { canonical: `/${SLUG}` },
  openGraph: {
    title: "Bangladesh Govt Employee Pension & Retirement Calculator",
    description:
      "Estimate monthly pension, mandatory 50% gratuity, 18-month earned leave lump grant & BKKB welfare grants with official Finance Division circular references.",
    url: `${siteConfig.url}/${SLUG}`,
    type: "website",
  },
  twitter: {
    title: "Bangladesh Govt Employee Pension & Retirement Calculator",
    description:
      "Official Finance Division rule-based pension, gratuity, PRL lump grant & BKKB calculator for Bangladesh civil servants.",
  },
};

const FAQS: FaqItem[] = [
  {
    questionEn:
      "Are Retirement Gratuity and 50% Lump-Sum Pension Commutation separate payouts in Bangladesh?",
    answerEn:
      "No. Since July 1, 2017 (Finance Division Memo 07.00.0000.171.13.012.16-05), 100% pension surrender was abolished. Retiring civil servants mandatorily surrender 50% of their Gross Pension to receive One-Time Gratuity (Surrendered 50% × 230/245/260/265 per Taka), and draw the remaining 50% as Monthly Net Pension. Treating them as one item prevents double-counting.",
    questionBn:
      "বাংলাদেশ সরকারি চাকরিতে এককালীন আনুতোষিক (গ্র্যাচুইটি) ও ৫০% পেনশন সমর্পণ কি আলাদা টাকা?",
    answerBn:
      "না। ১ জুলাই ২০১৭ থেকে ১০০% পেনশন সমর্পণ বাতিল করা হয়েছে। মোট পেনশনের ৫০% বাধ্যতামূলক সমর্পণ করেই এককালীন আনুতোষিক (সমর্পিত ৫০% × ২৩০/২৪৫/২৬০/২৬৫) দেওয়া হয় এবং বাকি ৫০% মাসিক নিট পেনশন হিসেবে প্রদেয়। তাই দুটি একই খাত।",
  },
  {
    questionEn:
      "How is the 18-month PRL Lump Grant (Earned Leave Encashment) calculated?",
    answerEn:
      "An eligible government employee can encash up to 18 months (540 days) of accumulated Earned Leave on Average Pay (LAP) at their last drawn basic salary (excluding allowances). Two days of Half-Average Pay leave (LHAP) convert into 1 day of LAP. Normally, 12 months (360 days) of PRL are reserved first, and up to 18 remaining months are paid tax-free as Lump Grant.",
    questionBn:
      "১৮ মাসের লাম্প গ্রান্ট (অর্জিত ছুটি নগদায়ন) কীভাবে হিসাব করা হয়?",
    answerBn:
      "অবসরের সময় জমানো গড় বেতনের অর্জিত ছুটি (২ দিন অর্ধ-গড় ছুটি = ১ দিন গড় ছুটি) থেকে সাধারণত ১২ মাসের পিআরএল বাদ দিয়ে অবশিষ্ট সর্বোচ্চ ১৮ মাসের (৫৪০ দিন) সর্বশেষ মূল বেতনের সমপরিমাণ অর্থ করমুক্ত লাম্প গ্রান্ট হিসেবে পাওয়া যায়।",
  },
  {
    questionEn:
      "What is the minimum monthly net pension in Bangladesh after July 2026?",
    answerEn:
      "Under the Service (Pay and Allowances) Order, 2026 (effective July 1, 2026), the minimum monthly net pension was increased to ৳10,000 per month (up from the legacy 2015 Pay Scale floor of ৳3,000). The calculator automatically applies the relevant floor based on the retirement date you enter.",
    questionBn:
      "জুলাই ২০২৬ থেকে বাংলাদেশে ন্যূনতম মাসিক নিট পেনশন কত?",
    answerBn:
      "চাকরি (বেতন ও ভাতাদি) আদেশ, ২০২৬ (১ জুলাই ২০২৬ থেকে কার্যকর) অনুযায়ী ন্যূনতম মাসিক নিট পেনশন ১০,০০০ টাকা নির্ধারণ করা হয়েছে (পূর্বের ২০১৫ পে-স্কেলে যা ৩,০০০ টাকা ছিল)। অবসরের তারিখ অনুযায়ী ক্যালকুলেটর স্বয়ংক্রিয়ভাবে প্রযোজ্য সীমা ব্যবহার করে।",
  },
  {
    questionEn:
      "Do normal retirees receive BKKB Group Insurance and Monthly Welfare Allowance?",
    answerEn:
      "No. Under Bangladesh Employees Welfare Board (BKKB) rules (revised effective August 19, 2025), the ৳3,00,000 Group Insurance grant and ৳50,000 Burial Grant are paid only if an employee dies while in service or on PRL. The ৳3,000/month Welfare Grant applies only on permanent medical disability retirement or death (in service or within 10 years post-retirement). Therefore, these are kept strictly conditional and excluded from normal retirement cash totals.",
    questionBn:
      "স্বাভাবিক অবসরে কি বিকেকেবি যৌথবীমা ও মাসিক কল্যাণ অনুদান পাওয়া যায়?",
    answerBn:
      "না। ১৯ আগস্ট ২০২৫ থেকে সংশোধিত বিকেকেবি বিধি অনুযায়ী ৩ লক্ষ টাকার যৌথবীমা ও ৫০ হাজার টাকার দাফন অনুদান কেবল চাকরিরত বা পিআরএলে মৃত্যু হলে প্রযোজ্য। মাসিক ৩,০০০ টাকা কল্যাণ অনুদান কেবল স্থায়ী অক্ষমতা বা মৃত্যুতে (চাকরিরত বা অবসরের ১০ বছরের মধ্যে) প্রযোজ্য।",
  },
  {
    questionEn:
      "How do extra months of qualifying service affect the pension rate?",
    answerEn:
      "Under Bangladesh Civil Service pension rules, a fraction of a year equal to 6 months or more is rounded up to the next full year of qualifying service, while less than 6 months is dropped. For example, 19 years and 6 months counts as 20 years (72% pension rate and ৳230 gratuity multiplier).",
    questionBn:
      "চাকরিকালের অতিরিক্ত মাস পেনশনের হারে কীভাবে প্রভাব ফেলে?",
    answerBn:
      "পেনশন বিধি অনুযায়ী চাকরিকালের ভগ্নাংশ ৬ মাস বা তার বেশি হলে তা পরবর্তী পূর্ণ বছর হিসেবে গণ্য হয় এবং ৬ মাসের কম হলে বাদ পড়ে। যেমন ১৯ বছর ৬ মাস চাকরি করলে তা ২০ বছর (৭২% পেনশন ও ২৩০ টাকা আনুতোষিক হার) হিসেবে হিসাব হয়।",
  },
];

export default function BdGovPensionCalculatorPage() {
  const related = getRelatedTools(SLUG);

  return (
    <>
      <JsonLd
        data={buildWebApplicationSchema({
          name: "Bangladesh Government Employee Pension & Retirement Calculator",
          description:
            "Calculate monthly pension, 50% gratuity, 18-month PRL lump grant, and conditional BKKB welfare benefits under official Bangladesh Finance Division rules.",
          slug: SLUG,
          applicationCategory: "FinanceApplication",
        })}
      />
      <JsonLd data={buildFaqSchema(FAQS)} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Finance & Banking", path: "/#tools" },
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
                  Finance &amp; Banking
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
                Bangladesh Govt Pension &amp; Retirement Calculator
              </h1>
              <p className="mt-1 font-bangla text-[15px] text-slate-500 dark:text-slate-400">
                বাংলাদেশ সরকারি চাকরিজীবী পেনশন, আনুতোষিক, লাম্প গ্রান্ট ও অবসর সুবিধা ক্যালকুলেটর
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-medium text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Finance Division, MOPA &amp; BKKB Rules · Verified{" "}
              {pensionConfig.lastUpdated}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              100% Browser-Side · Zero Data Stored
            </span>
            <a
              href={pensionConfig.officialSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-1 font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400"
            >
              Source: Finance Division (mof.gov.bd)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <BdGovPensionCalculatorClient config={pensionConfig} />

        <AdSlot slotId="bd-govt-pension-mid" size="banner" />

        {/* Server-Rendered Official Tables, Worked Example, Circular Audit Log & FAQs */}
        <article className="mx-auto max-w-4xl space-y-12">
          {/* Official Pension Rate & Gratuity Multiplier Tables */}
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  Official Pension Rate Table (5–25+ Years)
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Finance Division Memo No. 07.00.0000.171.13.006.15-81 (14 Oct
                  2015)
                </p>
              </div>
              <div className="max-h-[420px] overflow-y-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <tr>
                      <th scope="col" className="px-5 py-2.5 font-semibold">
                        Qualifying Service
                      </th>
                      <th scope="col" className="px-5 py-2.5 font-semibold">
                        Gross Pension (% of Basic)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pensionConfig.pensionRateTable.map((row) => (
                      <tr
                        key={row.years}
                        className="text-slate-700 dark:text-slate-300"
                      >
                        <th
                          scope="row"
                          className="px-5 py-2 font-medium tabular-nums text-slate-900 dark:text-white"
                        >
                          {row.years === 25
                            ? "25 years and above"
                            : `${row.years} years`}
                        </th>
                        <td className="px-5 py-2 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {row.ratePercent}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-6">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-100 p-5 dark:border-slate-800">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                    Gratuity / Commutation Multiplier Table
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Rate per ৳1 of mandatory 50% surrendered monthly pension
                  </p>
                </div>
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                    <tr>
                      <th scope="col" className="px-5 py-2.5 font-semibold">
                        Service Bracket
                      </th>
                      <th scope="col" className="px-5 py-2.5 font-semibold">
                        Rate / ৳1
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pensionConfig.gratuityMultipliers.map((g) => (
                      <tr
                        key={g.minYears}
                        className="text-slate-700 dark:text-slate-300"
                      >
                        <th
                          scope="row"
                          className="px-5 py-3 font-medium text-slate-900 dark:text-white"
                        >
                          {g.labelEn}
                          <span className="block font-bangla text-[11px] font-normal text-slate-500">
                            {g.labelBn}
                          </span>
                        </th>
                        <td className="px-5 py-3 font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          ৳{g.ratePerTaka}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Worked Example (25 Yrs · ৳45,000 Basic)
                </h2>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  <li className="border-l-2 border-emerald-500 pl-3 tabular-nums">
                    <strong className="text-slate-900 dark:text-white">
                      Gross Pension (90%):
                    </strong>{" "}
                    ৳45,000 × 90% = ৳40,500
                  </li>
                  <li className="border-l-2 border-emerald-500 pl-3 tabular-nums">
                    <strong className="text-slate-900 dark:text-white">
                      One-Time Gratuity (50% × 230):
                    </strong>{" "}
                    ৳20,250 × 230 ={" "}
                    <strong className="text-slate-900 dark:text-white">
                      ৳46,57,500
                    </strong>
                  </li>
                  <li className="border-l-2 border-sky-500 pl-3 tabular-nums">
                    <strong className="text-slate-900 dark:text-white">
                      18-Month PRL Lump Grant:
                    </strong>{" "}
                    ৳45,000 × 18 ={" "}
                    <strong className="text-slate-900 dark:text-white">
                      ৳8,10,000
                    </strong>
                  </li>
                  <li className="border-l-2 border-indigo-500 pl-3 tabular-nums">
                    <strong className="text-slate-900 dark:text-white">
                      Monthly Pension (&lt;65 yrs):
                    </strong>{" "}
                    ৳20,250 Net + ৳1,500 Medical ={" "}
                    <strong className="text-slate-900 dark:text-white">
                      ৳21,750/month
                    </strong>{" "}
                    (+ ৳44,550/yr Festival &amp; Nababarsha bonuses)
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* Official Circulars, Effective Dates & Verification Table */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Official Circular References, Effective Dates &amp; Verification
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Every rate and threshold used in this calculator is sourced from
              published Bangladesh government circulars and stored in a
              schema-validated configuration for transparent auditing and rapid
              updates when new gazettes are issued.
            </p>
            <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[13px]">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Rule / Benefit
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Circular / Authority
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Effective
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Verified
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pensionConfig.references.map((ref) => (
                      <tr
                        key={ref.id}
                        className="text-slate-700 dark:text-slate-300"
                      >
                        <th
                          scope="row"
                          className="px-4 py-3 font-semibold text-slate-900 dark:text-white"
                        >
                          {ref.titleEn}
                          <span className="mt-0.5 block font-bangla text-xs font-normal text-slate-500">
                            {ref.titleBn}
                          </span>
                        </th>
                        <td className="px-4 py-3">
                          <a
                            href={ref.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            {ref.circularRef}
                            <ExternalLink
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                          <span className="block text-xs text-slate-500">
                            {ref.authority}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums">
                          {ref.effectiveDate}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-slate-500">
                          {ref.lastVerified}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
