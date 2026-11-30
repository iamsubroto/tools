import {
  BANGLA_0_TO_99,
  BANGLA_DIGIT_TO_ENGLISH,
  BANGLA_SCALES,
} from "@/data/banglaNumbers";
import { toBanglaDigits } from "@/lib/formatters";
import type { CalculatorResultBase, SmartInsight } from "./types";

export type EnglishNumberSystem = "south-asian" | "international";
export type BanglaLakhStyle = "লক্ষ" | "লাখ";

export interface NumberToWordsOptions {
  englishSystem: EnglishNumberSystem;
  banglaLakhStyle: BanglaLakhStyle;
  currencyMode: boolean;
}

export type ParseErrorCode =
  | "invalid-characters"
  | "multiple-decimals"
  | "invalid-comma-placement"
  | "misplaced-sign"
  | "too-large";

export interface ParsedNumberSuccess {
  status: "valid";
  isNegative: boolean;
  integerPart: string; // normalized digits without leading zeros (e.g. "0", "12345")
  decimalPart: string; // digits after '.', or ""
  hadTrailingDotOnly: boolean;
}

export interface ParsedNumberEmpty {
  status: "empty" | "incomplete";
}

export interface ParsedNumberError {
  status: "error";
  code: ParseErrorCode;
  messageEn: string;
  messageBn: string;
}

export type ParsedNumberResult =
  | ParsedNumberSuccess
  | ParsedNumberEmpty
  | ParsedNumberError;

export interface NumberToWordsSuccess extends CalculatorResultBase {
  status: "valid";
  banglaWords: string;
  englishWords: string;
  groupedSouthAsianEn: string;
  groupedSouthAsianBn: string;
  groupedInternationalEn: string;
  isNegative: boolean;
  integerPart: string;
  decimalPart: string;
  paisaRounded: boolean;
}

export interface NumberToWordsEmpty {
  status: "empty" | "incomplete";
}

export interface NumberToWordsError {
  status: "error";
  code: ParseErrorCode;
  messageEn: string;
  messageBn: string;
}

export type NumberToWordsResult =
  | NumberToWordsSuccess
  | NumberToWordsEmpty
  | NumberToWordsError;

/** Maximum integer digits supported (10^21 - 1, up to 999 quintillion / well beyond 10^15). */
export const MAX_INTEGER_DIGITS = 21;

const ZERO = BigInt(0);
const ONE = BigInt(1);
const THOUSAND = BigInt(1_000);
const LAKH = BigInt(100_000);
const CRORE = BigInt(10_000_000);

const EN_UNDER_20 = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
] as const;

const EN_TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
] as const;

const EN_INTL_SCALES = [
  "",
  "thousand",
  "million",
  "billion",
  "trillion",
  "quadrillion",
  "quintillion",
] as const;

/** Normalize Bangla digits (০-৯) to English (0-9) and Unicode minus to ASCII '-'. */
export function normalizeBanglaDigits(raw: string): string {
  return raw
    .replace(/[০-৯]/g, (ch) => BANGLA_DIGIT_TO_ENGLISH[ch] ?? ch)
    .replace(/\u2212/g, "-");
}

/**
 * Pure string-based South Asian digit grouping (BigInt-safe, zero floating-point).
 * e.g. "12345678" -> "1,23,45,678"
 */
export function formatSouthAsianDigits(
  integerPart: string,
  decimalPart = "",
  isNegative = false
): string {
  const digits = integerPart.replace(/^0+(?=\d)/, "") || "0";
  let grouped = digits;
  if (digits.length > 3) {
    const lastThree = digits.slice(-3);
    const rest = digits.slice(0, -3);
    grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree;
  }
  const sign = isNegative ? "-" : "";
  return decimalPart ? `${sign}${grouped}.${decimalPart}` : `${sign}${grouped}`;
}

/**
 * Pure string-based International digit grouping (3-digit groups).
 * e.g. "12345678" -> "12,345,678"
 */
