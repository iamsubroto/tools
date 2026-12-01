import { describe, expect, it } from "vitest";
import rawRates from "@/data/rates.json";
import { ratesSchema } from "@/data/rates.schema";
import { calculateBdGovPension } from "./bdGovPension";

const config = ratesSchema.parse(rawRates).govtPensionBd;

describe("calculateBdGovPension — Bangladesh Govt Retirement & Pension Rules", () => {
  it("calculates full 25+ year superannuation retirement accurately without double-counting", () => {
    // Last Basic = 50,000 | 25 yrs -> 90% gross = 45,000
    // Mandatory 50% surrender = 22,500 -> Gratuity = 22,500 * 230 = 5,175,000
    // Monthly Net Pension = 22,500 + Medical (<65: 1,500) = 24,000
    // Leave: 900 days LAP - 360 days PRL = 540 days = 18 months -> Lump Grant = 50,000 * 18 = 900,000
    // Deductions: 75,000
    // Gross One-Time = 5,175,000 + 900,000 = 6,075,000
    // Net One-Time = 6,075,000 - 75,000 = 6,000,000
    const res = calculateBdGovPension({
      lastBasicSalary: 50_000,
      serviceYears: 25,
      serviceMonths: 0,
      retirementType: "superannuation",
      retirementDate: "2026-12-31",
      earnedLeaveLapDays: 900,
      earnedLeaveLhapDays: 0,
      deductPrlFromLeave: true,
      prlMonths: 12,
      retireeAge: 60,
      isBkkbEnlisted: true,
      govDuesDeduction: 75_000,
      config,
    });

    expect(res.eligibility.isPensionEligible).toBe(true);
    expect(res.pension.pensionRatePercent).toBe(90);
    expect(res.pension.grossMonthlyPension).toBe(45_000);
    expect(res.pension.surrenderedMonthlyPension).toBe(22_500);
    expect(res.pension.monthlyNetPension).toBe(22_500);
    expect(res.pension.gratuityRatePerTaka).toBe(230);
    expect(res.pension.retirementGratuity).toBe(5_175_000);

    expect(res.leaveEncashment.encashableMonths).toBe(18);
    expect(res.leaveEncashment.lumpGrantAmount).toBe(900_000);

    // Group insurance & burial NOT included on normal superannuation
    expect(res.bkkb.groupInsuranceEligibleNow).toBe(false);
    expect(res.bkkb.groupInsuranceAmount).toBe(0);
    expect(res.bkkb.burialGrantAmount).toBe(0);

    expect(res.totals.grossOneTimeTotal).toBe(6_075_000);
    expect(res.totals.netOneTimePayable).toBe(6_000_000);

    expect(res.monthlyAllowances.medicalAllowance).toBe(1_500);
    expect(res.totals.expectedMonthlyPensionTotal).toBe(24_000);
    expect(res.annualBonuses.festivalAllowanceAnnual).toBe(45_000);
    expect(res.annualBonuses.nababarshaAllowanceAnnual).toBe(4_500);
    expect(res.totals.expectedAnnualBonusesTotal).toBe(49_500);
    expect(res.annualBonuses.estimatedNextYearNetPension).toBe(23_625);
  });

  it("applies every gratuity multiplier slab boundary accurately (265, 260, 245, 230)", () => {
    const y9 = calculateBdGovPension({
      lastBasicSalary: 20_000,
      serviceYears: 9,
      retirementType: "superannuation",
      retirementDate: "2026-08-01",
      earnedLeaveLapDays: 0,
      config,
    });
    expect(y9.pension.pensionRatePercent).toBe(33);
    expect(y9.pension.gratuityRatePerTaka).toBe(265);

    const y10 = calculateBdGovPension({
      lastBasicSalary: 20_000,
      serviceYears: 10,
      retirementType: "superannuation",
      retirementDate: "2026-08-01",
      earnedLeaveLapDays: 0,
      config,
    });
    expect(y10.pension.pensionRatePercent).toBe(36);
    expect(y10.pension.gratuityRatePerTaka).toBe(260);

    const y15 = calculateBdGovPension({
      lastBasicSalary: 20_000,
      serviceYears: 15,
      retirementType: "superannuation",
      retirementDate: "2026-08-01",
      earnedLeaveLapDays: 0,
      config,
    });
    expect(y15.pension.pensionRatePercent).toBe(54);
    expect(y15.pension.gratuityRatePerTaka).toBe(245);

    const y20 = calculateBdGovPension({
      lastBasicSalary: 20_000,
      serviceYears: 20,
      retirementType: "superannuation",
      retirementDate: "2026-08-01",
      earnedLeaveLapDays: 0,
      config,
    });
    expect(y20.pension.pensionRatePercent).toBe(72);
    expect(y20.pension.gratuityRatePerTaka).toBe(230);
  });

  it("rounds 6+ months service up to the next qualifying year, and drops <6 months", () => {
    const rounded = calculateBdGovPension({
      lastBasicSalary: 40_000,
      serviceYears: 19,
      serviceMonths: 6,
      retirementType: "superannuation",
      retirementDate: "2026-10-01",
      earnedLeaveLapDays: 0,
      config,
    });
    expect(rounded.inputs.effectiveQualifyingYears).toBe(20);
    expect(rounded.inputs.roundedUpFromMonths).toBe(true);
    expect(rounded.pension.pensionRatePercent).toBe(72);
    expect(rounded.pension.gratuityRatePerTaka).toBe(230);

    const notRounded = calculateBdGovPension({
      lastBasicSalary: 40_000,
      serviceYears: 19,
      serviceMonths: 5,
      retirementType: "superannuation",
      retirementDate: "2026-10-01",
      earnedLeaveLapDays: 0,
      config,
    });
    expect(notRounded.inputs.effectiveQualifyingYears).toBe(19);
    expect(notRounded.pension.pensionRatePercent).toBe(69);
    expect(notRounded.pension.gratuityRatePerTaka).toBe(245);
  });

  it("enforces 25-year minimum for voluntary retirement and 5-year minimum for others", () => {
    const volIneligible = calculateBdGovPension({
      lastBasicSalary: 50_000,
      serviceYears: 24,
      serviceMonths: 0,
      retirementType: "voluntary",
      retirementDate: "2026-09-01",
      earnedLeaveLapDays: 540,
      deductPrlFromLeave: false,
      config,
    });
    expect(volIneligible.eligibility.isPensionEligible).toBe(false);
    expect(volIneligible.pension.retirementGratuity).toBe(0);
    expect(volIneligible.pension.monthlyNetPension).toBe(0);

    const under5 = calculateBdGovPension({
      lastBasicSalary: 30_000,
      serviceYears: 4,
      serviceMonths: 5,
      retirementType: "superannuation",
      retirementDate: "2026-09-01",
      earnedLeaveLapDays: 100,
      config,
    });
    expect(under5.eligibility.isPensionEligible).toBe(false);
    expect(under5.pension.monthlyNetPension).toBe(0);
  });

  it("applies the July 2026 ৳10,000 minimum net pension floor vs legacy ৳3,000 floor based on retirement date", () => {
    // 10,000 basic × 21% (5 yrs) = 2,100 gross -> 1,050 raw net
    const postJuly2026 = calculateBdGovPension({
      lastBasicSalary: 10_000,
      serviceYears: 5,
      retirementType: "superannuation",
      retirementDate: "2026-07-01",
      earnedLeaveLapDays: 0,
      retireeAge: 65,
      config,
    });
    expect(postJuly2026.pension.uses2026PayOrderFloor).toBe(true);
    expect(postJuly2026.pension.minimumFloorApplied).toBe(true);
    expect(postJuly2026.pension.monthlyNetPension).toBe(10_000);
    expect(postJuly2026.monthlyAllowances.medicalAllowance).toBe(2_500);
    expect(postJuly2026.totals.expectedMonthlyPensionTotal).toBe(12_500);

    const preJuly2026 = calculateBdGovPension({
      lastBasicSalary: 10_000,
      serviceYears: 5,
      retirementType: "superannuation",
      retirementDate: "2026-06-30",
      earnedLeaveLapDays: 0,
      retireeAge: 60,
      config,
    });
    expect(preJuly2026.pension.uses2026PayOrderFloor).toBe(false);
    expect(preJuly2026.pension.monthlyNetPension).toBe(3_000);
    expect(preJuly2026.monthlyAllowances.medicalAllowance).toBe(1_500);
  });

  it("converts Half-Average Pay leave (2:1) and caps Lump Grant at 18 months; excludes Lump Grant for compulsory retirement", () => {
    // 400 LAP + (200 LHAP / 2 = 100) = 500 equivalent days - 360 PRL = 140 days = 4.67 months
    const partial = calculateBdGovPension({
      lastBasicSalary: 30_000,
      serviceYears: 20,
      retirementType: "superannuation",
      retirementDate: "2026-09-01",
      earnedLeaveLapDays: 400,
      earnedLeaveLhapDays: 200,
      deductPrlFromLeave: true,
      prlMonths: 12,
      config,
    });
    expect(partial.leaveEncashment.convertedLhapDays).toBe(100);
    expect(partial.leaveEncashment.totalEquivalentLapDays).toBe(500);
    expect(partial.leaveEncashment.encashableDays).toBe(140);
    expect(partial.leaveEncashment.encashableMonths).toBe(4.67);
    expect(partial.leaveEncashment.lumpGrantAmount).toBe(140_100);

    const compulsory = calculateBdGovPension({
      lastBasicSalary: 40_000,
      serviceYears: 25,
      retirementType: "compulsory",
      retirementDate: "2026-09-01",
      earnedLeaveLapDays: 900,
      config,
    });
    expect(compulsory.eligibility.isLumpGrantEligible).toBe(false);
    expect(compulsory.leaveEncashment.lumpGrantAmount).toBe(0);
  });

  it("includes revised BKKB Group Insurance (৳3L) & Burial Grant (৳50k) on death-in-service from Aug 19, 2025, and legacy rates prior", () => {
    const deathPost2025 = calculateBdGovPension({
      lastBasicSalary: 40_000,
      serviceYears: 15,
      retirementType: "deathInService",
      retirementDate: "2025-08-19",
      earnedLeaveLapDays: 360,
      isBkkbEnlisted: true,
      config,
    });
    expect(deathPost2025.bkkb.usesRevised2025Rates).toBe(true);
    expect(deathPost2025.bkkb.groupInsuranceEligibleNow).toBe(true);
    expect(deathPost2025.bkkb.groupInsuranceAmount).toBe(300_000);
    expect(deathPost2025.bkkb.burialGrantAmount).toBe(50_000);
    expect(deathPost2025.bkkb.monthlyWelfareAmount).toBe(3_000);
    // Death in service does NOT deduct PRL from leave balance
    expect(deathPost2025.leaveEncashment.prlDeductedDays).toBe(0);
    expect(deathPost2025.leaveEncashment.encashableMonths).toBe(12);
    expect(deathPost2025.leaveEncashment.lumpGrantAmount).toBe(480_000);

    const deathPre2025 = calculateBdGovPension({
      lastBasicSalary: 40_000,
      serviceYears: 15,
      retirementType: "deathInService",
      retirementDate: "2025-08-18",
      earnedLeaveLapDays: 360,
      isBkkbEnlisted: true,
      config,
    });
    expect(deathPre2025.bkkb.usesRevised2025Rates).toBe(false);
    expect(deathPre2025.bkkb.groupInsuranceAmount).toBe(200_000);
    expect(deathPre2025.bkkb.burialGrantAmount).toBe(30_000);
    expect(deathPre2025.bkkb.monthlyWelfareAmount).toBe(2_000);
  });
});
