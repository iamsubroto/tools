"use client";

import { useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Info,
  Link2,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { GovtPensionBdConfig } from "@/data/rates.schema";
import {
  calculateBdGovPension,
  type BenefitEligibilityStatus,
  type RetirementBenefitLineItem,
  type RetirementType,
} from "@/lib/calculators/bdGovPension";
import {
  formatBDT,
  formatBDTInWords,
  formatSouthAsianNumber,
  toBanglaDigits,
} from "@/lib/formatters";
import { useLanguage } from "@/i18n/LanguageContext";

interface Props {
  config: GovtPensionBdConfig;
}

const DEFAULT_BASIC = 45_000;
const DEFAULT_YEARS = 25;
const DEFAULT_MONTHS = 0;
const DEFAULT_DATE = "2026-12-31";
const DEFAULT_LAP_DAYS = 900;
const DEFAULT_AGE = 60;

const card =
  "rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900";
const ghostBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const RETIREMENT_TYPES: Array<{
  value: RetirementType;
  labelEn: string;
  labelBn: string;
  hintEn: string;
  hintBn: string;
}> = [
  {
    value: "superannuation",
    labelEn: "Normal / Superannuation (PRL)",
    labelBn: "স্বাভাবিক অবসর (PRL — ৫৯/৬০ বছর)",
    hintEn: "Age 59 general (60 Freedom Fighter), min 5 yrs service",
    hintBn: "সাধারণ ৫৯ বছর (মুক্তিযোদ্ধা ৬০ বছর), ন্যূনতম ৫ বছর চাকরি",
  },
  {
    value: "voluntary",
    labelEn: "Voluntary / Optional Retirement",
    labelBn: "স্বেচ্ছায় অবসর (ন্যূনতম ২৫ বছর)",
    hintEn: "Requires 25+ qualifying years (Public Servants Retirement Act Sec. 9)",
    hintBn: "স্বেচ্ছায় অবসরের জন্য ন্যূনতম ২৫ বছর চাকরি পূর্ণ হতে হবে",
  },
  {
    value: "invalid",
    labelEn: "Invalid / Medical Disability",
    labelBn: "অক্ষমতাজনিত (মেডিকেল বোর্ড) অবসর",
    hintEn: "Medical board certified permanent incapacity; min 5 yrs + BKKB welfare",
    hintBn: "স্থায়ী অক্ষমতা সনদে ন্যূনতম ৫ বছর চাকরি + বিকেকেবি কল্যাণ অনুদান",
  },
  {
    value: "deathInService",
    labelEn: "Death in Service (Family Pension)",
    labelBn: "চাকরিরত অবস্থায় মৃত্যু (পারিবারিক পেনশন)",
    hintEn: "Family pension (5+ yrs), full leave grant + BKKB Group Insurance & Burial",
    hintBn: "পারিবারিক পেনশন (৫+ বছর), ছুটি নগদায়ন ও বিকেকেবি যৌথবীমা/দাফন অনুদান",
  },
  {
    value: "compulsory",
    labelEn: "Compulsory Retirement",
    labelBn: "বাধ্যতামূলক অবসর",
    hintEn: "Lump grant generally barred in punitive compulsory retirement",
    hintBn: "শাস্তিমূলক বাধ্যতামূলক অবসরে সাধারণত ১৮ মাসের লাম্প গ্রান্ট প্রাপ্য নয়",
  },
  {
    value: "postAbolition",
    labelEn: "Post Abolition / Retrenchment",
    labelBn: "পদ বিলুপ্তিজনিত ছাঁটাই (Compensation)",
    hintEn: "Compensation pension applies from 5+ qualifying years",
    hintBn: "পদ বিলুপ্তির ক্ষেত্রে ৫+ বছর চাকরিকালে পেনশন প্রযোজ্য",
  },
];

function parseWholeNumber(raw: string, max: number): number {
  const digits = raw
    .replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))
    .replace(/[^\d]/g, "");
  if (!digits) return 0;
  const n = Number.parseInt(digits, 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
}

