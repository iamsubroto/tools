import { describe, expect, it } from "vitest";
import { BANGLA_0_TO_99 } from "@/data/banglaNumbers";
import {
  convertNumberToWords,
  formatInternationalDigits,
  formatSouthAsianDigits,
  normalizeBanglaDigits,
} from "./numberToWords";

function expectValid(
  input: string,
  options?: Parameters<typeof convertNumberToWords>[1]
) {
  const res = convertNumberToWords(input, options);
  expect(res.status).toBe("valid");
  if (res.status !== "valid") {
    throw new Error(`Expected valid result for "${input}", got ${res.status}`);
  }
  return res;
}

describe("BANGLA_0_TO_99 lookup table", () => {
  it("contains exactly 100 unique non-empty Bangla words for 0-99", () => {
    expect(BANGLA_0_TO_99).toHaveLength(100);
    expect(new Set(BANGLA_0_TO_99).size).toBe(100);
    for (const word of BANGLA_0_TO_99) {
      expect(word.trim().length).toBeGreaterThan(0);
    }
  });

  it("matches verified spellings across all decades", () => {
    expect(BANGLA_0_TO_99[0]).toBe("শূন্য");
    expect(BANGLA_0_TO_99[5]).toBe("পাঁচ");
    expect(BANGLA_0_TO_99[7]).toBe("সাত");
    expect(BANGLA_0_TO_99[12]).toBe("বারো");
    expect(BANGLA_0_TO_99[14]).toBe("চৌদ্দ");
    expect(BANGLA_0_TO_99[19]).toBe("উনিশ");
    expect(BANGLA_0_TO_99[21]).toBe("একুশ");
    expect(BANGLA_0_TO_99[25]).toBe("পঁচিশ");
    expect(BANGLA_0_TO_99[29]).toBe("উনত্রিশ");
    expect(BANGLA_0_TO_99[35]).toBe("পঁয়ত্রিশ");
    expect(BANGLA_0_TO_99[37]).toBe("সাঁইত্রিশ");
    expect(BANGLA_0_TO_99[45]).toBe("পঁয়তাল্লিশ");
    expect(BANGLA_0_TO_99[50]).toBe("পঞ্চাশ");
    expect(BANGLA_0_TO_99[55]).toBe("পঞ্চান্ন");
    expect(BANGLA_0_TO_99[65]).toBe("পঁয়ষট্টি");
    expect(BANGLA_0_TO_99[75]).toBe("পঁচাত্তর");
    expect(BANGLA_0_TO_99[79]).toBe("উনআশি");
    expect(BANGLA_0_TO_99[85]).toBe("পঁচাশি");
    expect(BANGLA_0_TO_99[89]).toBe("উননব্বই");
    expect(BANGLA_0_TO_99[95]).toBe("পঁচানব্বই");
    expect(BANGLA_0_TO_99[99]).toBe("নিরানব্বই");
  });
});

describe("convertNumberToWords — required Bangla test cases", () => {
  it.each([
    ["0", "শূন্য"],
    ["7", "সাত"],
    ["21", "একুশ"],
    ["99", "নিরানব্বই"],
    ["100", "একশ"],
    ["101", "একশ এক"],
    ["200", "দুইশ"],
    ["345", "তিনশ পঁয়তাল্লিশ"],
    ["1000", "এক হাজার"],
    ["12345", "বারো হাজার তিনশ পঁয়তাল্লিশ"],
    ["100000", "এক লক্ষ"],
    ["10000000", "এক কোটি"],
  ])("converts %s to Bangla %s", (input, expectedBn) => {
    const res = expectValid(input);
    expect(res.banglaWords).toBe(expectedBn);
  });

  it("supports toggling Bangla lakh style between লক্ষ and লাখ", () => {
    expect(
      expectValid("100000", { banglaLakhStyle: "লক্ষ" }).banglaWords
    ).toBe("এক লক্ষ");
    expect(
      expectValid("100000", { banglaLakhStyle: "লাখ" }).banglaWords
    ).toBe("এক লাখ");
    expect(
      expectValid("2500000", { banglaLakhStyle: "লাখ" }).banglaWords
    ).toBe("পঁচিশ লাখ");
  });
});