export function formatInternationalDigits(
  integerPart: string,
  decimalPart = "",
  isNegative = false
): string {
  const digits = integerPart.replace(/^0+(?=\d)/, "") || "0";
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = isNegative ? "-" : "";
  return decimalPart ? `${sign}${grouped}.${decimalPart}` : `${sign}${grouped}`;
}

/**
 * Parse and validate user input as a string (BigInt-safe).
 * Accepts English digits (0-9), Bangla digits (০-৯), mixed digits, commas in integer part,
 * spaces (ignored), optional leading +/-, and optional single decimal point.
 */
export function parseNumberInput(raw: string): ParsedNumberResult {
  const normalized = normalizeBanglaDigits(raw).replace(/\s+/g, "");
  if (!normalized) {
    return { status: "empty" };
  }

  // Handle single sign or decimal point while user is mid-typing
  if (normalized === "-" || normalized === "+" || normalized === "." || normalized === "-." || normalized === "+.") {
    return { status: "incomplete" };
  }

  // Check for disallowed characters (anything other than 0-9, ., ,, +, -)
  if (/[^0-9.,+-]/.test(normalized)) {
    return {
      status: "error",
      code: "invalid-characters",
      messageEn:
        "Please enter only numbers (0–9 or ০–৯), commas, a single decimal point, or a leading minus sign.",
      messageBn:
        "শুধুমাত্র সংখ্যা (0–9 বা ০–৯), কমা, একটি দশমিক বিন্দু এবং শুরুতে মাইনাস চিহ্ন ব্যবহার করুন।",
    };
  }

  // Sign must appear only at index 0
  const body =
    normalized[0] === "-" || normalized[0] === "+"
      ? normalized.slice(1)
      : normalized;
  const rawNegative = normalized[0] === "-";

  if (/[+-]/.test(body)) {
    return {
      status: "error",
      code: "misplaced-sign",
      messageEn: "The minus or plus sign can only appear at the beginning of the number.",
      messageBn: "মাইনাস বা প্লাস চিহ্ন কেবল সংখ্যার শুরুতেই বসানো যাবে।",
    };
  }

  // Only one decimal point allowed
  const dotParts = body.split(".");
  if (dotParts.length > 2) {
    return {
      status: "error",
      code: "multiple-decimals",
      messageEn: "A number can contain only one decimal point.",
      messageBn: "একটি সংখ্যায় একাধিক দশমিক বিন্দু থাকতে পারে না।",
    };
  }

  const rawInt = dotParts[0] ?? "";
  const rawDec = dotParts[1] ?? "";
  const hadTrailingDotOnly = dotParts.length === 2 && rawDec === "";

  // Commas are not valid in the decimal part or without surrounding digits (e.g. ",," or ",123" or "123,")
  if (rawDec.includes(",")) {
    return {
      status: "error",
      code: "invalid-comma-placement",
      messageEn: "Commas are not allowed after the decimal point.",
      messageBn: "দশমিকের পরে কমা ব্যবহার করা যাবে না।",
    };
  }

  if (
    rawInt.startsWith(",") ||
    rawInt.endsWith(",") ||
    rawInt.includes(",,")
  ) {
    return {
      status: "error",
      code: "invalid-comma-placement",
      messageEn: "Please check the comma placement in your number.",
      messageBn: "সংখ্যায় কমার অবস্থান সঠিক নয়, অনুগ্রহ করে যাচাই করুন।",
    };
  }

  const cleanInt = rawInt.replace(/,/g, "");
  if (cleanInt === "" && rawDec === "") {
    return { status: "incomplete" };
  }

  const strippedInt = cleanInt.replace(/^0+(?=\d)/, "") || "0";

  if (strippedInt.length > MAX_INTEGER_DIGITS) {
    return {
      status: "error",
      code: "too-large",
      messageEn: `Numbers up to ${MAX_INTEGER_DIGITS} digits (999 quintillion) are supported.`,
      messageBn: `সর্বোচ্চ ${toBanglaDigits(MAX_INTEGER_DIGITS)} অঙ্কের সংখ্যা রূপান্তর করা যাবে।`,
    };
  }

  // Avoid "-0" when all integer and decimal digits are zero
  const isAllZero =
    strippedInt === "0" && (rawDec === "" || /^0+$/.test(rawDec));

  return {
    status: "valid",
    isNegative: rawNegative && !isAllZero,
    integerPart: strippedInt,
    decimalPart: rawDec,
    hadTrailingDotOnly,
  };
}

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Convert 0..999 to lowercase English words (e.g. 345 -> "three hundred forty-five"). */
function englishUnder1000(n: number): string {
  if (n === 0) return "";
  const parts: string[] = [];

  const hundreds = Math.floor(n / 100);
  const rem = n % 100;

  if (hundreds > 0) {
    parts.push(`${EN_UNDER_20[hundreds]} hundred`);
  }

  if (rem > 0) {
    if (rem < 20) {
      parts.push(EN_UNDER_20[rem]);
    } else {
      const tens = Math.floor(rem / 10);
      const ones = rem % 10;
      parts.push(ones > 0 ? `${EN_TENS[tens]}-${EN_UNDER_20[ones]}` : EN_TENS[tens]);
    }
  }

  return parts.join(" ");
}

