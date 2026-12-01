import type { GovtPensionBdConfig } from "@/data/rates.schema";
import type { CalculatorResultBase, SmartInsight } from "./types";
import { formatBDT, toBanglaDigits } from "@/lib/formatters";

export type RetirementType =
  | "superannuation"
  | "voluntary"
  | "invalid"
  | "compulsory"
  | "deathInService"
  | "postAbolition";

export type BenefitCategory =
  | "one_time"
  | "monthly"
  | "annual"
  | "conditional"
  | "deduction";

export type BenefitEligibilityStatus =
  | "eligible"
  | "conditional"
  | "ineligible"
  | "optional";

export interface BdGovPensionInput {
  /** Last drawn basic salary before PRL / retirement (BDT) */
  lastBasicSalary: number;
  /** Completed qualifying service years */
  serviceYears: number;
  /** Additional completed months (0–11). >=6 months rounds up +1 qualifying year under BD pension rules. */
  serviceMonths?: number;
  retirementType: RetirementType;
  /** ISO date string YYYY-MM-DD used strictly to match effective policy dates (e.g. 2025-08-19 BKKB, 2026-07-01 Pay Order) */
  retirementDate: string;
  /** Accumulated Earned Leave on Average Pay (LAP) in days */
  earnedLeaveLapDays: number;
  /** Optional Earned Leave on Half-Average Pay (LHAP) in days (converted 2:1 to LAP) */
  earnedLeaveLhapDays?: number;
  /** Whether 12 months (or custom PRL months) should be deducted from entered leave balance before encashment */
  deductPrlFromLeave?: boolean;
  /** PRL duration in months (0–12), applicable when deductPrlFromLeave is true */
  prlMonths?: number;
  /** Retiree age at pension commencement (determines Medical Allowance: <65 vs 65+) */
  retireeAge?: number;
  /** Whether employee is enrolled under Bangladesh Employees Welfare Board (BKKB) */
  isBkkbEnlisted?: boolean;
  /** Optional recoverable government dues / advances / loan balances (BDT) */
  govDuesDeduction?: number;
  config: GovtPensionBdConfig;
}

export interface RetirementBenefitLineItem {
  id: string;
  category: BenefitCategory;
  status: BenefitEligibilityStatus;
  includedInSummaryTotal: boolean;
  titleEn: string;
  titleBn: string;
  amount: number;
  unitLabelEn: string;
  unitLabelBn: string;
  formulaEn: string;
  formulaBn: string;
  noteEn: string;
  noteBn: string;
  referenceId: string;
}