export function BdGovPensionCalculatorClient({ config }: Props) {
  const { locale } = useLanguage();
  const isBn = locale === "bn";
  const t = (en: string, bn: string) => (isBn ? bn : en);
  const fmt = (v: number) => formatBDT(v, { decimals: 0, locale });
  const numStr = (v: number | string) =>
    isBn ? toBanglaDigits(v) : String(v);

  const basicId = useId();
  const yearsId = useId();
  const monthsId = useId();
  const typeId = useId();
  const dateId = useId();
  const lapId = useId();
  const lhapId = useId();
  const prlSwitchId = useId();
  const prlMonthsId = useId();
  const ageId = useId();
  const duesId = useId();
  const bkkbSwitchId = useId();

  const [lastBasicSalary, setLastBasicSalary] = useState<number>(DEFAULT_BASIC);
  const [serviceYears, setServiceYears] = useState<number>(DEFAULT_YEARS);
  const [serviceMonths, setServiceMonths] = useState<number>(DEFAULT_MONTHS);
  const [retirementType, setRetirementType] =
    useState<RetirementType>("superannuation");
  const [retirementDate, setRetirementDate] = useState<string>(DEFAULT_DATE);
  const [earnedLeaveLapDays, setEarnedLeaveLapDays] =
    useState<number>(DEFAULT_LAP_DAYS);
  const [earnedLeaveLhapDays, setEarnedLeaveLhapDays] = useState<number>(0);
  const [deductPrlFromLeave, setDeductPrlFromLeave] = useState<boolean>(true);
  const [prlMonths, setPrlMonths] = useState<number>(12);
  const [retireeAge, setRetireeAge] = useState<number>(DEFAULT_AGE);
  const [isBkkbEnlisted, setIsBkkbEnlisted] = useState<boolean>(true);
  const [govDuesDeduction, setGovDuesDeduction] = useState<number>(0);
  const [copied, setCopied] = useState<"summary" | "link" | null>(null);

  const result = useMemo(
    () =>
      calculateBdGovPension({
        lastBasicSalary,
        serviceYears,
        serviceMonths,
        retirementType,
        retirementDate,
        earnedLeaveLapDays,
        earnedLeaveLhapDays,
        deductPrlFromLeave,
        prlMonths,
        retireeAge,
        isBkkbEnlisted,
        govDuesDeduction,
        config,
      }),
    [
      lastBasicSalary,
      serviceYears,
      serviceMonths,
      retirementType,
      retirementDate,
      earnedLeaveLapDays,
      earnedLeaveLhapDays,
      deductPrlFromLeave,
      prlMonths,
      retireeAge,
      isBkkbEnlisted,
      govDuesDeduction,
      config,
    ]
  );

  const refMap = useMemo(
    () => new Map(config.references.map((r) => [r.id, r])),
    [config.references]
  );

  const flashCopied = (kind: "summary" | "link") => {
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const handleReset = () => {
    setLastBasicSalary(DEFAULT_BASIC);
    setServiceYears(DEFAULT_YEARS);
    setServiceMonths(DEFAULT_MONTHS);
    setRetirementType("superannuation");
    setRetirementDate(DEFAULT_DATE);
    setEarnedLeaveLapDays(DEFAULT_LAP_DAYS);
    setEarnedLeaveLhapDays(0);
    setDeductPrlFromLeave(true);
    setPrlMonths(12);
    setRetireeAge(DEFAULT_AGE);
    setIsBkkbEnlisted(true);
    setGovDuesDeduction(0);
  };

  const handleCopySummary = async () => {
    const typeObj = RETIREMENT_TYPES.find((r) => r.value === retirementType);
    const lines = [
      t(
        "Bangladesh Govt Employee Retirement & Pension Estimate — Tools BD",
        "সরকারি চাকরিজীবী পেনশন ও অবসর সুবিধা হিসাব — Tools BD"
      ),
      `${t("Retirement Type", "অবসরের ধরন")}: ${typeObj ? t(typeObj.labelEn, typeObj.labelBn) : retirementType}`,
      `${t("Last Basic Salary", "সর্বশেষ মূল বেতন")}: ${fmt(result.inputs.lastBasicSalary)}`,
      `${t("Qualifying Service", "পেনশনযোগ্য চাকরিকাল")}: ${numStr(result.inputs.effectiveQualifyingYears)} ${t("years", "বছর")} (${numStr(result.pension.pensionRatePercent)}%)`,
      `${t("Effective Date", "কার্যকর তারিখ")}: ${result.inputs.retirementDate}`,
      "",
      t("[Estimated One-Time Retirement Payouts]", "[আনুমানিক এককালীন অবসর সুবিধা]"),
      `- ${t("Retirement Gratuity (50% Commutation)", "এককালীন আনুতোষিক (৫০% সমর্পণ)")}: ${fmt(result.pension.retirementGratuity)}`,
      `- ${t("Lump Grant (Earned Leave Encashment)", "লাম্প গ্রান্ট (অর্জিত ছুটি নগদায়ন)")}: ${fmt(result.leaveEncashment.lumpGrantAmount)} (${numStr(result.leaveEncashment.encashableMonths)} ${t("mo", "মাস")})`,
      ...(result.bkkb.groupInsuranceEligibleNow
        ? [`- ${t("BKKB Group Insurance", "বিকেকেবি যৌথবীমা")}: ${fmt(result.bkkb.groupInsuranceAmount)}`]
        : []),
      ...(result.bkkb.burialGrantEligibleNow
        ? [`- ${t("BKKB Burial Grant", "বিকেকেবি দাফন অনুদান")}: ${fmt(result.bkkb.burialGrantAmount)}`]
        : []),
      ...(result.totals.deductionsTotal > 0
        ? [`- ${t("Less Government Dues", "বাদ সরকারি পাওনা")}: -${fmt(result.totals.deductionsTotal)}`]
        : []),
      `${t("Estimated Net One-Time Cash Payable", "আনুমানিক নিট এককালীন প্রাপ্য")}: ${fmt(result.totals.netOneTimePayable)}`,
      "",
      t("[Expected Monthly Recurring Pension]", "[আনুমানিক মাসিক নিয়মিত পেনশন]"),
      `- ${t("Monthly Net Pension (50%)", "মাসিক নিট পেনশন (৫০%)")}: ${fmt(result.pension.monthlyNetPension)}`,
      `- ${t("Monthly Medical Allowance", "মাসিক চিকিৎসা ভাতা")}: ${fmt(result.monthlyAllowances.medicalAllowance)}`,
      `${t("Total Monthly Pension", "মোট মাসিক পেনশন")}: ${fmt(result.totals.expectedMonthlyPensionTotal)} / ${t("month", "মাস")}`,
      `${t("Annual Recurring Bonuses (2x Festival + 20% Nababarsha)", "বার্ষিক উৎসব ও নববর্ষ ভাতা")}: ${fmt(result.totals.expectedAnnualBonusesTotal)} / ${t("year", "বছর")}`,
      "",
      t(
        "Note: Informational estimate based on Finance Division, MOPA & BKKB circulars; final entitlement is determined by CAFO / administrative authority.",
        "দ্রষ্টব্য: এটি অর্থ বিভাগ, জনপ্রশাসন মন্ত্রণালয় ও বিকেকেবি প্রজ্ঞাপনভিত্তিক আনুমানিক হিসাব; চূড়ান্ত প্রাপ্যতা সিএএফও ও সংশ্লিষ্ট কর্তৃপক্ষ নির্ধারণ করবে।"
      ),
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      flashCopied("summary");
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("basic", String(lastBasicSalary));
      url.searchParams.set("years", String(serviceYears));
      url.searchParams.set("type", retirementType);
      url.searchParams.set("date", retirementDate);
      await navigator.clipboard.writeText(url.toString());
      flashCopied("link");
    } catch {
      // Ignore clipboard failure
    }
  };

  const renderStatusBadge = (status: BenefitEligibilityStatus) => {
    const styles: Record<BenefitEligibilityStatus, string> = {
      eligible:
        "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
      conditional:
        "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
      ineligible:
        "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20",
      optional:
        "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    };
    const labels: Record<BenefitEligibilityStatus, { en: string; bn: string }> =
      {
        eligible: { en: "Eligible", bn: "প্রাপ্য" },
        conditional: { en: "Conditional", bn: "শর্তসাপেক্ষ" },
        ineligible: { en: "Not Eligible", bn: "অযোগ্য" },
        optional: { en: "Optional", bn: "ঐচ্ছিক" },
      };
    return (
      <span
        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${styles[status]}`}
      >
        {t(labels[status].en, labels[status].bn)}
      </span>
    );
  };

  const oneTimeItems = result.benefitItems.filter(
    (i) => i.category === "one_time"
  );
  const monthlyItems = result.benefitItems.filter(
    (i) => i.category === "monthly"
  );
  const annualItems = result.benefitItems.filter(
    (i) => i.category === "annual"
  );
  const conditionalItems = result.benefitItems.filter(
    (i) => i.category === "conditional"
  );
  const deductionItems = result.benefitItems.filter(
    (i) => i.category === "deduction"
  );

  // Allocation bar shares for Gross One-Time Payout
  const grossOneTime = result.totals.grossOneTimeTotal;
  const gratuityShare =
    grossOneTime > 0
      ? (result.pension.retirementGratuity / grossOneTime) * 100
      : 0;
  const lumpShare =
    grossOneTime > 0
      ? (result.leaveEncashment.lumpGrantAmount / grossOneTime) * 100
      : 0;
  const bkkbOneTimeShare =
    grossOneTime > 0
      ? ((result.bkkb.groupInsuranceAmount + result.bkkb.burialGrantAmount) /
          grossOneTime) *
        100
      : 0;

  const renderLineItemCard = (item: RetirementBenefitLineItem) => {
    const ref = refMap.get(item.referenceId);
    const isDeduction = item.category === "deduction";
    return (
      <div
        key={item.id}
        className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t(item.titleEn, item.titleBn)}
              </h3>
              {renderStatusBadge(item.status)}
            </div>
            <p className="mt-1.5 font-mono text-xs text-slate-600 dark:text-slate-300">
              {t(item.formulaEn, item.formulaBn)}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t(item.noteEn, item.noteBn)}
            </p>
            {ref && (
              <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
                <a
                  href={ref.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400"
                >
                  {ref.circularRef} · {t("Eff.", "কার্যকর")} {ref.effectiveDate}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </p>
            )}
          </div>

          <div className="shrink-0 text-right">
            <p
              className={`text-lg font-extrabold tabular-nums ${
                isDeduction
                  ? "text-rose-600 dark:text-rose-400"
                  : item.amount > 0
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-400 dark:text-slate-500"
              }`}
            >
              {isDeduction && item.amount > 0 ? "−" : ""}
              {fmt(item.amount)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {t(item.unitLabelEn, item.unitLabelBn)}
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:items-start">
      {/* Input Panel */}
      <aside className="lg:sticky lg:top-24">
        <div className={`${card} p-5 sm:p-6`}>
          <div className="space-y-4">
            {/* Last Basic Salary */}
            <div>
              <label
                htmlFor={basicId}
                className="flex items-baseline justify-between gap-2 text-sm font-semibold text-slate-900 dark:text-white"
              >
                <span>{t("Last Basic Salary (BDT)", "সর্বশেষ মূল বেতন (টাকা)")}</span>
                <span className="font-bangla text-xs font-normal text-slate-400">
                  {isBn ? "Basic Pay" : "মূল বেতন"}
                </span>
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-400">
                  ৳
                </span>
                <input
                  id={basicId}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={
                    lastBasicSalary > 0
                      ? formatSouthAsianNumber(lastBasicSalary)
                      : ""
                  }
                  onChange={(e) =>
                    setLastBasicSalary(parseWholeNumber(e.target.value, 500_000))
                  }
                  placeholder="45,000"
                  className="h-13 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-xl font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <p className="mt-1 min-h-[1.1rem] text-xs text-slate-500 dark:text-slate-400">
                {lastBasicSalary > 0
                  ? formatBDTInWords(lastBasicSalary, locale)
                  : t(
                      "Enter basic salary only (exclude house rent/medical allowances)",
                      "শুধুমাত্র মূল বেতন লিখুন (বাড়ি ভাড়া বা অন্যান্য ভাতা বাদে)"
                    )}
              </p>
            </div>

            {/* Qualifying Service Years + Months */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={yearsId}
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {t("Qualifying Service (Years)", "পেনশনযোগ্য চাকরিকাল (বছর)")}
                </label>
                <input
                  id={yearsId}
                  type="text"
                  inputMode="numeric"
                  value={serviceYears === 0 ? "" : String(serviceYears)}
                  onChange={(e) =>
                    setServiceYears(parseWholeNumber(e.target.value, 50))
                  }
                  placeholder="25"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor={monthsId}
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {t("Extra Months (0–11)", "অতিরিক্ত মাস (০–১১)")}
                </label>
                <input
                  id={monthsId}
                  type="text"
                  inputMode="numeric"
                  value={serviceMonths === 0 ? "" : String(serviceMonths)}
                  onChange={(e) =>
                    setServiceMonths(parseWholeNumber(e.target.value, 11))
                  }
                  placeholder="0"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
            <p className="-mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              {result.inputs.roundedUpFromMonths
                ? t(
                    `6+ extra months rounded up → ${result.inputs.effectiveQualifyingYears} effective qualifying years (${result.pension.pensionRatePercent}%).`,
                    `৬+ অতিরিক্ত মাস পূর্ণ বছর গণ্য → কার্যকর ${toBanglaDigits(result.inputs.effectiveQualifyingYears)} বছর (${toBanglaDigits(result.pension.pensionRatePercent)}%)।`
                  )
                : t(
                    `Effective qualifying service: ${result.inputs.effectiveQualifyingYears} yrs (5–25+ yr scale; 6+ months rounds up).`,
                    `কার্যকর পেনশনযোগ্য চাকরিকাল: ${toBanglaDigits(result.inputs.effectiveQualifyingYears)} বছর (৬+ মাস হলে ১ বছর যোগ হয়)।`
                  )}
            </p>

            {/* Retirement Type */}
            <div>
              <label
                htmlFor={typeId}
                className="text-sm font-semibold text-slate-900 dark:text-white"
              >
                {t("Retirement / Exit Type", "অবসরের ধরন")}
              </label>
              <select
                id={typeId}
                value={retirementType}
                onChange={(e) =>
                  setRetirementType(e.target.value as RetirementType)
                }
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {RETIREMENT_TYPES.map((rt) => (
                  <option key={rt.value} value={rt.value}>
                    {t(rt.labelEn, rt.labelBn)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {(() => {
                  const found = RETIREMENT_TYPES.find(
                    (r) => r.value === retirementType
                  );
                  return found ? t(found.hintEn, found.hintBn) : "";
                })()}
              </p>
            </div>

            {/* Retirement Date & Retiree Age */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={dateId}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {t("Retirement / Event Date", "অবসর / কার্যকর তারিখ")}
                </label>
                <input
                  id={dateId}
                  type="date"
                  value={retirementDate}
                  onChange={(e) => setRetirementDate(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor={ageId}
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {t("Age at Pension Start", "পেনশন শুরুর বয়স")}
                </label>
                <input
                  id={ageId}
                  type="text"
                  inputMode="numeric"
                  value={retireeAge === 0 ? "" : String(retireeAge)}
                  onChange={(e) =>
                    setRetireeAge(parseWholeNumber(e.target.value, 100))
                  }
                  placeholder="60"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  {retireeAge >= 65
                    ? t("65+ → ৳2,500/mo medical", "৬৫+ → ৳২,৫০০ চিকিৎসা ভাতা")
                    : t("<65 → ৳1,500/mo medical", "<৬৫ → ৳১,৫০০ চিকিৎসা ভাতা")}
                </p>
              </div>
            </div>

            {/* Accumulated Earned Leave */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t(
                  "Accumulated Earned Leave (Lump Grant)",
                  "জমাকৃত অর্জিত ছুটি (লাম্প গ্রান্ট)"
                )}
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={lapId}
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {t("Full-Pay Leave (Days)", "গড় বেতনের ছুটি (দিন)")}
                  </label>
                  <input
                    id={lapId}
                    type="text"
                    inputMode="numeric"
                    value={
                      earnedLeaveLapDays === 0 ? "" : String(earnedLeaveLapDays)
                    }
                    onChange={(e) =>
                      setEarnedLeaveLapDays(
                        parseWholeNumber(e.target.value, 3000)
                      )
                    }
                    placeholder="900"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor={lhapId}
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {t("Half-Pay Leave (Optional)", "অর্ধ-গড় ছুটি (ঐচ্ছিক)")}
                  </label>
                  <input
                    id={lhapId}
                    type="text"
                    inputMode="numeric"
                    value={
                      earnedLeaveLhapDays === 0
                        ? ""
                        : String(earnedLeaveLhapDays)
                    }
                    onChange={(e) =>
                      setEarnedLeaveLhapDays(
                        parseWholeNumber(e.target.value, 3000)
                      )
                    }
                    placeholder="0"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  "2 days Half-Pay = 1 day Full-Pay (BSR Part-1). Max encashment: 18 months (540 days).",
                  "২ দিন অর্ধ-গড় ছুটি = ১ দিন গড় বেতনের ছুটি। সর্বোচ্চ নগদায়ন: ১৮ মাস (৫৪০ দিন)।"
                )}
              </p>

              {retirementType !== "deathInService" && (
                <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p
                        id={prlSwitchId}
                        className="text-xs font-semibold text-slate-900 dark:text-white"
                      >
                        {t(
                          "Deduct PRL from entered leave balance",
                          "জমাকৃত ছুটি থেকে পিআরএল (PRL) বাদ দিন"
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {t(
                          "Turn off if your entered days are already net of 12-month PRL",
                          "প্রদত্ত ছুটি আগেই পিআরএল বাদ দিয়ে হিসাব করা থাকলে বন্ধ করুন"
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={deductPrlFromLeave}
                      aria-labelledby={prlSwitchId}
                      onClick={() => setDeductPrlFromLeave((v) => !v)}
                      className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        deductPrlFromLeave
                          ? "bg-emerald-600"
                          : "bg-slate-300 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                          deductPrlFromLeave
                            ? "translate-x-[22px]"
                            : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>

                  {deductPrlFromLeave && (
                    <div className="mt-2.5 flex items-center justify-between gap-3">
                      <label
                        htmlFor={prlMonthsId}
                        className="text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        {t("PRL Months (0–12)", "পিআরএল মেয়াদ (০–১২ মাস)")}
                      </label>
                      <input
                        id={prlMonthsId}
                        type="text"
                        inputMode="numeric"
                        value={prlMonths === 0 ? "" : String(prlMonths)}
                        onChange={(e) =>
                          setPrlMonths(parseWholeNumber(e.target.value, 12))
                        }
                        className="h-9 w-20 rounded-lg border border-slate-300 bg-white px-2.5 text-right text-sm font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Optional Dues & BKKB */}
            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div>
                <label
                  htmlFor={duesId}
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {t(
                    "Recoverable Govt Dues / Advances (Optional Deduction)",
                    "সরকারি পাওনা / ঋণ কর্তন (ঐচ্ছিক)"
                  )}
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-semibold text-slate-400">
                    ৳
                  </span>
                  <input
                    id={duesId}
                    type="text"
                    inputMode="numeric"
                    value={
                      govDuesDeduction > 0
                        ? formatSouthAsianNumber(govDuesDeduction)
                        : ""
                    }
                    onChange={(e) =>
                      setGovDuesDeduction(
                        parseWholeNumber(e.target.value, 500_000_000)
                      )
                    }
                    placeholder="0"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3.5 text-base font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-start justify-between gap-3 pt-1">
                <div>
                  <p
                    id={bkkbSwitchId}
                    className="text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {t(
                      "Enrolled in BKKB Welfare & Group Insurance",
                      "বিকেকেবি (BKKB) কল্যাণ ও যৌথবীমা অন্তর্ভুক্ত"
                    )}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {t(
                      "Applies to revenue-sector civil servants & enlisted autonomous bodies",
                      "রাজস্ব খাতভুক্ত সরকারি ও তালিকাভুক্ত স্বায়ত্তশাসিত কর্মচারী"
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isBkkbEnlisted}
                  aria-labelledby={bkkbSwitchId}
                  onClick={() => setIsBkkbEnlisted((v) => !v)}
                  className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    isBkkbEnlisted
                      ? "bg-emerald-600"
                      : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      isBkkbEnlisted ? "translate-x-[22px]" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-5 grid grid-cols-2 gap-2 print:hidden">
            <button
              type="button"
              onClick={handleCopySummary}
              className={ghostBtn}
            >
              {copied === "summary" ? (
                <Check
                  className="h-4 w-4 text-emerald-600"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copied === "summary"
                ? t("Copied", "কপি হয়েছে")
                : t("Copy report", "রিপোর্ট কপি")}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className={ghostBtn}
            >
              {copied === "link" ? (
                <Check
                  className="h-4 w-4 text-emerald-600"
                  aria-hidden="true"
                />
              ) : (
                <Link2 className="h-4 w-4" aria-hidden="true" />
              )}
              {copied === "link"
                ? t("Link copied", "লিংক কপি")
                : t("Share link", "লিংক শেয়ার")}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className={ghostBtn}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              {t("Print report", "রিপোর্ট প্রিন্ট")}
            </button>
            <button type="button" onClick={handleReset} className={ghostBtn}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t("Reset", "রিসেট")}
            </button>
          </div>
        </div>
      </aside>

      {/* Results Panel */}
      <section aria-live="polite" className="min-w-0 space-y-6">
        {/* Dual Hero Summary: One-Time Payout vs Monthly Recurring Pension */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {/* Card 1: One-Time Retirement Payout */}
          <article
            className={`${card} border-emerald-500/50 p-6 ring-4 ring-emerald-500/5`}
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
              <Wallet className="h-3 w-3" aria-hidden="true" />
              {t("One-Time Retirement Payout", "এককালীন অবসর সুবিধা")}
            </span>

            <p className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400">
              {result.totals.deductionsTotal > 0
                ? t(
                    "Estimated Net One-Time Cash Payable (After Dues)",
                    "আনুমানিক নিট এককালীন প্রাপ্য (কর্তন বাদে)"
                  )
                : t(
                    "Estimated Total One-Time Payout",
                    "আনুমানিক মোট এককালীন প্রাপ্য"
                  )}
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-4xl dark:text-white">
              {fmt(result.totals.netOneTimePayable)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {formatBDTInWords(result.totals.netOneTimePayable, locale)}
            </p>

            <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t(
                    "Gratuity (50% Commutation)",
                    "এককালীন আনুতোষিক (৫০% সমর্পণ)"
                  )}
                </dt>
                <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">
                  {fmt(result.pension.retirementGratuity)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t(
                    `Lump Grant (${result.leaveEncashment.encashableMonths} mo)`,
                    `লাম্প গ্রান্ট (${toBanglaDigits(result.leaveEncashment.encashableMonths)} মাস)`
                  )}
                </dt>
                <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">
                  {fmt(result.leaveEncashment.lumpGrantAmount)}
                </dd>
              </div>
              {(result.bkkb.groupInsuranceEligibleNow ||
                result.bkkb.burialGrantEligibleNow) && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {t("BKKB One-Time Grants", "বিকেকেবি এককালীন অনুদান")}
                  </dt>
                  <dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    +
                    {fmt(
                      result.bkkb.groupInsuranceAmount +
                        result.bkkb.burialGrantAmount
                    )}
                  </dd>
                </div>
              )}
              {result.totals.deductionsTotal > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-rose-600 dark:text-rose-400">
                    {t("Less Govt Dues", "বাদ সরকারি পাওনা")}
                  </dt>
                  <dd className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    −{fmt(result.totals.deductionsTotal)}
                  </dd>
                </div>
              )}
            </dl>
          </article>

          {/* Card 2: Monthly Recurring Pension */}
          <article className={`${card} p-6`}>
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
              {result.inputs.retirementType === "deathInService"
                ? t("Monthly Family Pension", "মাসিক পারিবারিক পেনশন")
                : t("Monthly Recurring Pension", "মাসিক নিয়মিত পেনশন")}
            </span>

            <p className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400">
              {t(
                "Expected Monthly Cash Pension (Net + Medical)",
                "আনুমানিক মোট মাসিক পেনশন (নিট + চিকিৎসা)"
              )}
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-4xl dark:text-white">
              {fmt(result.totals.expectedMonthlyPensionTotal)}
              <span className="text-base font-semibold text-slate-400">
                {" "}
                / {t("mo", "মাস")}
              </span>
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {result.eligibility.isPensionEligible
                ? formatBDTInWords(
                    result.totals.expectedMonthlyPensionTotal,
                    locale
                  )
                : t("Not eligible for monthly pension", "মাসিক পেনশনের জন্য অযোগ্য")}
            </p>

            <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t(
                    `Gross Pension (${result.pension.pensionRatePercent}%)`,
                    `মোট (গ্রস) পেনশন (${toBanglaDigits(result.pension.pensionRatePercent)}%)`
                  )}
                </dt>
                <dd className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                  {fmt(result.pension.grossMonthlyPension)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t("Monthly Net Pension (50%)", "মাসিক নিট পেনশন (৫০%)")}
                </dt>
                <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">
                  {fmt(result.pension.monthlyNetPension)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t(
                    `Medical Allowance (${result.monthlyAllowances.medicalAgeTierEn})`,
                    `চিকিৎসা ভাতা (${result.monthlyAllowances.medicalAgeTierBn})`
                  )}
                </dt>
                <dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  +{fmt(result.monthlyAllowances.medicalAllowance)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t(
                    "Annual Bonuses (2× Festival + 20% Nababarsha)",
                    "বার্ষিক ভাতা (২× উৎসব + ২০% নববর্ষ)"
                  )}
                </dt>
                <dd className="font-bold tabular-nums text-indigo-700 dark:text-indigo-400">
                  {fmt(result.totals.expectedAnnualBonusesTotal)} /{" "}
                  {t("yr", "বছর")}
                </dd>
              </div>
              {result.monthlyAllowances.conditionalMonthlyWelfare > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-amber-700 dark:text-amber-400">
                    {t(
                      "Separate BKKB Welfare (Conditional)",
                      "পৃথক বিকেকেবি কল্যাণ ভাতা (শর্তসাপেক্ষ)"
                    )}
                  </dt>
                  <dd className="font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                    +{fmt(result.monthlyAllowances.conditionalMonthlyWelfare)} /{" "}
                    {t("mo", "মাস")}
                  </dd>
                </div>
              )}
            </dl>
          </article>
        </div>

        {/* One-Time Payout Composition Bar */}
        {grossOneTime > 0 && (
          <div className={`${card} p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-900 dark:text-white">
                {t("One-Time Payout Composition", "এককালীন প্রাপ্যের বিভাজন")}
              </span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400">
                {t("Gross One-Time:", "মোট এককালীন:")}{" "}
                <strong className="text-slate-900 dark:text-white">
                  {fmt(result.totals.grossOneTimeTotal)}
                </strong>
              </span>
            </div>
            <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              {gratuityShare > 0 && (
                <div
                  style={{ width: `${gratuityShare}%` }}
                  className="bg-emerald-600"
                  title="Gratuity"
                />
              )}
              {lumpShare > 0 && (
                <div
                  style={{ width: `${lumpShare}%` }}
                  className="bg-sky-500"
                  title="Lump Grant"
                />
              )}
              {bkkbOneTimeShare > 0 && (
                <div
                  style={{ width: `${bkkbOneTimeShare}%` }}
                  className="bg-amber-500"
                  title="BKKB Grants"
                />
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                {t("Gratuity", "আনুতোষিক")} ({numStr(Math.round(gratuityShare))}
                %)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                {t("Lump Grant", "লাম্প গ্রান্ট")} (
                {numStr(Math.round(lumpShare))}%)
              </span>
              {bkkbOneTimeShare > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  {t("BKKB Grants", "বিকেকেবি")} (
                  {numStr(Math.round(bkkbOneTimeShare))}%)
                </span>
              )}
            </div>
          </div>
        )}

        {/* Smart Insights */}
        {result.smartInsights.length > 0 && (
          <div className="space-y-3">
            {result.smartInsights.map((ins) => {
              const isPos = ins.tone === "positive";
              const isWarn = ins.tone === "warning";
              const Icon = isWarn ? AlertTriangle : isPos ? Sparkles : Info;
              return (
                <div
                  key={ins.id}
                  className={`flex gap-3 rounded-xl border p-4 ${
                    isWarn
                      ? "border-amber-200 bg-amber-50/70 dark:border-amber-500/20 dark:bg-amber-500/5"
                      : isPos
                        ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/20 dark:bg-emerald-500/5"
                        : "border-sky-200 bg-sky-50/70 dark:border-sky-500/20 dark:bg-sky-500/5"
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${
                      isWarn
                        ? "text-amber-600 dark:text-amber-400"
                        : isPos
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-sky-600 dark:text-sky-400"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {isBn ? ins.titleBn : ins.titleEn}
                    </p>
                    <p className="mt-0.5">{isBn ? ins.bodyBn : ins.bodyEn}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Detailed Item-by-Item Benefit Breakdown */}
        <article className={`${card} p-5 sm:p-6`}>
          <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            {t(
              "Detailed Benefit-by-Benefit Breakdown",
              "খাতভিত্তিক বিস্তারিত অবসর সুবিধার হিসাব"
            )}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t(
              "One-time payments, monthly pension, annual bonuses, deductions, and conditional BKKB welfare grants are separated to prevent double-counting.",
              "দ্বৈত গণনা এড়াতে এককালীন প্রাপ্য, মাসিক পেনশন, বার্ষিক ভাতা, কর্তন এবং শর্তসাপেক্ষ বিকেকেবি অনুদান পৃথকভাবে দেখানো হয়েছে।"
            )}
          </p>

          <div className="mt-5 space-y-6">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                {t("1. One-Time Retirement Payouts", "১. এককালীন অবসর প্রাপ্য")}
              </h3>
              <div className="mt-2.5 space-y-2.5">
                {oneTimeItems.map(renderLineItemCard)}
              </div>
            </div>

            {deductionItems.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                  {t("Deductions (Government Dues)", "কর্তন (সরকারি পাওনা)")}
                </h3>
                <div className="mt-2.5 space-y-2.5">
                  {deductionItems.map(renderLineItemCard)}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                {t("2. Monthly Recurring Pension", "২. মাসিক নিয়মিত পেনশন")}
              </h3>
              <div className="mt-2.5 space-y-2.5">
                {monthlyItems.map(renderLineItemCard)}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-sky-700 dark:text-sky-400">
                {t(
                  "3. Annual Recurring Allowances",
                  "৩. বার্ষিক নিয়মিত ভাতাদি"
                )}
              </h3>
              <div className="mt-2.5 space-y-2.5">
                {annualItems.map(renderLineItemCard)}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                {t(
                  "4. Conditional / Event-Based Benefits (BKKB — Excluded from Normal Cash Total)",
                  "৪. শর্তসাপেক্ষ / বিশেষ ঘটনাভিত্তিক সুবিধা (বিকেকেবি — স্বাভাবিক অবসরের মোটে যোগ নয়)"
                )}
              </h3>
              <div className="mt-2.5 space-y-2.5">
                {conditionalItems.map(renderLineItemCard)}
              </div>
            </div>
          </div>
        </article>

        {/* Transparency Disclaimer */}
        <div className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-100/70 p-4 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {t(
                "Informational Estimate Only — Not a Guaranteed Entitlement",
                "শুধুমাত্র আনুমানিক হিসাব — চূড়ান্ত সরকারি প্রাপ্যতার নিশ্চয়তা নয়"
              )}
            </p>
            <p className="mt-1">
              {t(
                "Actual retirement benefits depend on verified Service Book records, iBAS++ pay fixation, audit clearance, disciplinary history, and official sanction by your administrative ministry, CAFO (Pension & Fund Management), and BKKB.",
                "প্রকৃত অবসর সুবিধা সার্ভিস বুক যাচাই, iBAS++ পে-ফিক্সেশন, অডিট ক্লিয়ারেন্স এবং সংশ্লিষ্ট মন্ত্রণালয়, সিএএফও (পেনশন ও ফান্ড ম্যানেজমেন্ট) ও বিকেকেবি-এর চূড়ান্ত মঞ্জুরির ওপর নির্ভরশীল।"
              )}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
