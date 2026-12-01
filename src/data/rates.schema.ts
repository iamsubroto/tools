import { z } from "zod";

const sanchayapatraTierSchema = z.object({
  maturityRate: z.number().min(0).max(1),
  yearWiseRates: z.array(z.number().min(0).max(1)).min(1),
});

const sanchayapatraSchemeSchema = z.object({
  id: z.enum(["paribar", "pensioner", "threeMonth", "fiveYear"]),
  nameEn: z.string().min(1),
  nameBn: z.string().min(1),
  termYears: z.number().int().positive(),
  payoutFrequency: z.enum(["monthly", "quarterly", "maturity"]),
  payoutsPerYear: z.number().int().positive(),
  maxSingleLimit: z.number().positive(),
  eligibilityEn: z.string().min(1),
  eligibilityBn: z.string().min(1),
  taxRateUpToCutoff: z.number().min(0).max(1),
  taxRateAboveCutoff: z.number().min(0).max(1),
  tier1: sanchayapatraTierSchema,
  tier2: sanchayapatraTierSchema,
});

const vatPresetSchema = z.object({
  rate: z.number().min(0).max(100),
  labelEn: z.string().min(1),
  labelBn: z.string().min(1),
  usageEn: z.string().min(1),
  usageBn: z.string().min(1),
});

const loanPresetSchema = z.object({
  id: z.enum(["home", "car", "personal"]),
  labelEn: z.string().min(1),
  labelBn: z.string().min(1),
  amount: z.number().positive(),
  annualRate: z.number().min(0).max(50),
  tenureYears: z.number().positive().max(40),
});

const pensionRateEntrySchema = z.object({
  years: z.number().int().min(5).max(25),
  ratePercent: z.number().min(1).max(100),
});

const gratuityMultiplierSchema = z.object({
  minYears: z.number().int().min(5),
  maxYearsExclusive: z.number().int().positive().nullable(),
  ratePerTaka: z.number().positive(),
  labelEn: z.string().min(1),
  labelBn: z.string().min(1),
});

const officialRuleRefSchema = z.object({
  id: z.string().min(1),
  titleEn: z.string().min(1),
  titleBn: z.string().min(1),
  circularRef: z.string().min(1),
  authority: z.string().min(1),
  effectiveDate: z.string().min(1),
  lastVerified: z.string().min(1),
  sourceUrl: z.string().url(),
});

export const ratesSchema = z.object({
  meta: z.object({
    schemaVersion: z.string().min(1),
    lastGlobalAudit: z.string().min(1),
  }),
  sanchayapatra: z.object({
    lastUpdated: z.string().min(1),
    effectiveFrom: z.string().min(1),
    reviewCadence: z.string().min(1),
    officialSource: z.string().min(1),
    officialSourceUrl: z.string().url(),
    slabCutoffBdt: z.number().positive(),
    taxCutoffBdt: z.number().positive(),
    schemes: z.object({
      paribar: sanchayapatraSchemeSchema,
      pensioner: sanchayapatraSchemeSchema,
      threeMonth: sanchayapatraSchemeSchema,
      fiveYear: sanchayapatraSchemeSchema,
    }),
  }),
  vatBd: z.object({
    lastUpdated: z.string().min(1),
    officialSource: z.string().min(1),
    officialSourceUrl: z.string().url(),
    standardRate: z.number().min(0).max(100),
    presets: z.array(vatPresetSchema).min(1),
    aitPresets: z.array(z.number().min(0).max(100)).min(1),
  }),
  loanPresetsBd: z.object({
    lastUpdated: z.string().min(1),
    officialSource: z.string().min(1),
    officialSourceUrl: z.string().url(),
    presets: z.array(loanPresetSchema).min(1),
  }),
  govtJobAgeLimit: z.object({
    lastUpdated: z.string().min(1),
    officialSource: z.string().min(1),
    officialSourceUrl: z.string().url(),
    minYears: z.number().int().positive(),
    generalMaxYears: z.number().int().positive(),
    bcsMinYears: z.number().int().positive(),
    bcsMaxYears: z.number().int().positive(),
  }),
  govtPensionBd: z.object({
    lastUpdated: z.string().min(1),
    officialSource: z.string().min(1),
    officialSourceUrl: z.string().url(),
    mandatorySurrenderRatio: z.number().min(0).max(1),
    pensionRateTable: z.array(pensionRateEntrySchema).length(21),
    gratuityMultipliers: z.array(gratuityMultiplierSchema).min(4),
    minQualifyingYears: z.object({
      superannuation: z.number().int().positive(),
      voluntary: z.number().int().positive(),
      invalid: z.number().int().positive(),
      compulsory: z.number().int().positive(),
      deathInService: z.number().int().positive(),
      postAbolition: z.number().int().positive(),
    }),
    retirementAge: z.object({
      general: z.number().int().positive(),
      freedomFighter: z.number().int().positive(),
    }),
    minimumMonthlyNetPension: z.object({
      currentAmount: z.number().positive(),
      currentEffectiveFrom: z.string().min(1),
      legacyAmount: z.number().positive(),
    }),
    allowances: z.object({
      medicalUnder65: z.number().nonnegative(),
      medical65AndAbove: z.number().nonnegative(),
      medicalAgeThreshold: z.number().int().positive(),
      festivalCountPerYear: z.number().int().nonnegative(),
      nababarshaPercentOfNetPension: z.number().min(0).max(100),
      annualIncrementPercent: z.number().min(0).max(100),
    }),
    leaveEncashment: z.object({
      maxPrlMonths: z.number().int().positive(),
      maxLumpGrantMonths: z.number().int().positive(),
      daysPerMonth: z.number().int().positive(),
      halfPayConversionRatio: z.number().int().positive(),
    }),
    bkkb: z.object({
      revisionEffectiveFrom: z.string().min(1),
      groupInsuranceCurrent: z.number().positive(),
      groupInsuranceLegacy: z.number().positive(),
      monthlyWelfareCurrent: z.number().positive(),
      monthlyWelfareLegacy: z.number().positive(),
      monthlyWelfareMaxYears: z.number().int().positive(),
      postRetirementDeathEligibilityYears: z.number().int().positive(),
      burialGrantEmployeeCurrent: z.number().positive(),
      burialGrantEmployeeLegacy: z.number().positive(),
      burialGrantDependent: z.number().positive(),
      medicalAidGeneralMax: z.number().positive(),
      medicalAidCriticalMax: z.number().positive(),
    }),
    references: z.array(officialRuleRefSchema).min(5),
  }),
});

export type RatesConfig = z.infer<typeof ratesSchema>;
export type SanchayapatraConfig = RatesConfig["sanchayapatra"];
export type SanchayapatraSchemeConfig = z.infer<
  typeof sanchayapatraSchemeSchema
>;
export type VatBdConfig = RatesConfig["vatBd"];
export type LoanPresetsBdConfig = RatesConfig["loanPresetsBd"];
export type GovtJobAgeLimitConfig = RatesConfig["govtJobAgeLimit"];
export type GovtPensionBdConfig = RatesConfig["govtPensionBd"];
export type OfficialRuleReference = z.infer<typeof officialRuleRefSchema>;