export interface BdGovPensionResult extends CalculatorResultBase {
  inputs: {
    lastBasicSalary: number;
    serviceYears: number;
    serviceMonths: number;
    effectiveQualifyingYears: number;
    roundedUpFromMonths: boolean;
    retirementType: RetirementType;
    retirementDate: string;
    retireeAge: number;
    isBkkbEnlisted: boolean;
  };
  eligibility: {
    isPensionEligible: boolean;
    minRequiredYears: number;
    pensionIneligibilityReasonEn: string | null;
    pensionIneligibilityReasonBn: string | null;
    isLumpGrantEligible: boolean;
    lumpGrantNoteEn: string;
    lumpGrantNoteBn: string;
  };
  pension: {
    pensionRatePercent: number;
    grossMonthlyPension: number;
    mandatorySurrenderPercent: number;
    surrenderedMonthlyPension: number;
    rawNetMonthlyPension: number;
    applicableMinimumFloor: number;
    uses2026PayOrderFloor: boolean;
    minimumFloorApplied: boolean;
    monthlyNetPension: number;
    gratuityRatePerTaka: number;
    gratuitySlabLabelEn: string;
    gratuitySlabLabelBn: string;
    /** Mandatory 50% commuted lump-sum pension = Retirement Gratuity (same payout, never double-counted) */
    retirementGratuity: number;
  };
  leaveEncashment: {
    lapDays: number;
    lhapDays: number;
    convertedLhapDays: number;
    totalEquivalentLapDays: number;
    prlDeductedDays: number;
    encashableDays: number;
    encashableMonths: number;
    cappedAtMaxMonths: boolean;
    lumpGrantAmount: number;
  };
  bkkb: {
    usesRevised2025Rates: boolean;
    groupInsuranceAmount: number;
    groupInsuranceEligibleNow: boolean;
    burialGrantAmount: number;
    burialGrantEligibleNow: boolean;
    monthlyWelfareAmount: number;
    monthlyWelfareEligibleNow: boolean;
    medicalAidGeneralMax: number;
    medicalAidCriticalMax: number;
  };
  monthlyAllowances: {
    medicalAllowance: number;
    medicalAgeTierEn: string;
    medicalAgeTierBn: string;
    totalMonthlyPensionWithMedical: number;
    conditionalMonthlyWelfare: number;
  };
  annualBonuses: {
    festivalAllowanceAnnual: number;
    nababarshaAllowanceAnnual: number;
    totalAnnualRecurringBonuses: number;
    estimatedNextYearNetPension: number;
  };
  totals: {
    /** Gross estimated one-time payout (Gratuity + Lump Grant + applicable Death-in-Service BKKB one-time grants) */
    grossOneTimeTotal: number;
    /** Recoverable government dues / advances entered by user */
    deductionsTotal: number;
    /** Net estimated one-time cash payable after deductions */
    netOneTimePayable: number;
    /** Monthly recurring pension + medical allowance (excluding conditional BKKB welfare) */
    expectedMonthlyPensionTotal: number;
    /** Annual recurring bonuses (2x Festival + 20% Nababarsha) */
    expectedAnnualBonusesTotal: number;
  };
  benefitItems: RetirementBenefitLineItem[];
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Compares two YYYY-MM-DD strings safely. Falls back to `true` if input is empty/malformed.
 */
function isDateOnOrAfter(dateStr: string, thresholdIso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return true;
  return dateStr >= thresholdIso;
}

export function calculateBdGovPension(
  input: BdGovPensionInput
): BdGovPensionResult {
  const { config } = input;

  const lastBasicSalary = clamp(Math.round(input.lastBasicSalary), 0, 1_000_000);
  const serviceYears = Math.floor(clamp(input.serviceYears, 0, 50));
  const serviceMonths = Math.floor(clamp(input.serviceMonths ?? 0, 0, 11));
  // Under Bangladesh pension rules, 6 months or more counts as 1 completed qualifying year
  const roundedUpFromMonths = serviceMonths >= 6;
  const effectiveQualifyingYears = serviceYears + (roundedUpFromMonths ? 1 : 0);

  const retirementType = input.retirementType;
  const retirementDate = /^\d{4}-\d{2}-\d{2}$/.test(input.retirementDate)
    ? input.retirementDate
    : "2026-12-31";
  const retireeAge = Math.floor(clamp(input.retireeAge ?? 60, 18, 100));
  const isBkkbEnlisted = input.isBkkbEnlisted ?? true;
  const govDuesDeduction = clamp(
    Math.round(input.govDuesDeduction ?? 0),
    0,
    500_000_000
  );

  // 1. Pension Eligibility Check
  const minRequiredYears = config.minQualifyingYears[retirementType];
  const isPensionEligible =
    lastBasicSalary > 0 && effectiveQualifyingYears >= minRequiredYears;

  let pensionIneligibilityReasonEn: string | null = null;
  let pensionIneligibilityReasonBn: string | null = null;

  if (lastBasicSalary <= 0) {
    pensionIneligibilityReasonEn =
      "Enter a valid last basic salary to estimate pension and retirement benefits.";
    pensionIneligibilityReasonBn =
      "পেনশন ও অবসর সুবিধা হিসাব করতে সঠিক সর্বশেষ মূল বেতন লিখুন।";
  } else if (effectiveQualifyingYears < minRequiredYears) {
    if (retirementType === "voluntary") {
      pensionIneligibilityReasonEn = `Voluntary / optional retirement requires at least ${minRequiredYears} years of qualifying service under Section 9 of the Public Servants (Retirement) Act, 1974 (entered: ${effectiveQualifyingYears} yrs).`;
      pensionIneligibilityReasonBn = `স্বেচ্ছায় অবসরের জন্য ন্যূনতম ${toBanglaDigits(minRequiredYears)} বছর পেনশনযোগ্য চাকরি পূর্ণ হতে হয় (প্রদত্ত: ${toBanglaDigits(effectiveQualifyingYears)} বছর)।`;
    } else if (retirementType === "deathInService") {
      pensionIneligibilityReasonEn = `Regular family pension table applies from ${minRequiredYears} years of qualifying service. For under 5 years, special family gratuity rules apply via CAFO.`;
      pensionIneligibilityReasonBn = `নিয়মিত পারিবারিক পেনশন টেবিল ${toBanglaDigits(minRequiredYears)} বছর থেকে প্রযোজ্য। ৫ বছরের কম চাকরিকালে বিশেষ পারিবারিক আনুতোষিক প্রযোজ্য (সিএএফও কর্তৃক নির্ধারিত)।`;
    } else {
      pensionIneligibilityReasonEn = `Minimum ${minRequiredYears} years of qualifying service are required for regular pension under Finance Division Memo 07.00.0000.171.13.006.15-81.`;
      pensionIneligibilityReasonBn = `অর্থ বিভাগের প্রজ্ঞাপন অনুযায়ী নিয়মিত পেনশনের জন্য ন্যূনতম ${toBanglaDigits(minRequiredYears)} বছর পেনশনযোগ্য চাকরি প্রয়োজন।`;
    }
  }

  // 2. Pension Rate & Gratuity Multiplier Lookup
  const uses2026PayOrderFloor = isDateOnOrAfter(
    retirementDate,
    config.minimumMonthlyNetPension.currentEffectiveFrom
  );
  const applicableMinimumFloor = uses2026PayOrderFloor
    ? config.minimumMonthlyNetPension.currentAmount
    : config.minimumMonthlyNetPension.legacyAmount;

  let pensionRatePercent = 0;
  let grossMonthlyPension = 0;
  let surrenderedMonthlyPension = 0;
  let rawNetMonthlyPension = 0;
  let minimumFloorApplied = false;
  let monthlyNetPension = 0;
  let gratuityRatePerTaka = 0;
  let gratuitySlabLabelEn = "Not eligible";
  let gratuitySlabLabelBn = "প্রযোজ্য নয়";
  let retirementGratuity = 0;

  if (isPensionEligible) {
    const cappedYears = Math.min(effectiveQualifyingYears, 25);
    const rateEntry =
      config.pensionRateTable.find((r) => r.years === cappedYears) ??
      config.pensionRateTable[config.pensionRateTable.length - 1];
    pensionRatePercent = rateEntry.ratePercent;

    grossMonthlyPension = Math.round(
      lastBasicSalary * (pensionRatePercent / 100)
    );
    surrenderedMonthlyPension =
      grossMonthlyPension * config.mandatorySurrenderRatio;
    rawNetMonthlyPension = Math.round(
      grossMonthlyPension - surrenderedMonthlyPension
    );

    if (rawNetMonthlyPension < applicableMinimumFloor) {
      minimumFloorApplied = true;
      monthlyNetPension = applicableMinimumFloor;
    } else {
      monthlyNetPension = rawNetMonthlyPension;
    }

    const gratuitySlab =
      config.gratuityMultipliers.find(
        (g) =>
          effectiveQualifyingYears >= g.minYears &&
          (g.maxYearsExclusive === null ||
            effectiveQualifyingYears < g.maxYearsExclusive)
      ) ?? config.gratuityMultipliers[config.gratuityMultipliers.length - 1];

    gratuityRatePerTaka = gratuitySlab.ratePerTaka;
    gratuitySlabLabelEn = gratuitySlab.labelEn;
    gratuitySlabLabelBn = gratuitySlab.labelBn;
    retirementGratuity = Math.round(
      surrenderedMonthlyPension * gratuityRatePerTaka
    );
  }

  // 3. Earned Leave Encashment / Lump Grant (up to 18 months basic pay)
  const lapDays = clamp(Math.floor(input.earnedLeaveLapDays), 0, 3000);
  const lhapDays = clamp(Math.floor(input.earnedLeaveLhapDays ?? 0), 0, 3000);
  const convertedLhapDays = Math.floor(
    lhapDays / config.leaveEncashment.halfPayConversionRatio
  );
  const totalEquivalentLapDays = lapDays + convertedLhapDays;

  const deductPrl =
    retirementType === "deathInService"
      ? false
      : (input.deductPrlFromLeave ?? true);
  const prlMonths = clamp(
    Math.floor(input.prlMonths ?? config.leaveEncashment.maxPrlMonths),
    0,
    config.leaveEncashment.maxPrlMonths
  );
  const prlDeductedDays = deductPrl
    ? prlMonths * config.leaveEncashment.daysPerMonth
    : 0;

  const isCompulsory = retirementType === "compulsory";
  const isLumpGrantEligible = !isCompulsory && lastBasicSalary > 0;

  const encashableDays = isLumpGrantEligible
    ? Math.max(0, totalEquivalentLapDays - prlDeductedDays)
    : 0;
  const rawEncashableMonths =
    encashableDays / config.leaveEncashment.daysPerMonth;
  const cappedAtMaxMonths =
    rawEncashableMonths > config.leaveEncashment.maxLumpGrantMonths;
  const encashableMonths = Math.min(
    config.leaveEncashment.maxLumpGrantMonths,
    Math.round(rawEncashableMonths * 100) / 100
  );
  const lumpGrantAmount = isLumpGrantEligible
    ? Math.round(lastBasicSalary * encashableMonths)
    : 0;

  const lumpGrantNoteEn = isCompulsory
    ? "Punitive compulsory retirement generally disqualifies an employee from the 18-month lump grant under Finance Division rules. Confirm with your administrative ministry if retired in public interest."
    : retirementType === "deathInService"
      ? "Family/heirs receive cash value of unavailed earned leave up to 18 months of last basic salary (no PRL deduction applies)."
      : deductPrl
        ? `Calculated on ${encashableDays} days remaining after deducting ${prlDeductedDays} days (${prlMonths} months) for PRL, capped at 18 months (540 days) of last basic pay.`
        : `Calculated directly on ${encashableDays} equivalent earned leave days (without PRL deduction), capped at 18 months (540 days) of last basic pay.`;

  const lumpGrantNoteBn = isCompulsory
    ? "শাস্তিমূলক বাধ্যতামূলক অবসরে সাধারণত ১৮ মাসের লাম্প গ্রান্ট প্রযোজ্য হয় না। জনস্বার্থে অবসরের ক্ষেত্রে নিজস্ব মন্ত্রণালয় ও অর্থ বিভাগের আদেশ যাচাই করুন।"
    : retirementType === "deathInService"
      ? "চাকরিরত অবস্থায় মৃত্যুবরণ করলে পিআরএল বাদ না দিয়েই জমা থাকা অর্জিত ছুটির (সর্বোচ্চ ১৮ মাস) মূল বেতনের সমপরিমাণ লাম্প গ্রান্ট পরিবার প্রাপ্য।"
      : deductPrl
        ? `পিআরএল-এর ${toBanglaDigits(prlDeductedDays)} দিন (${toBanglaDigits(prlMonths)} মাস) বাদ দিয়ে অবশিষ্ট ${toBanglaDigits(encashableDays)} দিনের ওপর সর্বোচ্চ ১৮ মাসের (৫৪০ দিন) মূল বেতন হিসেবে হিসাব করা হয়েছে।`
        : `পিআরএল বাদ না দিয়ে সরাসরি ${toBanglaDigits(encashableDays)} দিনের অর্জিত ছুটির ওপর সর্বোচ্চ ১৮ মাসের (৫৪০ দিন) মূল বেতন হিসেবে হিসাব করা হয়েছে।`;

  // 4. BKKB Group Insurance, Monthly Welfare Grant & Burial Grant (Event-Conditional!)
  const usesRevised2025Rates = isDateOnOrAfter(
    retirementDate,
    config.bkkb.revisionEffectiveFrom
  );
  const groupInsuranceRate = usesRevised2025Rates
    ? config.bkkb.groupInsuranceCurrent
    : config.bkkb.groupInsuranceLegacy;
  const burialGrantRate = usesRevised2025Rates
    ? config.bkkb.burialGrantEmployeeCurrent
    : config.bkkb.burialGrantEmployeeLegacy;
  const monthlyWelfareRate = usesRevised2025Rates
    ? config.bkkb.monthlyWelfareCurrent
    : config.bkkb.monthlyWelfareLegacy;

  const groupInsuranceEligibleNow =
    isBkkbEnlisted && retirementType === "deathInService";
  const burialGrantEligibleNow =
    isBkkbEnlisted && retirementType === "deathInService";
  const monthlyWelfareEligibleNow =
    isBkkbEnlisted &&
    (retirementType === "deathInService" || retirementType === "invalid");

  const groupInsuranceAmount = groupInsuranceEligibleNow
    ? groupInsuranceRate
    : 0;
  const burialGrantAmount = burialGrantEligibleNow ? burialGrantRate : 0;
  const conditionalMonthlyWelfare = monthlyWelfareEligibleNow
    ? monthlyWelfareRate
    : 0;

  // 6. Monthly Medical Allowance & Annual Bonuses
  const isAge65OrAbove = retireeAge >= config.allowances.medicalAgeThreshold;
  const medicalAllowance = isPensionEligible
    ? isAge65OrAbove
      ? config.allowances.medical65AndAbove
      : config.allowances.medicalUnder65
    : 0;
  const medicalAgeTierEn = isAge65OrAbove
    ? `Age ${config.allowances.medicalAgeThreshold}+ tier`
    : `Below age ${config.allowances.medicalAgeThreshold} tier`;
  const medicalAgeTierBn = isAge65OrAbove
    ? `${toBanglaDigits(config.allowances.medicalAgeThreshold)} বছর ও তদূর্ধ্ব ধাপ`
    : `${toBanglaDigits(config.allowances.medicalAgeThreshold)} বছরের নিচে ধাপ`;

  const totalMonthlyPensionWithMedical = monthlyNetPension + medicalAllowance;

  const festivalAllowanceAnnual = isPensionEligible
    ? monthlyNetPension * config.allowances.festivalCountPerYear
    : 0;
  const nababarshaAllowanceAnnual = isPensionEligible
    ? Math.round(
        monthlyNetPension *
          (config.allowances.nababarshaPercentOfNetPension / 100)
      )
    : 0;
  const totalAnnualRecurringBonuses =
    festivalAllowanceAnnual + nababarshaAllowanceAnnual;
  const estimatedNextYearNetPension = isPensionEligible
    ? Math.round(
        monthlyNetPension * (1 + config.allowances.annualIncrementPercent / 100)
      )
    : 0;

  // 6. Grand Totals (Strict Separation: One-Time vs Monthly vs Annual vs Conditional)
  const grossOneTimeTotal =
    retirementGratuity +
    lumpGrantAmount +
    groupInsuranceAmount +
    burialGrantAmount;
  const netOneTimePayable = Math.max(0, grossOneTimeTotal - govDuesDeduction);

  // 8. Structured Item-by-Item Breakdown
  const benefitItems: RetirementBenefitLineItem[] = [
    {
      id: "gratuity-commutation",
      category: "one_time",
      status: isPensionEligible ? "eligible" : "ineligible",
      includedInSummaryTotal: isPensionEligible,
      titleEn: "Retirement Gratuity (Mandatory 50% Pension Commutation)",
      titleBn: "এককালীন আনুতোষিক / গ্র্যাচুইটি (বাধ্যতামূলক ৫০% পেনশন সমর্পণ)",
      amount: retirementGratuity,
      unitLabelEn: "One-time",
      unitLabelBn: "এককালীন",
      formulaEn: isPensionEligible
        ? `(${formatBDT(grossMonthlyPension)} × 50%) × ${gratuityRatePerTaka} = ${formatBDT(retirementGratuity)}`
        : "Not eligible under minimum service requirement",
      formulaBn: isPensionEligible
        ? `(${formatBDT(grossMonthlyPension, { locale: "bn" })} × ৫০%) × ${toBanglaDigits(gratuityRatePerTaka)} = ${formatBDT(retirementGratuity, { locale: "bn" })}`
        : "ন্যূনতম চাকরিকাল পূর্ণ না হওয়ায় প্রযোজ্য নয়",
      noteEn:
        "In Bangladesh civil service (since July 1, 2017), 50% of Gross Pension is mandatorily commuted into this one-time Gratuity. It is the same payout—never counted separately.",
      noteBn:
        "১ জুলাই ২০১৭ থেকে মোট পেনশনের ৫০% বাধ্যতামূলক সমর্পণ করে এই এককালীন আনুতোষিক প্রদান করা হয়। গ্র্যাচুইটি ও সমর্পিত পেনশন একই খাত।",
      referenceId: "pension-gratuity-table-2015",
    },
    {
      id: "lump-grant-leave",
      category: "one_time",
      status: isLumpGrantEligible
        ? lumpGrantAmount > 0
          ? "eligible"
          : "optional"
        : "ineligible",
      includedInSummaryTotal: isLumpGrantEligible && lumpGrantAmount > 0,
      titleEn: "Lump Grant (Earned Leave Encashment)",
      titleBn: "লাম্প গ্রান্ট (অর্জিত ছুটি নগদায়ন)",
      amount: lumpGrantAmount,
      unitLabelEn: "One-time",
      unitLabelBn: "এককালীন",
      formulaEn: isLumpGrantEligible
        ? `${formatBDT(lastBasicSalary)} × ${encashableMonths} months (max 18 months)`
        : "Not eligible under punitive compulsory retirement",
      formulaBn: isLumpGrantEligible
        ? `${formatBDT(lastBasicSalary, { locale: "bn" })} × ${toBanglaDigits(encashableMonths)} মাস (সর্বোচ্চ ১৮ মাস)`
        : "শাস্তিমূলক বাধ্যতামূলক অবসরে সাধারণত প্রযোজ্য নয়",
      noteEn: lumpGrantNoteEn,
      noteBn: lumpGrantNoteBn,
      referenceId: "prl-lump-grant-bsr",
    },
    {
      id: "monthly-net-pension",
      category: "monthly",
      status: isPensionEligible ? "eligible" : "ineligible",
      includedInSummaryTotal: isPensionEligible,
      titleEn:
        retirementType === "deathInService"
          ? "Monthly Family Net Pension (50% Retained)"
          : "Monthly Net Pension (50% Retained)",
      titleBn:
        retirementType === "deathInService"
          ? "মাসিক নিট পারিবারিক পেনশন (অবশিষ্ট ৫০%)"
          : "মাসিক নিট পেনশন (অবশিষ্ট ৫০%)",
      amount: monthlyNetPension,
      unitLabelEn: "Per month",
      unitLabelBn: "প্রতি মাসে",
      formulaEn: isPensionEligible
        ? minimumFloorApplied
          ? `max(${formatBDT(rawNetMonthlyPension)}, min floor ${formatBDT(applicableMinimumFloor)}) = ${formatBDT(monthlyNetPension)}/mo`
          : `(${formatBDT(lastBasicSalary)} × ${pensionRatePercent}%) × 50% = ${formatBDT(monthlyNetPension)}/mo`
        : "Not eligible under minimum service requirement",
      formulaBn: isPensionEligible
        ? minimumFloorApplied
          ? `সর্বোচ্চ(${formatBDT(rawNetMonthlyPension, { locale: "bn" })}, ন্যূনতম ${formatBDT(applicableMinimumFloor, { locale: "bn" })}) = ${formatBDT(monthlyNetPension, { locale: "bn" })}/মাস`
          : `(${formatBDT(lastBasicSalary, { locale: "bn" })} × ${toBanglaDigits(pensionRatePercent)}%) × ৫০% = ${formatBDT(monthlyNetPension, { locale: "bn" })}/মাস`
        : "ন্যূনতম চাকরিকাল পূর্ণ না হওয়ায় প্রযোজ্য নয়",
      noteEn: minimumFloorApplied
        ? `Raised to the ${uses2026PayOrderFloor ? "July 2026 Pay Order" : "legacy 2015 Pay Scale"} minimum net pension floor of ${formatBDT(applicableMinimumFloor)}/month. Eligible for 5% annual increment every July 1.`
        : `50% of Gross Pension (${formatBDT(grossMonthlyPension)}). Increases by ${config.allowances.annualIncrementPercent}% every July 1 (estimated Year 2: ${formatBDT(estimatedNextYearNetPension)}/mo).`,
      noteBn: minimumFloorApplied
        ? `${uses2026PayOrderFloor ? "জুলাই ২০২৬ পে-অর্ডার" : "পূর্বের ২০১৫ পে-স্কেল"} অনুযায়ী ন্যূনতম নিট পেনশন ${formatBDT(applicableMinimumFloor, { locale: "bn" })}/মাস প্রয়োগ করা হয়েছে। প্রতি ১ জুলাই ৫% হারে বৃদ্ধি পাবে।`
        : `মোট পেনশন (${formatBDT(grossMonthlyPension, { locale: "bn" })})-এর ৫০%। প্রতি ১ জুলাই ${toBanglaDigits(config.allowances.annualIncrementPercent)}% হারে বৃদ্ধি পায় (২য় বছর আনুমানিক ${formatBDT(estimatedNextYearNetPension, { locale: "bn" })}/মাস)।`,
      referenceId: minimumFloorApplied
        ? "pay-order-2026-min-pension"
        : "mandatory-50-surrender-2017",
    },
    {
      id: "monthly-medical-allowance",
      category: "monthly",
      status: isPensionEligible ? "eligible" : "ineligible",
      includedInSummaryTotal: isPensionEligible,
      titleEn: "Monthly Medical Allowance",
      titleBn: "মাসিক চিকিৎসা ভাতা",
      amount: medicalAllowance,
      unitLabelEn: "Per month",
      unitLabelBn: "প্রতি মাসে",
      formulaEn: isPensionEligible
        ? `${medicalAgeTierEn} → ${formatBDT(medicalAllowance)}/month`
        : "Requires pension eligibility",
      formulaBn: isPensionEligible
        ? `${medicalAgeTierBn} → ${formatBDT(medicalAllowance, { locale: "bn" })}/মাস`
        : "পেনশন যোগ্যতা প্রয়োজন",
      noteEn: `Fixed monthly medical allowance: ${formatBDT(config.allowances.medicalUnder65)} below age 65, automatically stepping up to ${formatBDT(config.allowances.medical65AndAbove)} from age 65 onward.`,
      noteBn: `৬৫ বছরের নিচে মাসিক ${formatBDT(config.allowances.medicalUnder65, { locale: "bn" })} এবং ৬৫ বছর পূর্ণ হলে মাসিক ${formatBDT(config.allowances.medical65AndAbove, { locale: "bn" })} চিকিৎসা ভাতা প্রদেয়।`,
      referenceId: "post-retirement-allowances",
    },
    {
      id: "festival-allowance",
      category: "annual",
      status: isPensionEligible ? "eligible" : "ineligible",
      includedInSummaryTotal: isPensionEligible,
      titleEn: "Festival Allowance (2 Festivals / Year)",
      titleBn: "উৎসব ভাতা (বছরে ২টি)",
      amount: festivalAllowanceAnnual,
      unitLabelEn: "Per year",
      unitLabelBn: "প্রতি বছর",
      formulaEn: isPensionEligible
        ? `2 × ${formatBDT(monthlyNetPension)} = ${formatBDT(festivalAllowanceAnnual)}/year`
        : "Requires pension eligibility",
      formulaBn: isPensionEligible
        ? `২ × ${formatBDT(monthlyNetPension, { locale: "bn" })} = ${formatBDT(festivalAllowanceAnnual, { locale: "bn" })}/বছর`
        : "পেনশন যোগ্যতা প্রয়োজন",
      noteEn:
        "Disbursed twice annually (equivalent to 1 month's net pension per festival; counted in Annual Bonuses, not monthly total).",
      noteBn:
        "বছরে দুইবার নিট পেনশনের সমপরিমাণ উৎসব ভাতা দেওয়া হয় (বার্ষিক ভাতা হিসেবে আলাদা দেখানো হয়েছে)।",
      referenceId: "post-retirement-allowances",
    },
    {
      id: "nababarsha-allowance",
      category: "annual",
      status: isPensionEligible ? "eligible" : "ineligible",
      includedInSummaryTotal: isPensionEligible,
      titleEn: "Bangla Nababarsha Allowance (Pohela Boishakh)",
      titleBn: "বাংলা নববর্ষ ভাতা (পহেলা বৈশাখ)",
      amount: nababarshaAllowanceAnnual,
      unitLabelEn: "Per year",
      unitLabelBn: "প্রতি বছর",
      formulaEn: isPensionEligible
        ? `${config.allowances.nababarshaPercentOfNetPension}% × ${formatBDT(monthlyNetPension)} = ${formatBDT(nababarshaAllowanceAnnual)}/year`
        : "Requires pension eligibility",
      formulaBn: isPensionEligible
        ? `${toBanglaDigits(config.allowances.nababarshaPercentOfNetPension)}% × ${formatBDT(monthlyNetPension, { locale: "bn" })} = ${formatBDT(nababarshaAllowanceAnnual, { locale: "bn" })}/বছর`
        : "পেনশন যোগ্যতা প্রয়োজন",
      noteEn:
        "Annual Pohela Boishakh allowance equal to 20% of monthly net pension.",
      noteBn: "মাসিক নিট পেনশনের ২০% হারে বছরে একবার বাংলা নববর্ষ ভাতা প্রদেয়।",
      referenceId: "post-retirement-allowances",
    },
    {
      id: "bkkb-group-insurance",
      category: groupInsuranceEligibleNow ? "one_time" : "conditional",
      status: !isBkkbEnlisted
        ? "ineligible"
        : groupInsuranceEligibleNow
          ? "conditional"
          : "conditional",
      includedInSummaryTotal: groupInsuranceEligibleNow,
      titleEn: "BKKB Group Insurance One-Time Grant",
      titleBn: "বিকেকেবি যৌথবীমা এককালীন অনুদান",
      amount: groupInsuranceEligibleNow ? groupInsuranceRate : 0,
      unitLabelEn: groupInsuranceEligibleNow
        ? "One-time (Subject to BKKB sanction)"
        : `Conditional (${formatBDT(groupInsuranceRate)} only on death in service/PRL)`,
      unitLabelBn: groupInsuranceEligibleNow
        ? "এককালীন (বিকেকেবি অনুমোদন সাপেক্ষে)"
        : `শর্তসাপেক্ষ (চাকরিরত/পিআরএলে মৃত্যু হলে ${formatBDT(groupInsuranceRate, { locale: "bn" })})`,
      formulaEn: groupInsuranceEligibleNow
        ? `Fixed BKKB grant (${usesRevised2025Rates ? "effective 19 Aug 2025" : "pre-Aug 2025 rate"}): ${formatBDT(groupInsuranceRate)}`
        : `Not payable on normal living retirement — only payable (${formatBDT(groupInsuranceRate)}) if death occurs in service or during PRL.`,
      formulaBn: groupInsuranceEligibleNow
        ? `নির্ধারিত বিকেকেবি অনুদান (${usesRevised2025Rates ? "১৯ আগস্ট ২০২৫ থেকে" : "পূর্বের হার"}): ${formatBDT(groupInsuranceRate, { locale: "bn" })}`
        : `স্বাভাবিক অবসরে প্রযোজ্য নয় — কেবল চাকরিরত বা পিআরএল অবস্থায় মৃত্যু হলে নমিনি ${formatBDT(groupInsuranceRate, { locale: "bn" })} প্রাপ্য।`,
      noteEn:
        "Administered by Bangladesh Employees Welfare Board (BKKB) via welfare.bkkb.gov.bd. Excluded from normal retirement totals to avoid overstating cash payout.",
      noteBn:
        "বাংলাদেশ কর্মচারী কল্যাণ বোর্ড (BKKB) কর্তৃক পরিচালিত। স্বাভাবিক অবসরে মোট অঙ্কে যোগ করা হয়নি।",
      referenceId: "bkkb-revision-2025",
    },
    {
      id: "bkkb-welfare-allowance",
      category: "conditional",
      status: !isBkkbEnlisted ? "ineligible" : "conditional",
      includedInSummaryTotal: false,
      titleEn: "BKKB Monthly Welfare / Benevolent Grant",
      titleBn: "বিকেকেবি মাসিক কল্যাণ অনুদান",
      amount: monthlyWelfareEligibleNow ? monthlyWelfareRate : 0,
      unitLabelEn: monthlyWelfareEligibleNow
        ? `${formatBDT(monthlyWelfareRate)}/mo (up to ${config.bkkb.monthlyWelfareMaxYears} yrs, BKKB approval)`
        : `Conditional (${formatBDT(monthlyWelfareRate)}/mo on disability or death)`,
      unitLabelBn: monthlyWelfareEligibleNow
        ? `${formatBDT(monthlyWelfareRate, { locale: "bn" })}/মাস (সর্বোচ্চ ${toBanglaDigits(config.bkkb.monthlyWelfareMaxYears)} বছর, অনুমোদন সাপেক্ষে)`
        : `শর্তসাপেক্ষ (অক্ষমতা বা মৃত্যুতে ${formatBDT(monthlyWelfareRate, { locale: "bn" })}/মাস)`,
      formulaEn: monthlyWelfareEligibleNow
        ? `${formatBDT(monthlyWelfareRate)}/month for up to ${config.bkkb.monthlyWelfareMaxYears} years (separate BKKB EFT disbursement)`
        : `Not payable on healthy retirement. Family may claim ${formatBDT(monthlyWelfareRate)}/month if retiree dies within ${config.bkkb.postRetirementDeathEligibilityYears} years of retirement.`,
      formulaBn: monthlyWelfareEligibleNow
        ? `সর্বোচ্চ ${toBanglaDigits(config.bkkb.monthlyWelfareMaxYears)} বছর পর্যন্ত মাসিক ${formatBDT(monthlyWelfareRate, { locale: "bn" })} (বিকেকেবি অনুমোদন সাপেক্ষে)`
        : `সুস্থ স্বাভাবিক অবসরে প্রযোজ্য নয়। অবসরের ${toBanglaDigits(config.bkkb.postRetirementDeathEligibilityYears)} বছরের মধ্যে মৃত্যু হলে পরিবার প্রাপ্য।`,
      noteEn:
        "Requires separate online application and approval by BKKB. Shown separately from guaranteed CAFO monthly pension.",
      noteBn:
        "বিকেকেবি পোর্টালে আলাদা আবেদন ও অনুমোদন প্রয়োজন; তাই মূল পেনশনের সাথে একত্র করা হয়নি।",
      referenceId: "bkkb-revision-2025",
    },
    {
      id: "bkkb-burial-medical",
      category: burialGrantEligibleNow ? "one_time" : "conditional",
      status: !isBkkbEnlisted ? "ineligible" : "conditional",
      includedInSummaryTotal: burialGrantEligibleNow,
      titleEn: burialGrantEligibleNow
        ? "BKKB Burial / Funeral Grant"
        : "BKKB Post-Retirement Medical & Burial Support",
      titleBn: burialGrantEligibleNow
        ? "বিকেকেবি দাফন / অন্ত্যেষ্টিক্রিয়া অনুদান"
        : "বিকেকেবি চিকিৎসা ও দাফন সহায়তা (শর্তসাপেক্ষ)",
      amount: burialGrantEligibleNow ? burialGrantRate : 0,
      unitLabelEn: burialGrantEligibleNow
        ? "One-time (BKKB)"
        : "Application-based",
      unitLabelBn: burialGrantEligibleNow
        ? "এককালীন (বিকেকেবি)"
        : "আবেদন সাপেক্ষে",
      formulaEn: burialGrantEligibleNow
        ? `Employee burial grant (${usesRevised2025Rates ? "effective 19 Aug 2025" : "pre-Aug 2025"}): ${formatBDT(burialGrantRate)}`
        : `General medical aid up to ${formatBDT(config.bkkb.medicalAidGeneralMax)}; critical illness up to ${formatBDT(config.bkkb.medicalAidCriticalMax)}/yr; employee burial grant ${formatBDT(burialGrantRate)} (under age 75).`,
      formulaBn: burialGrantEligibleNow
        ? `কর্মচারী দাফন অনুদান (${usesRevised2025Rates ? "১৯ আগস্ট ২০২৫ থেকে" : "পূর্বের হার"}): ${formatBDT(burialGrantRate, { locale: "bn" })}`
        : `সাধারণ চিকিৎসা অনুদান সর্বোচ্চ ${formatBDT(config.bkkb.medicalAidGeneralMax, { locale: "bn" })}, জটিল রোগে ${formatBDT(config.bkkb.medicalAidCriticalMax, { locale: "bn" })}/বছর এবং দাফন অনুদান ${formatBDT(burialGrantRate, { locale: "bn" })}।`,
      noteEn:
        "Discretionary welfare assistance provided by BKKB upon submitting medical bills or death documentation.",
      noteBn:
        "প্রয়োজনীয় কাগজপত্রসহ বিকেকেবিতে আবেদন সাপেক্ষে প্রদেয় কল্যাণমূলক সহায়তা।",
      referenceId: "bkkb-revision-2025",
    },
  ];

  if (govDuesDeduction > 0) {
    benefitItems.push({
      id: "gov-dues-deduction",
      category: "deduction",
      status: "eligible",
      includedInSummaryTotal: true,
      titleEn: "Recoverable Government Dues / Advances",
      titleBn: "সরকারি পাওনা / অগ্রিম ঋণ কর্তন",
      amount: govDuesDeduction,
      unitLabelEn: "Deduction",
      unitLabelBn: "কর্তন",
      formulaEn: `Subtracted from Gross One-Time Payout (${formatBDT(grossOneTimeTotal)} − ${formatBDT(govDuesDeduction)} = ${formatBDT(netOneTimePayable)})`,
      formulaBn: `মোট এককালীন অঙ্ক থেকে বিয়োগ (${formatBDT(grossOneTimeTotal, { locale: "bn" })} − ${formatBDT(govDuesDeduction, { locale: "bn" })} = ${formatBDT(netOneTimePayable, { locale: "bn" })})`,
      noteEn:
        "Includes any unpaid House Building Loan, Motorcycle/Computer Advance, overdrawn pay, or audit objections recoverable at retirement.",
      noteBn:
        "গৃহনির্মাণ ঋণ, মোটরসাইকেল/কম্পিউটার অগ্রিম বা অডিট আপত্তির বকেয়া থাকলে চূড়ান্ত বিল থেকে সমন্বয় হয়।",
      referenceId: "pension-gratuity-table-2015",
    });
  }

  // 9. Smart Insights
  const smartInsights: SmartInsight[] = [];

  if (roundedUpFromMonths && lastBasicSalary > 0) {
    smartInsights.push({
      id: "six-month-rounding",
      tone: "positive",
      titleEn: "6+ Months Service Rounded Up",
      titleBn: "৬ মাস বা বেশি চাকরিকাল পূর্ণ বছর হিসেবে গণ্য",
      bodyEn: `Under Bangladesh pension rules, ${serviceYears} years ${serviceMonths} months rounds up to ${effectiveQualifyingYears} qualifying years because the extra fraction is 6 months or more.`,
      bodyBn: `বাংলাদেশ পেনশন বিধি অনুযায়ী ${toBanglaDigits(serviceYears)} বছর ${toBanglaDigits(serviceMonths)} মাস চাকরিকালে ৬ মাস বা তার বেশি হওয়ায় তা ${toBanglaDigits(effectiveQualifyingYears)} বছর পেনশনযোগ্য চাকরি হিসেবে গণ্য হয়েছে।`,
    });
  }

  if (isPensionEligible && !minimumFloorApplied) {
    smartInsights.push({
      id: "no-double-count-gratuity",
      tone: "info",
      titleEn: "Why Gratuity & 50% Pension Commutation Are One Item",
      titleBn: "গ্র্যাচুইটি ও ৫০% পেনশন সমর্পণ একই খাত",
      bodyEn: `Since July 1, 2017, 100% pension surrender is abolished. Half of your ${formatBDT(grossMonthlyPension)} gross pension is mandatorily commuted at ×${gratuityRatePerTaka} into ${formatBDT(retirementGratuity)} one-time gratuity, leaving ${formatBDT(monthlyNetPension)}/month as lifetime net pension.`,
      bodyBn: `১ জুলাই ২০১৭ থেকে ১০০% পেনশন সমর্পণ বাতিল হয়েছে। আপনার মোট পেনশন ${formatBDT(grossMonthlyPension, { locale: "bn" })}-এর অর্ধেক ×${toBanglaDigits(gratuityRatePerTaka)} হারে এককালীন ${formatBDT(retirementGratuity, { locale: "bn" })} আনুতোষিক এবং বাকি অর্ধেক ${formatBDT(monthlyNetPension, { locale: "bn" })}/মাস আজীবন নিট পেনশন হিসেবে প্রদেয়।`,
    });
  }

  if (isPensionEligible && minimumFloorApplied) {
    smartInsights.push({
      id: "min-pension-floor",
      tone: "positive",
      titleEn: `Minimum Net Pension Floor Applied (${formatBDT(applicableMinimumFloor)})`,
      titleBn: `ন্যূনতম নিট পেনশন সীমা প্রযোজ্য (${formatBDT(applicableMinimumFloor, { locale: "bn" })})`,
      bodyEn: `Your calculated 50% net pension (${formatBDT(rawNetMonthlyPension)}) is below the applicable ${uses2026PayOrderFloor ? "July 2026 Pay Order" : "2015 Pay Scale"} minimum of ${formatBDT(applicableMinimumFloor)}/month, so monthly net pension is floored at ${formatBDT(applicableMinimumFloor)}/month.`,
      bodyBn: `হিসাবকৃত ৫০% নিট পেনশন (${formatBDT(rawNetMonthlyPension, { locale: "bn" })}) ন্যূনতম সীমার নিচে হওয়ায় মাসিক নিট পেনশন ${formatBDT(applicableMinimumFloor, { locale: "bn" })} নির্ধারিত হয়েছে।`,
    });
  }

  if (isLumpGrantEligible && cappedAtMaxMonths) {
    smartInsights.push({
      id: "lump-grant-cap",
      tone: "info",
      titleEn: "Lump Grant Capped at 18 Months (540 Days)",
      titleBn: "লাম্প গ্রান্ট সর্বোচ্চ ১৮ মাসে (৫৪০ দিন) সীমাবদ্ধ",
      bodyEn: `You have ${encashableDays} encashable earned leave days (${(encashableDays / config.leaveEncashment.daysPerMonth).toFixed(1)} months), which exceeds the statutory 18-month maximum. Cash encashment is capped at 18 months of last basic salary.`,
      bodyBn: `আপনার নগদায়নযোগ্য অর্জিত ছুটি ${toBanglaDigits(encashableDays)} দিন, তবে সরকারি বিধি অনুযায়ী সর্বোচ্চ ১৮ মাসের মূল বেতনের সমপরিমাণ লাম্প গ্রান্ট প্রদেয়।`,
    });
  }

  if (!isPensionEligible && pensionIneligibilityReasonEn && lastBasicSalary > 0) {
    smartInsights.push({
      id: "pension-ineligible-warning",
      tone: "warning",
      titleEn: "Pension Eligibility Threshold Not Met",
      titleBn: "পেনশন যোগ্যতার শর্ত পূর্ণ হয়নি",
      bodyEn: pensionIneligibilityReasonEn,
      bodyBn: pensionIneligibilityReasonBn ?? pensionIneligibilityReasonEn,
    });
  }

  if (retirementType === "compulsory") {
    smartInsights.push({
      id: "compulsory-lump-warning",
      tone: "warning",
      titleEn: "Compulsory Retirement: Lump Grant & Pension Restrictions",
      titleBn: "বাধ্যতামূলক অবসর: লাম্প গ্রান্ট ও পেনশন সীমাবদ্ধতা",
      bodyEn:
        "Disciplinary compulsory retirement disqualifies the 18-month lump grant, and pension may be reduced or subject to disciplinary order. Always verify against your specific Government Order (GO).",
      bodyBn:
        "শাস্তিমূলক বাধ্যতামূলক অবসরে ১৮ মাসের লাম্প গ্রান্ট পাওয়া যায় না এবং পেনশন দণ্ডাদেশ সাপেক্ষে কমতে পারে। চূড়ান্ত সরকারি প্রজ্ঞাপন (GO) যাচাই করুন।",
    });
  }

  return {
    inputs: {
      lastBasicSalary,
      serviceYears,
      serviceMonths,
      effectiveQualifyingYears,
      roundedUpFromMonths,
      retirementType,
      retirementDate,
      retireeAge,
      isBkkbEnlisted,
    },
    eligibility: {
      isPensionEligible,
      minRequiredYears,
      pensionIneligibilityReasonEn,
      pensionIneligibilityReasonBn,
      isLumpGrantEligible,
      lumpGrantNoteEn,
      lumpGrantNoteBn,
    },
    pension: {
      pensionRatePercent,
      grossMonthlyPension,
      mandatorySurrenderPercent: config.mandatorySurrenderRatio * 100,
      surrenderedMonthlyPension,
      rawNetMonthlyPension,
      applicableMinimumFloor,
      uses2026PayOrderFloor,
      minimumFloorApplied,
      monthlyNetPension,
      gratuityRatePerTaka,
      gratuitySlabLabelEn,
      gratuitySlabLabelBn,
      retirementGratuity,
    },
    leaveEncashment: {
      lapDays,
      lhapDays,
      convertedLhapDays,
      totalEquivalentLapDays,
      prlDeductedDays,
      encashableDays,
      encashableMonths,
      cappedAtMaxMonths,
      lumpGrantAmount,
    },
    bkkb: {
      usesRevised2025Rates,
      groupInsuranceAmount,
      groupInsuranceEligibleNow,
      burialGrantAmount,
      burialGrantEligibleNow,
      monthlyWelfareAmount: conditionalMonthlyWelfare,
      monthlyWelfareEligibleNow,
      medicalAidGeneralMax: config.bkkb.medicalAidGeneralMax,
      medicalAidCriticalMax: config.bkkb.medicalAidCriticalMax,
    },
    monthlyAllowances: {
      medicalAllowance,
      medicalAgeTierEn,
      medicalAgeTierBn,
      totalMonthlyPensionWithMedical,
      conditionalMonthlyWelfare,
    },
    annualBonuses: {
      festivalAllowanceAnnual,
      nababarshaAllowanceAnnual,
      totalAnnualRecurringBonuses,
      estimatedNextYearNetPension,
    },
    totals: {
      grossOneTimeTotal,
      deductionsTotal: govDuesDeduction,
      netOneTimePayable,
      expectedMonthlyPensionTotal: totalMonthlyPensionWithMedical,
      expectedAnnualBonusesTotal: totalAnnualRecurringBonuses,
    },
    benefitItems,
    smartInsights,
  };
}