/** Convert a non-negative BigInt to lowercase English words in the South Asian system (thousand, lakh, crore). */
function englishSouthAsianInt(value: bigint): string {
  if (value === ZERO) return EN_UNDER_20[0];

  const parts: string[] = [];

  if (value >= CRORE) {
    const crores = value / CRORE;
    const rem = value % CRORE;
    parts.push(`${englishSouthAsianInt(crores)} crore`);
    if (rem > ZERO) {
      parts.push(englishSouthAsianUnderCrore(Number(rem)));
    }
    return parts.join(" ");
  }

  return englishSouthAsianUnderCrore(Number(value));
}

function englishSouthAsianUnderCrore(n: number): string {
  const parts: string[] = [];

  const lakh = Math.floor(n / 100_000);
  const afterLakh = n % 100_000;
  const thousand = Math.floor(afterLakh / 1_000);
  const rest = afterLakh % 1_000;

  if (lakh > 0) {
    parts.push(`${englishUnder1000(lakh)} lakh`);
  }
  if (thousand > 0) {
    parts.push(`${englishUnder1000(thousand)} thousand`);
  }
  if (rest > 0) {
    parts.push(englishUnder1000(rest));
  }

  return parts.join(" ");
}

/** Convert a non-negative BigInt to lowercase English words in the International system (thousand, million, billion, ...). */
function englishInternationalInt(value: bigint): string {
  if (value === ZERO) return EN_UNDER_20[0];

  const chunks: number[] = [];
  let remaining = value;
  while (remaining > ZERO) {
    chunks.push(Number(remaining % THOUSAND));
    remaining = remaining / THOUSAND;
  }

  const parts: string[] = [];
  for (let i = chunks.length - 1; i >= 0; i--) {
    const chunk = chunks[i];
    if (chunk === 0) continue;
    const words = englishUnder1000(chunk);
    const scale = EN_INTL_SCALES[i];
    parts.push(scale ? `${words} ${scale}` : words);
  }

  return parts.join(" ");
}

/** Convert 0..999 to Bangla words using explicit 0-99 lookup and "একশ/দুইশ/তিনশ" style for hundreds. */
function banglaUnder1000(n: number): string {
  if (n === 0) return "";
  if (n < 100) return BANGLA_0_TO_99[n];

  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  const hundredWord = `${BANGLA_0_TO_99[hundreds]}${BANGLA_SCALES.hundredSuffix}`;
  return rem > 0 ? `${hundredWord} ${BANGLA_0_TO_99[rem]}` : hundredWord;
}