describe("convertNumberToWords — required English test cases (South Asian & International)", () => {
  it.each([
    ["0", "Zero", "Zero"],
    ["7", "Seven", "Seven"],
    ["21", "Twenty-one", "Twenty-one"],
    ["99", "Ninety-nine", "Ninety-nine"],
    ["100", "One hundred", "One hundred"],
    ["101", "One hundred one", "One hundred one"],
    ["1000", "One thousand", "One thousand"],
    [
      "12345",
      "Twelve thousand three hundred forty-five",
      "Twelve thousand three hundred forty-five",
    ],
    ["100000", "One lakh", "One hundred thousand"],
    ["1000000", "Ten lakh", "One million"],
    ["10000000", "One crore", "Ten million"],
    ["1000000000", "One hundred crore", "One billion"],
    ["1000000000000", "One lakh crore", "One trillion"],
  ])(
    "converts %s -> South Asian: %s | International: %s",
    (input, expectedSouthAsian, expectedIntl) => {
      expect(
        expectValid(input, { englishSystem: "south-asian" }).englishWords
      ).toBe(expectedSouthAsian);
      expect(
        expectValid(input, { englishSystem: "international" }).englishWords
      ).toBe(expectedIntl);
    }
  );
});

describe("convertNumberToWords — Bangla digits, mixed digits, commas, and spaces", () => {
  it("normalizes Bangla digits and mixed digits seamlessly", () => {
    expect(normalizeBanglaDigits("১২৩৪৫")).toBe("12345");
    expect(normalizeBanglaDigits("1২,3৪5")).toBe("12,345");

    const bnInput = expectValid("১২,৩৪৫");
    expect(bnInput.banglaWords).toBe("বারো হাজার তিনশ পঁয়তাল্লিশ");
    expect(bnInput.englishWords).toBe(
      "Twelve thousand three hundred forty-five"
    );

    const mixedInput = expectValid(" 1, 00 , ০0০ ");
    expect(mixedInput.banglaWords).toBe("এক লক্ষ");
    expect(mixedInput.englishWords).toBe("One lakh");
  });
});

describe("convertNumberToWords — negatives and decimals", () => {
  it("reads decimal digits one by one in both Bangla and English", () => {
    const r1 = expectValid("12.5");
    expect(r1.banglaWords).toBe("বারো দশমিক পাঁচ");
    expect(r1.englishWords).toBe("Twelve point five");

    const r2 = expectValid("12.05");
    expect(r2.banglaWords).toBe("বারো দশমিক শূন্য পাঁচ");
    expect(r2.englishWords).toBe("Twelve point zero five");

    const r3 = expectValid(".75");
    expect(r3.banglaWords).toBe("শূন্য দশমিক সাত পাঁচ");
    expect(r3.englishWords).toBe("Zero point seven five");
  });

  it("handles negative numbers and normalizes -0 to zero", () => {
    const neg = expectValid("-12.5");
    expect(neg.banglaWords).toBe("মাইনাস বারো দশমিক পাঁচ");
    expect(neg.englishWords).toBe("Minus twelve point five");

    const negZero = expectValid("-0");
    expect(negZero.banglaWords).toBe("শূন্য");
    expect(negZero.englishWords).toBe("Zero");
  });
});

