import { describe, expect, it } from "vitest";
import {
  calculateGoldPrice,
  formatGoldBDT,
  formatWeightLabel,
  GOLD_UNITS,
} from "./goldPrice";

describe("calculateGoldPrice — traditional Bangladeshi measurement system", () => {
  it("converts 1 Bhori accurately into Ana, Roti, Point, and Grams", () => {
    const res = calculateGoldPrice({
      bhori: 1,
      pricePerBhori: 180_000,
    });

    expect(res.status).toBe("ready");
    expect(res.totalBhori).toBe(1);
    expect(res.totalAna).toBe(GOLD_UNITS.ANA_PER_BHORI); // 16
    expect(res.totalRoti).toBe(GOLD_UNITS.ROTI_PER_BHORI); // 96
    expect(res.totalPoint).toBe(GOLD_UNITS.POINT_PER_BHORI); // 960
    expect(res.totalGrams).toBe(11.664);
    expect(res.goldValue).toBe(180_000);
    expect(res.totalMakingCharge).toBe(0);
    expect(res.finalTotal).toBe(180_000);
  });

  it("converts single Ana, Roti, and Point units exactly", () => {
    const oneAna = calculateGoldPrice({ ana: 1, pricePerBhori: 160_000 });
    expect(oneAna.totalPoint).toBe(60);
    expect(oneAna.totalRoti).toBe(6);
    expect(oneAna.totalBhori).toBe(0.0625);
    expect(oneAna.totalGrams).toBe(0.729);
    expect(oneAna.goldValue).toBe(10_000);

    const oneRoti = calculateGoldPrice({ roti: 1, pricePerBhori: 96_000 });
    expect(oneRoti.totalPoint).toBe(10);
    expect(oneRoti.totalRoti).toBe(1);
    expect(oneRoti.totalGrams).toBe(0.1215);
    expect(oneRoti.goldValue).toBe(1_000);

    const onePoint = calculateGoldPrice({ point: 1, pricePerBhori: 96_000 });
    expect(onePoint.totalPoint).toBe(1);
    expect(onePoint.totalGrams).toBe(0.01215);
    expect(onePoint.goldValue).toBe(100);
  });

  it("calculates combined Bhori, Ana, Roti, Point with optional Making Charge accurately", () => {
    // 1 Bhori 2 Ana 3 Roti 5 Point = 960 + 120 + 30 + 5 = 1115 Point
    // Total Bhori = 1115 / 960 = 1.161458...
    // Total Grams = 1115 * 0.01215 = 13.54725 g
    // Gold Value at 180,000/Bhori = (1115 * 180,000) / 960 = 209,062.50
    // Making Charge at 6,000/Bhori = (1115 * 6,000) / 960 = 6,968.75
    // Final Total = 216,031.25
    const res = calculateGoldPrice({
      bhori: 1,
      ana: 2,
      roti: 3,
      point: 5,
      pricePerBhori: 180_000,
      includeMakingCharge: true,
      makingChargePerBhori: 6_000,
    });

    expect(res.status).toBe("ready");
    expect(res.totalPoint).toBe(1115);
    expect(res.totalRoti).toBe(111.5);
    expect(res.totalAna).toBeCloseTo(18.5833, 4);
    expect(res.totalBhori).toBeCloseTo(1.161458, 6);
    expect(res.totalGrams).toBe(13.54725);
    expect(res.goldValue).toBe(209_062.5);
    expect(res.totalMakingCharge).toBe(6_968.75);
    expect(res.finalTotal).toBe(216_031.25);
    expect(res.hasSubUnitOverflow).toBe(false);
  });

  it("scales making charge proportionally for 0.5 Bhori and 8 Ana", () => {
    const halfBhori = calculateGoldPrice({
      bhori: 0.5,
      pricePerBhori: 180_000,
      includeMakingCharge: true,
      makingChargePerBhori: 6_000,
    });

    expect(halfBhori.totalPoint).toBe(480);
    expect(halfBhori.totalBhori).toBe(0.5);
    expect(halfBhori.goldValue).toBe(90_000);
    expect(halfBhori.totalMakingCharge).toBe(3_000);
    expect(halfBhori.finalTotal).toBe(93_000);

    const eightAna = calculateGoldPrice({
      ana: 8,
      pricePerBhori: 180_000,
      includeMakingCharge: true,
      makingChargePerBhori: 6_000,
    });

    expect(eightAna.totalBhori).toBe(0.5);
    expect(eightAna.totalMakingCharge).toBe(3_000);
    expect(eightAna.finalTotal).toBe(93_000);
  });

  it("excludes making charge completely when disabled even if a value is supplied", () => {
    const res = calculateGoldPrice({
      bhori: 1,
      pricePerBhori: 180_000,
      includeMakingCharge: false,
      makingChargePerBhori: 6_000,
    });

    expect(res.includeMakingCharge).toBe(false);
    expect(res.makingChargePerBhori).toBe(0);
    expect(res.totalMakingCharge).toBe(0);
    expect(res.finalTotal).toBe(180_000);
    expect(res.makingChargeSharePercent).toBe(0);
  });

  it("avoids floating-point drift on decimal combinations", () => {
    // 0.1 Bhori (96 pt) + 3.2 Ana (192 pt) = 288 pt = exact 0.3 Bhori
    const res = calculateGoldPrice({
      bhori: "0.1",
      ana: "3.2",
      pricePerBhori: "100000",
    });

    expect(res.totalPoint).toBe(288);
    expect(res.totalBhori).toBe(0.3);
    expect(res.goldValue).toBe(30_000);
    expect(res.finalTotal).toBe(30_000);
  });

  it("supports Bangla digits and comma-formatted prices", () => {
    const res = calculateGoldPrice({
      bhori: "১",
      ana: "৮",
      pricePerBhori: "১,৮০,০০০",
      includeMakingCharge: true,
      makingChargePerBhori: "৬,০০০",
    });

    expect(res.status).toBe("ready");
    expect(res.totalBhori).toBe(1.5);
    expect(res.goldValue).toBe(270_000);
    expect(res.totalMakingCharge).toBe(9_000);
    expect(res.finalTotal).toBe(279_000);
  });

  it("normalizes overflowing sub-units and produces a normalization insight", () => {
    const res = calculateGoldPrice({
      ana: 18,
      roti: 12,
      pricePerBhori: 160_000,
    });

    // 18 Ana + 2 Ana (12 Roti) = 20 Ana = 1 Bhori 4 Ana
    expect(res.hasSubUnitOverflow).toBe(true);
    expect(res.normalizedWeight).toEqual({
      bhori: 1,
      ana: 4,
      roti: 0,
      point: 0,
    });
    expect(res.totalBhori).toBe(1.25);
    expect(res.goldValue).toBe(200_000);
    expect(res.smartInsights.some((i) => i.id === "weight-normalized")).toBe(
      true
    );
  });

  it("handles empty inputs, missing price, negative values, and invalid strings gracefully", () => {
    const empty = calculateGoldPrice({});
    expect(empty.status).toBe("empty_weight");
    expect(empty.totalPoint).toBe(0);
    expect(empty.finalTotal).toBe(0);
    expect(empty.hasFieldErrors).toBe(false);

    const noPrice = calculateGoldPrice({ bhori: 1 });
    expect(noPrice.status).toBe("missing_price");
    expect(noPrice.totalPoint).toBe(960);
    expect(noPrice.totalGrams).toBe(11.664);
    expect(noPrice.finalTotal).toBe(0);

    const negative = calculateGoldPrice({
      bhori: "-1",
      ana: "abc",
      pricePerBhori: "-500",
    });
    expect(negative.hasFieldErrors).toBe(true);
    expect(negative.errors.bhori).toBe("negative");
    expect(negative.errors.ana).toBe("invalid");
    expect(negative.errors.pricePerBhori).toBe("negative");
    expect(negative.finalTotal).toBe(0);
  });

  it("supports Silver mode with identical Bangladeshi weight conversions", () => {
    const res = calculateGoldPrice({
      metal: "silver",
      bhori: 2,
      pricePerBhori: 2_500,
      includeMakingCharge: true,
      makingChargePerBhori: 300,
    });

    expect(res.metal).toBe("silver");
    expect(res.totalGrams).toBe(23.328);
    expect(res.goldValue).toBe(5_000);
    expect(res.totalMakingCharge).toBe(600);
    expect(res.finalTotal).toBe(5_600);
  });

  it("formats BDT and bilingual weight labels cleanly", () => {
    expect(formatGoldBDT(180_000, "en")).toBe("৳1,80,000");
    expect(formatGoldBDT(209_062.5, "en")).toBe("৳2,09,062.50");
    expect(formatGoldBDT(216_031.25, "bn")).toBe("৳২,১৬,০৩১.২৫");

    expect(
      formatWeightLabel({ bhori: 1, ana: 2, roti: 3, point: 5 }, "en")
    ).toBe("1 Bhori 2 Ana 3 Roti 5 Point");
    expect(
      formatWeightLabel({ bhori: 1, ana: 2, roti: 3, point: 5 }, "bn")
    ).toBe("১ ভরি ২ আনা ৩ রতি ৫ পয়েন্ট");
  });
});