function banglaUnderCrore(n: number, lakhWord: BanglaLakhStyle): string {
  const parts: string[] = [];

  const lakh = Math.floor(n / 100_000);
  const afterLakh = n % 100_000;
  const thousand = Math.floor(afterLakh / 1_000);
  const rest = afterLakh % 1_000;

  if (lakh > 0) {
    parts.push(`${BANGLA_0_TO_99[lakh]} ${lakhWord}`);
  }
  if (thousand > 0) {
    parts.push(`${BANGLA_0_TO_99[thousand]} ${BANGLA_SCALES.thousand}`);
  }
  if (rest > 0) {
    parts.push(banglaUnder1000(rest));
  }

  return parts.join(" ");
}

/** Convert a non-negative BigInt to Bangla words using the South Asian system (হাজার, লক্ষ/লাখ, কোটি). */
export function convertIntegerToBangla(
  value: bigint,
  lakhWord: BanglaLakhStyle = "লক্ষ"
): string {
  if (value === ZERO) return BANGLA_0_TO_99[0];

  if (value >= CRORE) {
    const crores = value / CRORE;
    const rem = value % CRORE;
    const parts = [`${convertIntegerToBangla(crores, lakhWord)} ${BANGLA_SCALES.crore}`];
    if (rem > ZERO) {
      parts.push(banglaUnderCrore(Number(rem), lakhWord));
    }
    return parts.join(" ");
  }

  return banglaUnderCrore(Number(value), lakhWord);
}

/** Convert a non-negative BigInt to lowercase English words in the selected system. */
export function convertIntegerToEnglish(
  value: bigint,
  system: EnglishNumberSystem = "south-asian"
): string {
  return system === "international"
    ? englishInternationalInt(value)
    : englishSouthAsianInt(value);
}

/**
 * Pure string/BigInt half-up rounding of decimal digits to 2 paisa places (0..99).
 * Handles carry into the Taka integer part (e.g. 1250.996 -> 1251 Taka, 0 Paisa).
 */
function splitTakaAndPaisa(
  integerPart: string,
  decimalPart: string
): { taka: bigint; paisa: number; rounded: boolean } {
  let taka = BigInt(integerPart);
  if (!decimalPart) {
    return { taka, paisa: 0, rounded: false };
  }

  if (decimalPart.length === 1) {
    return { taka, paisa: Number(decimalPart) * 10, rounded: false };
  }

  const firstTwo = Number(decimalPart.slice(0, 2));
  if (decimalPart.length === 2) {
    return { taka, paisa: firstTwo, rounded: false };
  }

  const thirdDigit = Number(decimalPart[2]);
  const extraNonZero = /[1-9]/.test(decimalPart.slice(2));
  let paisa = firstTwo;
  if (thirdDigit >= 5) {
    paisa += 1;
    if (paisa === 100) {
      taka += ONE;
      paisa = 0;
    }
  }

  return { taka, paisa, rounded: extraNonZero };
}

