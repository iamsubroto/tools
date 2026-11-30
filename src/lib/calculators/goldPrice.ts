import type { CalculatorResultBase, SmartInsight } from "./types";
import {
  formatBDT,
  formatSouthAsianNumber,
  toBanglaDigits,
} from "@/lib/formatters";

export type PreciousMetal = "gold" | "silver";

export const GOLD_UNITS = {
  ANA_PER_BHORI: 16,
  ROTI_PER_ANA: 6,
  POINT_PER_ROTI: 10,
  ROTI_PER_BHORI: 96,
  POINT_PER_ANA: 60,
  POINT_PER_BHORI: 960,
  GRAMS_PER_BHORI: 11.664,
  GRAMS_PER_ANA: 0.729,
  GRAMS_PER_ROTI: 0.1215,
  GRAMS_PER_POINT: 0.01215,
} as const;

export interface GoldWeightInput {
  bhori?: number | string;
  ana?: number | string;
  roti?: number | string;
  point?: number | string;
}

export interface GoldPriceInput extends GoldWeightInput {
  metal?: PreciousMetal;
  /** Manual current price per Bhori in BDT */
  pricePerBhori?: number | string;
  /** Whether optional making charge is enabled */
  includeMakingCharge?: boolean;
  /** Optional making charge per Bhori in BDT (scaled proportionally by weight) */
  makingChargePerBhori?: number | string;
  /** Reserved for future scalability (e.g., 24K / 22K / 21K / 18K) */
  purityKarat?: 24 | 22 | 21 | 18;
  /** Reserved for future scalability (optional VAT %) */
  vatPercent?: number;
}

export interface NormalizedGoldWeight {
  bhori: number;
  ana: number;
  roti: number;
  point: number;
}

export interface GoldPriceFieldErrors {
  bhori?: "negative" | "invalid";
  ana?: "negative" | "invalid";
  roti?: "negative" | "invalid";
  point?: "negative" | "invalid";
  pricePerBhori?: "negative" | "invalid";
  makingChargePerBhori?: "negative" | "invalid";
}

export interface GoldPriceResult extends CalculatorResultBase {
  metal: PreciousMetal;
  status: "empty_weight" | "missing_price" | "ready";
  hasFieldErrors: boolean;
  errors: GoldPriceFieldErrors;
  /** Sanitized numeric inputs */
  enteredWeight: {
    bhori: number;
    ana: number;
    roti: number;
    point: number;
  };
  /** Canonical Bhori / Ana / Roti / Point equivalent */
  normalizedWeight: NormalizedGoldWeight;
  /** True if sub-units exceeded their base (Ana >= 16, Roti >= 6, Point >= 10) */
  hasSubUnitOverflow: boolean;
  /** Exact total weight conversions */
  totalPoint: number;
  totalRoti: number;
  totalAna: number;
  totalBhori: number;
  totalGrams: number;
  /** Pricing inputs & outputs */
  pricePerBhori: number;
  includeMakingCharge: boolean;
  makingChargePerBhori: number;
  /** Metal value without making charge (rounded to 2 decimals / Paisa) */
  goldValue: number;
  /** Proportional making charge (0 when disabled, rounded to 2 decimals) */
  totalMakingCharge: number;
  /** Final payable total = goldValue + totalMakingCharge (exact to 2 decimals) */
  finalTotal: number;
  /** Derived unit prices from entered price per Bhori */
  unitPrices: {
    perBhori: number;
    perAna: number;
    perRoti: number;
    perPoint: number;
    perGram: number;
  };
  /** Making charge percentage share of finalTotal (0 when disabled or 0) */
  makingChargeSharePercent: number;
}

