import { describe, expect, it } from "vitest";
import rawRates from "./rates.json";
import { ratesSchema } from "./rates.schema";

describe("rates.json schema validation", () => {
  it("conforms strictly to ratesSchema", () => {
    const parsed = ratesSchema.safeParse(rawRates);
    expect(parsed.success).toBe(true);
  });

  it("contains all 4 Bangladesh Sanchayapatra schemes with valid year-wise schedules", () => {
    const parsed = ratesSchema.parse(rawRates);
    const { schemes } = parsed.sanchayapatra;
    expect(schemes.paribar.tier1.yearWiseRates).toHaveLength(
      schemes.paribar.termYears
    );
    expect(schemes.pensioner.tier1.yearWiseRates).toHaveLength(
      schemes.pensioner.termYears
    );
    expect(schemes.threeMonth.tier1.yearWiseRates).toHaveLength(
      schemes.threeMonth.termYears
    );
    expect(schemes.fiveYear.tier1.yearWiseRates).toHaveLength(
      schemes.fiveYear.termYears
    );
  });

  it("contains BD VAT presets, bank loan presets, govt job age limits, and govt pension rules", () => {
    const parsed = ratesSchema.parse(rawRates);
    expect(parsed.vatBd.standardRate).toBe(15);
    expect(parsed.vatBd.presets.length).toBeGreaterThanOrEqual(4);
    expect(parsed.loanPresetsBd.presets.length).toBe(3);
    expect(parsed.govtJobAgeLimit.generalMaxYears).toBe(32);

    const pension = parsed.govtPensionBd;
    expect(pension.pensionRateTable).toHaveLength(21);
    expect(pension.pensionRateTable[0]).toEqual({ years: 5, ratePercent: 21 });
    expect(pension.pensionRateTable[20]).toEqual({
      years: 25,
      ratePercent: 90,
    });
    expect(pension.gratuityMultipliers.map((g) => g.ratePerTaka)).toEqual([
      265, 260, 245, 230,
    ]);
    expect(pension.mandatorySurrenderRatio).toBe(0.5);
    expect(pension.leaveEncashment.maxLumpGrantMonths).toBe(18);
    expect(pension.bkkb.groupInsuranceCurrent).toBe(300_000);
    expect(pension.references.length).toBeGreaterThanOrEqual(6);
  });
});