function buildInsights(params: {
  intBig: bigint;
  currencyMode: boolean;
  englishSystem: EnglishNumberSystem;
  paisaRounded: boolean;
  isNegative: boolean;
}): SmartInsight[] {
  const insights: SmartInsight[] = [];

  if (params.paisaRounded) {
    insights.push({
      id: "paisa-rounded",
      tone: "info",
      titleEn: "Rounded to 2 decimal places for Paisa",
      titleBn: "পয়সার জন্য ২ দশমিক ঘর পর্যন্ত রাউন্ড করা হয়েছে",
      bodyEn:
        "In Taka currency mode, sub-paisa digits beyond 2 decimal places are rounded to the nearest paisa for bank cheques and invoices.",
      bodyBn:
        "টাকা মোডে ২ দশমিক ঘরের পরের অঙ্ক ব্যাংক চেক ও ইনভয়েসের নিয়ম অনুযায়ী নিকটতম পয়সায় রাউন্ড করা হয়েছে।",
    });
  }

  if (params.currencyMode && params.isNegative) {
    insights.push({
      id: "negative-currency",
      tone: "warning",
      titleEn: "Negative amount in Taka mode",
      titleBn: "টাকা মোডে ঋণাত্মক অঙ্ক",
      bodyEn:
        "Bank cheques only accept positive amounts. Use negative Taka wording for credit notes, debit adjustments, or accounting ledgers.",
      bodyBn:
        "ব্যাংক চেকে কেবল ধনাত্মক অঙ্ক লেখা যায়। ক্রেডিট নোট বা হিসাবের সমন্বয়ের জন্য ঋণাত্মক অঙ্ক ব্যবহার করুন।",
    });
  }

  if (params.intBig >= LAKH && params.intBig < CRORE) {
    insights.push({
      id: "lakh-comparison",
      tone: "info",
      titleEn: "South Asian vs International grouping",
      titleBn: "দক্ষিণ এশীয় বনাম আন্তর্জাতিক পদ্ধতি",
      bodyEn:
        params.englishSystem === "south-asian"
          ? "1 Lakh equals 100 Thousand (1,00,000), and 10 Lakh equals 1 Million (1,000,000). Switch the English system toggle above to view International wording."
          : "In Bangladesh, 100 Thousand is written as 1 Lakh (1,00,000) and 1 Million as 10 Lakh. Switch to South Asian for local cheques and deeds.",
      bodyBn:
        params.englishSystem === "south-asian"
          ? "১ লক্ষ মানে ১০০ হাজার (১,০০,০০০) এবং ১০ লক্ষ মানে ১ মিলিয়ন। আন্তর্জাতিক পদ্ধতি দেখতে উপরের টগল পরিবর্তন করুন।"
          : "বাংলাদেশে ১০০ হাজারকে ১ লক্ষ (১,০০,০০০) এবং ১ মিলিয়নকে ১০ লক্ষ লেখা হয়। চেক বা দলিলের জন্য দক্ষিণ এশীয় পদ্ধতি ব্যবহার করুন।",
    });
  } else if (params.intBig >= CRORE) {
    insights.push({
      id: "crore-comparison",
      tone: "info",
      titleEn: "1 Crore = 10 Million",
      titleBn: "১ কোটি = ১০ মিলিয়ন",
      bodyEn:
        "In the South Asian system used in Bangladesh, 1 Crore (1,00,00,000) equals 10 Million, and 100 Crore equals 1 Billion.",
      bodyBn:
        "বাংলাদেশে প্রচলিত দক্ষিণ এশীয় পদ্ধতিতে ১ কোটি (১,০০,০০,০০০) = ১০ মিলিয়ন এবং ১০০ কোটি = ১ বিলিয়ন।",
    });
  }

  return insights;
}

/**
 * Main entry point: convert any numeric string (Bangla, English, or mixed digits)
 * into Bangla and English words using BigInt-safe string arithmetic.
 */