const SCALE_DECIMALS = 6;
const ZERO_BI = BigInt(0);
const ONE_BI = BigInt(1);
const TWO_BI = BigInt(2);
const TEN_BI = BigInt(10);
const SIXTEEN_BI = BigInt(16);
const NINETY_SIX_BI = BigInt(96);
const THOUSAND_BI = BigInt(1_000);
const SCALE = BigInt(1_000_000);
const BHORI_TO_POINT = BigInt(960);
const ANA_TO_POINT = BigInt(60);
const ROTI_TO_POINT = BigInt(10);
const GRAMS_PER_BHORI_MILLIS = BigInt(11_664); // 11.664 * 1000
const MAX_WEIGHT_VALUE = 100_000;
const MAX_PRICE_VALUE = 1_000_000_000;

interface ParsedScaledField {
  scaled: bigint;
  numeric: number;
  error?: "negative" | "invalid";
}

/**
 * Converts Bangla digits (০-৯) to ASCII digits (0-9).
 */
export function normalizeBanglaDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (ch) => String("০১২৩৪৫৬৭৮৯".indexOf(ch)));
}

/**
 * Parses a decimal string or number into a non-negative BigInt scaled by 10^6
 * without floating-point rounding drift.
 */
function parseToScaledBigInt(
  raw: number | string | undefined,
  maxValue: number
): ParsedScaledField {
  if (raw === undefined || raw === null) {
    return { scaled: ZERO_BI, numeric: 0 };
  }

  let str: string;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return { scaled: ZERO_BI, numeric: 0, error: "invalid" };
    }
    if (raw < 0) {
      return { scaled: ZERO_BI, numeric: 0, error: "negative" };
    }
    const clamped = Math.min(raw, maxValue);
    // Avoid scientific notation for small decimals like 1e-7
    str = clamped.toFixed(SCALE_DECIMALS);
  } else {
    const normalized = normalizeBanglaDigits(raw).trim().replace(/,/g, "");
    if (normalized === "") {
      return { scaled: ZERO_BI, numeric: 0 };
    }
    if (normalized.startsWith("-")) {
      return { scaled: ZERO_BI, numeric: 0, error: "negative" };
    }
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
      return { scaled: ZERO_BI, numeric: 0, error: "invalid" };
    }
    str = normalized;
  }

  const [rawInt = "0", rawFrac = ""] = str.split(".");
  const intPart = BigInt(rawInt === "" ? "0" : rawInt);

  let fracScaled = ZERO_BI;
  if (rawFrac.length > 0) {
    const padded = rawFrac.padEnd(SCALE_DECIMALS + 1, "0");
    const mainFrac = BigInt(padded.slice(0, SCALE_DECIMALS));
    const roundDigit = Number(padded[SCALE_DECIMALS] ?? "0");
    fracScaled = roundDigit >= 5 ? mainFrac + ONE_BI : mainFrac;
  }

  let scaled = intPart * SCALE + fracScaled;
  const maxScaled = BigInt(maxValue) * SCALE;
  if (scaled > maxScaled) {
    scaled = maxScaled;
  }

  return {
    scaled,
    numeric: Number(scaled) / Number(SCALE),
  };
}

/**
 * Exact half-up integer division for non-negative BigInts.
 */
function roundDivBigInt(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= ZERO_BI || numerator <= ZERO_BI) return ZERO_BI;
  return (numerator * TWO_BI + denominator) / (TWO_BI * denominator);
}

/**
 * Divides two non-negative BigInts and returns a JS number rounded half-up to `decimals`.
 */
function divBigIntToNumber(
  numerator: bigint,
  denominator: bigint,
  decimals: number
): number {
  if (denominator <= ZERO_BI || numerator <= ZERO_BI) return 0;
  let factor = ONE_BI;
  for (let i = 0; i < decimals; i += 1) {
    factor *= TEN_BI;
  }
  const rounded = roundDivBigInt(numerator * factor, denominator);
  return Number(rounded) / Number(factor);
}

/**
 * Formats a decimal number cleanly without trailing unnecessary zeros.
 */