describe("convertNumberToWords — Taka currency mode (cheque & invoice)", () => {
  it("formats Taka and Paisa exactly as expected", () => {
    const r1 = expectValid("1250.50", { currencyMode: true });
    expect(r1.banglaWords).toBe(
      "এক হাজার দুইশ পঞ্চাশ টাকা পঞ্চাশ পয়সা মাত্র"
    );
    expect(r1.englishWords).toBe(
      "One thousand two hundred fifty Taka and fifty Paisa only"
    );

    // Single decimal digit .5 = 50 paisa
    const r2 = expectValid("1250.5", { currencyMode: true });
    expect(r2.banglaWords).toBe(
      "এক হাজার দুইশ পঞ্চাশ টাকা পঞ্চাশ পয়সা মাত্র"
    );
    expect(r2.englishWords).toBe(
      "One thousand two hundred fifty Taka and fifty Paisa only"
    );

    // Whole Taka (no paisa)
    const r3 = expectValid("5,00,000", { currencyMode: true });
    expect(r3.banglaWords).toBe("পাঁচ লক্ষ টাকা মাত্র");
    expect(r3.englishWords).toBe("Five lakh Taka only");

    // Paisa only (0.75)
    const r4 = expectValid("0.75", { currencyMode: true });
    expect(r4.banglaWords).toBe("পঁচাত্তর পয়সা মাত্র");
    expect(r4.englishWords).toBe("Seventy-five Paisa only");

    // Zero Taka
    const r5 = expectValid("0", { currencyMode: true });
    expect(r5.banglaWords).toBe("শূন্য টাকা মাত্র");
    expect(r5.englishWords).toBe("Zero Taka only");
  });

  it("rounds sub-paisa decimals safely with BigInt carry (no float errors)", () => {
    const r1 = expectValid("1250.567", { currencyMode: true });
    expect(r1.paisaRounded).toBe(true);
    expect(r1.banglaWords).toBe(
      "এক হাজার দুইশ পঞ্চাশ টাকা সাতান্ন পয়সা মাত্র"
    );
    expect(r1.englishWords).toBe(
      "One thousand two hundred fifty Taka and fifty-seven Paisa only"
    );

    const carry = expectValid("999999999999999.996", {
      currencyMode: true,
      englishSystem: "international",
    });
    expect(carry.paisaRounded).toBe(true);
    expect(carry.integerPart).toBe("1000000000000000");
    expect(carry.englishWords).toBe("One quadrillion Taka only");
  });
});

describe("convertNumberToWords — BigInt-safe very large numbers (>= 10^15)", () => {
  it("preserves exact last digits beyond Number.MAX_SAFE_INTEGER (2^53 - 1)", () => {
    // 9007199254740993 cannot be represented accurately in JS Number (loses the trailing 3)
    const exact = expectValid("9007199254740993", {
      englishSystem: "international",
    });
    expect(exact.englishWords).toMatch(/nine hundred ninety-three$/);
    expect(exact.banglaWords).toMatch(/নয়শ তিরানব্বই$/);
    expect(exact.groupedSouthAsianEn).toBe("9,00,71,99,25,47,40,993");
  });

  it("converts 10^15 and 10^18 accurately in both systems", () => {
    const q = expectValid("1000000000000000", {
      englishSystem: "international",
    });
    expect(q.englishWords).toBe("One quadrillion");
    expect(q.banglaWords).toBe("দশ কোটি কোটি");

    const qSouthAsian = expectValid("1000000000000000", {
      englishSystem: "south-asian",
    });
    expect(qSouthAsian.englishWords).toBe("Ten crore crore");

    const quint = expectValid("1000000000000000000", {
      englishSystem: "international",
    });
    expect(quint.englishWords).toBe("One quintillion");
  });
});

describe("Digit grouping helpers & validation", () => {
  it("formats South Asian and International digit groupings cleanly from strings", () => {
    expect(formatSouthAsianDigits("12345678")).toBe("1,23,45,678");
    expect(formatSouthAsianDigits("12345678", "50", true)).toBe(
      "-1,23,45,678.50"
    );
    expect(formatInternationalDigits("12345678")).toBe("12,345,678");
  });

  it("returns friendly validation errors for invalid inputs", () => {
    expect(convertNumberToWords("").status).toBe("empty");
    expect(convertNumberToWords("   ").status).toBe("empty");
    expect(convertNumberToWords("-").status).toBe("incomplete");

    const letters = convertNumberToWords("12abc");
    expect(letters.status).toBe("error");
    if (letters.status === "error") {
      expect(letters.code).toBe("invalid-characters");
    }

    const multiDot = convertNumberToWords("12.3.4");
    expect(multiDot.status).toBe("error");
    if (multiDot.status === "error") {
      expect(multiDot.code).toBe("multiple-decimals");
    }

    const badComma = convertNumberToWords("12.3,4");
    expect(badComma.status).toBe("error");
    if (badComma.status === "error") {
      expect(badComma.code).toBe("invalid-comma-placement");
    }

    const tooBig = convertNumberToWords("1" + "0".repeat(25));
    expect(tooBig.status).toBe("error");
    if (tooBig.status === "error") {
      expect(tooBig.code).toBe("too-large");
    }
  });
});