export function convertNumberToWords(
  rawInput: string,
  options: Partial<NumberToWordsOptions> = {}
): NumberToWordsResult {
  const englishSystem: EnglishNumberSystem = options.englishSystem ?? "south-asian";
  const banglaLakhStyle: BanglaLakhStyle = options.banglaLakhStyle ?? "লক্ষ";
  const currencyMode = options.currencyMode ?? false;

  const parsed = parseNumberInput(rawInput);
  if (parsed.status !== "valid") {
    return parsed;
  }

  const { isNegative, integerPart, decimalPart } = parsed;
  const intBig = BigInt(integerPart);

  let banglaWords: string;
  let englishWords: string;
  let paisaRounded = false;
  let previewInt = integerPart;
  let previewDec = decimalPart;

  if (currencyMode) {
    const { taka, paisa, rounded } = splitTakaAndPaisa(integerPart, decimalPart);
    paisaRounded = rounded;
    previewInt = taka.toString();
    previewDec = decimalPart ? String(paisa).padStart(2, "0") : "";

    const effectiveNegative = isNegative && (taka > ZERO || paisa > 0);
    const bnSign = effectiveNegative ? `${BANGLA_SCALES.minus} ` : "";
    const enSign = effectiveNegative ? "minus " : "";

    // Bangla currency wording
    if (taka === ZERO && paisa === 0) {
      banglaWords = `${BANGLA_0_TO_99[0]} ${BANGLA_SCALES.taka} ${BANGLA_SCALES.only}`;
    } else if (taka === ZERO && paisa > 0) {
      banglaWords = `${bnSign}${BANGLA_0_TO_99[paisa]} ${BANGLA_SCALES.paisa} ${BANGLA_SCALES.only}`;
    } else if (paisa === 0) {
      banglaWords = `${bnSign}${convertIntegerToBangla(taka, banglaLakhStyle)} ${BANGLA_SCALES.taka} ${BANGLA_SCALES.only}`;
    } else {
      banglaWords = `${bnSign}${convertIntegerToBangla(taka, banglaLakhStyle)} ${BANGLA_SCALES.taka} ${BANGLA_0_TO_99[paisa]} ${BANGLA_SCALES.paisa} ${BANGLA_SCALES.only}`;
    }

    // English currency wording
    if (taka === ZERO && paisa === 0) {
      englishWords = "Zero Taka only";
    } else if (taka === ZERO && paisa > 0) {
      englishWords = capitalizeFirst(
        `${enSign}${englishUnder1000(paisa)} Paisa only`
      );
    } else if (paisa === 0) {
      englishWords = capitalizeFirst(
        `${enSign}${convertIntegerToEnglish(taka, englishSystem)} Taka only`
      );
    } else {
      englishWords = capitalizeFirst(
        `${enSign}${convertIntegerToEnglish(taka, englishSystem)} Taka and ${englishUnder1000(paisa)} Paisa only`
      );
    }
  } else {
    const bnParts: string[] = [];
    if (isNegative) bnParts.push(BANGLA_SCALES.minus);
    bnParts.push(convertIntegerToBangla(intBig, banglaLakhStyle));
    if (decimalPart) {
      bnParts.push(BANGLA_SCALES.decimalPoint);
      for (const ch of decimalPart) {
        bnParts.push(BANGLA_0_TO_99[Number(ch)]);
      }
    }
    banglaWords = bnParts.join(" ");

    const enParts: string[] = [];
    if (isNegative) enParts.push("minus");
    enParts.push(convertIntegerToEnglish(intBig, englishSystem));
    if (decimalPart) {
      enParts.push("point");
      for (const ch of decimalPart) {
        enParts.push(EN_UNDER_20[Number(ch)]);
      }
    }
    englishWords = capitalizeFirst(enParts.join(" "));
  }

  const previewIsNegative =
    isNegative &&
    (BigInt(previewInt) > ZERO ||
      (previewDec !== "" && !/^0+$/.test(previewDec)));

  const groupedSouthAsianEn = formatSouthAsianDigits(
    previewInt,
    previewDec,
    previewIsNegative
  );
  const groupedSouthAsianBn = toBanglaDigits(groupedSouthAsianEn);
  const groupedInternationalEn = formatInternationalDigits(
    previewInt,
    previewDec,
    previewIsNegative
  );

  return {
    status: "valid",
    banglaWords,
    englishWords,
    groupedSouthAsianEn,
    groupedSouthAsianBn,
    groupedInternationalEn,
    isNegative,
    integerPart: previewInt,
    decimalPart: previewDec,
    paisaRounded,
    smartInsights: buildInsights({
      intBig,
      currencyMode,
      englishSystem,
      paisaRounded,
      isNegative,
    }),
  };
}