export function formatCleanDecimal(
  value: number,
  options?: { maxDecimals?: number; locale?: "en" | "bn" }
): string {
  const maxDecimals = options?.maxDecimals ?? 4;
  const locale = options?.locale ?? "en";
  if (!Number.isFinite(value) || value === 0) {
    return locale === "bn" ? "০" : "0";
  }
  const fixed = value.toFixed(maxDecimals);
  const trimmed = fixed.replace(/\.?0+$/, "");
  const [intPart = "0", fracPart] = trimmed.split(".");
  const groupedInt = formatSouthAsianNumber(Number(intPart), {
    decimals: 0,
    locale: "en",
  });
  const combined = fracPart ? `${groupedInt}.${fracPart}` : groupedInt;
  return locale === "bn" ? toBanglaDigits(combined) : combined;
}

/**
 * Formats BDT currency: omits `.00` for whole Taka, preserves 2 decimals when Paisa exist.
 */
export function formatGoldBDT(
  value: number,
  locale: "en" | "bn" = "en"
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const roundedPaisa = Math.round(safe * 100);
  const hasPaisa = roundedPaisa % 100 !== 0;
  return formatBDT(roundedPaisa / 100, {
    decimals: hasPaisa ? 2 : 0,
    locale,
  });
}

/**
 * Formats a weight breakdown like "1 Bhori 2 Ana 3 Roti 5 Point" / "১ ভরি ২ আনা ৩ রতি ৫ পয়েন্ট".
 */
export function formatWeightLabel(
  weight: NormalizedGoldWeight,
  locale: "en" | "bn" = "en"
): string {
  const parts: string[] = [];
  const fmt = (v: number) => formatCleanDecimal(v, { maxDecimals: 3, locale });

  if (weight.bhori > 0) {
    parts.push(`${fmt(weight.bhori)} ${locale === "bn" ? "ভরি" : "Bhori"}`);
  }
  if (weight.ana > 0) {
    parts.push(`${fmt(weight.ana)} ${locale === "bn" ? "আনা" : "Ana"}`);
  }
  if (weight.roti > 0) {
    parts.push(`${fmt(weight.roti)} ${locale === "bn" ? "রতি" : "Roti"}`);
  }
  if (weight.point > 0) {
    parts.push(`${fmt(weight.point)} ${locale === "bn" ? "পয়েন্ট" : "Point"}`);
  }

  if (parts.length === 0) {
    return locale === "bn" ? "০ পয়েন্ট" : "0 Point";
  }

  return parts.join(" ");
}

/**
 * Pure Bangladesh Gold/Silver Price Calculator following traditional units:
 * 1 Bhori = 16 Ana = 96 Roti = 960 Point = 11.664 grams.
 */
export function calculateGoldPrice(input: GoldPriceInput): GoldPriceResult {
  const metal: PreciousMetal = input.metal === "silver" ? "silver" : "gold";
  const includeMakingCharge = Boolean(input.includeMakingCharge);

  const bhoriField = parseToScaledBigInt(input.bhori, MAX_WEIGHT_VALUE);
  const anaField = parseToScaledBigInt(input.ana, MAX_WEIGHT_VALUE);
  const rotiField = parseToScaledBigInt(input.roti, MAX_WEIGHT_VALUE);
  const pointField = parseToScaledBigInt(input.point, MAX_WEIGHT_VALUE);
  const priceField = parseToScaledBigInt(input.pricePerBhori, MAX_PRICE_VALUE);
  const makingField = parseToScaledBigInt(
    input.makingChargePerBhori,
    MAX_PRICE_VALUE
  );

  const errors: GoldPriceFieldErrors = {};
  if (bhoriField.error) errors.bhori = bhoriField.error;
  if (anaField.error) errors.ana = anaField.error;
  if (rotiField.error) errors.roti = rotiField.error;
  if (pointField.error) errors.point = pointField.error;
  if (priceField.error) errors.pricePerBhori = priceField.error;
  if (includeMakingCharge && makingField.error) {
    errors.makingChargePerBhori = makingField.error;
  }

  const hasFieldErrors = Object.keys(errors).length > 0;

  // Step 1: Total Point (scaled by 10^6)
  const totalPointScaled =
    bhoriField.scaled * BHORI_TO_POINT +
    anaField.scaled * ANA_TO_POINT +
    rotiField.scaled * ROTI_TO_POINT +
    pointField.scaled;

  // Step 2: Exact unit conversions from Total Point
  const totalPoint = divBigIntToNumber(totalPointScaled, SCALE, 4);
  const totalRoti = divBigIntToNumber(
    totalPointScaled,
    ROTI_TO_POINT * SCALE,
    4
  );
  const totalAna = divBigIntToNumber(totalPointScaled, ANA_TO_POINT * SCALE, 4);
  const totalBhori = divBigIntToNumber(
    totalPointScaled,
    BHORI_TO_POINT * SCALE,
    6
  );
  const totalGrams = divBigIntToNumber(
    totalPointScaled * GRAMS_PER_BHORI_MILLIS,
    BHORI_TO_POINT * THOUSAND_BI * SCALE,
    5
  );

  // Normalized Bhori / Ana / Roti / Point decomposition
  const bhoriUnitScaled = BHORI_TO_POINT * SCALE;
  const anaUnitScaled = ANA_TO_POINT * SCALE;
  const rotiUnitScaled = ROTI_TO_POINT * SCALE;

  const normBhori = Number(totalPointScaled / bhoriUnitScaled);
  const remAfterBhori = totalPointScaled % bhoriUnitScaled;
  const normAna = Number(remAfterBhori / anaUnitScaled);
  const remAfterAna = remAfterBhori % anaUnitScaled;
  const normRoti = Number(remAfterAna / rotiUnitScaled);
  const remAfterRoti = remAfterAna % rotiUnitScaled;
  const normPoint = divBigIntToNumber(remAfterRoti, SCALE, 4);

  const normalizedWeight: NormalizedGoldWeight = {
    bhori: normBhori,
    ana: normAna,
    roti: normRoti,
    point: normPoint,
  };

  const hasSubUnitOverflow =
    anaField.numeric >= GOLD_UNITS.ANA_PER_BHORI ||
    rotiField.numeric >= GOLD_UNITS.ROTI_PER_ANA ||
    pointField.numeric >= GOLD_UNITS.POINT_PER_ROTI;

  // Step 3: Pricing calculations (exact scaled numerator, rounded half-up to 2 decimals)
  const priceDenom = BHORI_TO_POINT * SCALE * SCALE;
  const activeMakingScaled = includeMakingCharge ? makingField.scaled : ZERO_BI;

  const goldValue = divBigIntToNumber(
    totalPointScaled * priceField.scaled,
    priceDenom,
    2
  );
  const totalMakingCharge = includeMakingCharge
    ? divBigIntToNumber(totalPointScaled * activeMakingScaled, priceDenom, 2)
    : 0;
  const finalTotal = divBigIntToNumber(
    totalPointScaled * (priceField.scaled + activeMakingScaled),
    priceDenom,
    2
  );

  // Unit prices from entered price per Bhori
  const unitPrices = {
    perBhori: priceField.numeric,
    perAna: divBigIntToNumber(priceField.scaled, SIXTEEN_BI * SCALE, 2),
    perRoti: divBigIntToNumber(priceField.scaled, NINETY_SIX_BI * SCALE, 2),
    perPoint: divBigIntToNumber(priceField.scaled, BHORI_TO_POINT * SCALE, 2),
    perGram: divBigIntToNumber(
      priceField.scaled * THOUSAND_BI,
      GRAMS_PER_BHORI_MILLIS * SCALE,
      2
    ),
  };

  const makingChargeSharePercent =
    includeMakingCharge && finalTotal > 0 && totalMakingCharge > 0
      ? Math.round((totalMakingCharge / finalTotal) * 10000) / 100
      : 0;

  const status: GoldPriceResult["status"] =
    totalPointScaled === ZERO_BI
      ? "empty_weight"
      : priceField.scaled === ZERO_BI
        ? "missing_price"
        : "ready";

  // Smart Insights
  const smartInsights: SmartInsight[] = [];
  const metalLabelEn = metal === "silver" ? "Silver" : "Gold";
  const metalLabelBn = metal === "silver" ? "রূপা" : "স্বর্ণ";

  if (totalPointScaled > ZERO_BI && hasSubUnitOverflow) {
    smartInsights.push({
      id: "weight-normalized",
      tone: "info",
      titleEn: "Normalized Traditional Weight",
      titleBn: "সমন্বিত প্রচলিত ওজন",
      bodyEn: `Your entered weight equals ${formatWeightLabel(normalizedWeight, "en")} (${formatCleanDecimal(totalGrams, { maxDecimals: 4 })} grams), calculated from ${formatCleanDecimal(totalPoint, { maxDecimals: 2 })} total Points.`,
      bodyBn: `আপনার দেওয়া ওজন সমন্বয় করলে হয় ${formatWeightLabel(normalizedWeight, "bn")} (${formatCleanDecimal(totalGrams, { maxDecimals: 4, locale: "bn" })} গ্রাম), মোট ${formatCleanDecimal(totalPoint, { maxDecimals: 2, locale: "bn" })} পয়েন্ট।`,
    });
  }

  if (status === "ready") {
    smartInsights.push({
      id: "unit-rate-reference",
      tone: "positive",
      titleEn: `${metalLabelEn} Unit Rate Breakdown`,
      titleBn: `${metalLabelBn} একক দামের হিসাব`,
      bodyEn: `At ${formatGoldBDT(priceField.numeric, "en")}/Bhori, 1 Ana costs ${formatGoldBDT(unitPrices.perAna, "en")}, 1 Roti costs ${formatGoldBDT(unitPrices.perRoti, "en")}, and 1 Gram costs ${formatGoldBDT(unitPrices.perGram, "en")}.`,
      bodyBn: `প্রতি ভরি ${formatGoldBDT(priceField.numeric, "bn")} দরে ১ আনা ${formatGoldBDT(unitPrices.perAna, "bn")}, ১ রতি ${formatGoldBDT(unitPrices.perRoti, "bn")} এবং ১ গ্রাম ${formatGoldBDT(unitPrices.perGram, "bn")}।`,
    });

    if (includeMakingCharge && totalMakingCharge > 0) {
      smartInsights.push({
        id: "making-charge-share",
        tone: "info",
        titleEn: "Proportional Making Charge Applied",
        titleBn: "আনুপাতিক মজুরি যোগ করা হয়েছে",
        bodyEn: `Making charge (${formatGoldBDT(makingField.numeric, "en")}/Bhori × ${formatCleanDecimal(totalBhori, { maxDecimals: 4 })} Bhori = ${formatGoldBDT(totalMakingCharge, "en")}) accounts for ${makingChargeSharePercent.toFixed(2)}% of the final total.`,
        bodyBn: `মজুরি (প্রতি ভরি ${formatGoldBDT(makingField.numeric, "bn")} × ${formatCleanDecimal(totalBhori, { maxDecimals: 4, locale: "bn" })} ভরি = ${formatGoldBDT(totalMakingCharge, "bn")}) সর্বমোট মূল্যের ${toBanglaDigits(makingChargeSharePercent.toFixed(2))}%।`,
      });
    }
  }

  return {
    metal,
    status,
    hasFieldErrors,
    errors,
    enteredWeight: {
      bhori: bhoriField.numeric,
      ana: anaField.numeric,
      roti: rotiField.numeric,
      point: pointField.numeric,
    },
    normalizedWeight,
    hasSubUnitOverflow,
    totalPoint,
    totalRoti,
    totalAna,
    totalBhori,
    totalGrams,
    pricePerBhori: priceField.numeric,
    includeMakingCharge,
    makingChargePerBhori: includeMakingCharge ? makingField.numeric : 0,
    goldValue,
    totalMakingCharge,
    finalTotal,
    unitPrices,
    makingChargeSharePercent,
    smartInsights,
  };
}
