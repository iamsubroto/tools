"use client";

import { useId, useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  Calculator,
  Check,
  Coins,
  Copy,
  Gem,
  Info,
  Link2,
  Printer,
  RotateCcw,
  Scale,
  Sparkles,
} from "lucide-react";
import {
  calculateGoldPrice,
  formatCleanDecimal,
  formatGoldBDT,
  formatWeightLabel,
  GOLD_UNITS,
  type PreciousMetal,
} from "@/lib/calculators/goldPrice";
import { formatBDTInWords, toBanglaDigits } from "@/lib/formatters";
import { useLanguage } from "@/i18n/LanguageContext";

const card =
  "rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900";
const ghostBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

interface WeightPreset {
  id: string;
  labelEn: string;
  labelBn: string;
  bhori: string;
  ana: string;
  roti: string;
  point: string;
}

const WEIGHT_PRESETS: WeightPreset[] = [
  {
    id: "1-bhori",
    labelEn: "1 Bhori",
    labelBn: "১ ভরি",
    bhori: "1",
    ana: "",
    roti: "",
    point: "",
  },
  {
    id: "half-bhori",
    labelEn: "8 Ana (½ Bhori)",
    labelBn: "৮ আনা (আধা ভরি)",
    bhori: "",
    ana: "8",
    roti: "",
    point: "",
  },
  {
    id: "1-ana",
    labelEn: "1 Ana",
    labelBn: "১ আনা",
    bhori: "",
    ana: "1",
    roti: "",
    point: "",
  },
  {
    id: "1-roti",
    labelEn: "1 Roti",
    labelBn: "১ রতি",
    bhori: "",
    ana: "",
    roti: "1",
    point: "",
  },
  {
    id: "1-point",
    labelEn: "1 Point",
    labelBn: "১ পয়েন্ট",
    bhori: "",
    ana: "",
    roti: "",
    point: "1",
  },
];

const PRICE_STORAGE_KEYS: Record<PreciousMetal, string> = {
  gold: "toolsbd_gold_price_per_bhori",
  silver: "toolsbd_silver_price_per_bhori",
};
const PRICE_CHANGE_EVENT = "toolsbd-metal-price-change";
const memoryPrices: Record<PreciousMetal, string> = { gold: "", silver: "" };

function subscribeStoredPrice(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(PRICE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PRICE_CHANGE_EVENT, callback);
  };
}

function getStoredPriceSnapshot(metal: PreciousMetal): string {
  try {
    return window.localStorage.getItem(PRICE_STORAGE_KEYS[metal]) ?? "";
  } catch {
    return memoryPrices[metal];
  }
}

function getServerPriceSnapshot(): string {
  return "";
}

function setStoredPrice(metal: PreciousMetal, value: string): void {
  memoryPrices[metal] = value;
  try {
    if (value === "") {
      window.localStorage.removeItem(PRICE_STORAGE_KEYS[metal]);
    } else {
      window.localStorage.setItem(PRICE_STORAGE_KEYS[metal], value);
    }
  } catch {
    // Ignore storage access errors in private mode; memoryPrices fallback handles it
  }
  window.dispatchEvent(new Event(PRICE_CHANGE_EVENT));
}

function blockNegativeKey(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key === "-" || e.key === "e" || e.key === "E" || e.key === "+") {
    e.preventDefault();
  }
}

export function GoldPriceCalculatorClient() {
  const { locale } = useLanguage();
  const isBn = locale === "bn";
  const t = (en: string, bn: string) => (isBn ? bn : en);

  const bhoriId = useId();
  const anaId = useId();
  const rotiId = useId();
  const pointId = useId();
  const priceId = useId();
  const makingSwitchId = useId();
  const makingInputId = useId();

  const [metal, setMetal] = useState<PreciousMetal>("gold");
  const [bhoriText, setBhoriText] = useState<string>("");
  const [anaText, setAnaText] = useState<string>("");
  const [rotiText, setRotiText] = useState<string>("");
  const [pointText, setPointText] = useState<string>("");
  const priceText = useSyncExternalStore(
    subscribeStoredPrice,
    () => getStoredPriceSnapshot(metal),
    getServerPriceSnapshot
  );
  const setPriceText = (next: string) => setStoredPrice(metal, next);
  const [includeMakingCharge, setIncludeMakingCharge] =
    useState<boolean>(false);
  const [makingChargeText, setMakingChargeText] = useState<string>("");
  const [copied, setCopied] = useState<"summary" | "result" | "link" | null>(
    null
  );

  const result = useMemo(
    () =>
      calculateGoldPrice({
        metal,
        bhori: bhoriText,
        ana: anaText,
        roti: rotiText,
        point: pointText,
        pricePerBhori: priceText,
        includeMakingCharge,
        makingChargePerBhori: makingChargeText,
      }),
    [
      metal,
      bhoriText,
      anaText,
      rotiText,
      pointText,
      priceText,
      includeMakingCharge,
      makingChargeText,
    ]
  );

  const isGold = metal === "gold";
  const metalNameEn = isGold ? "Gold" : "Silver";
  const metalNameBn = isGold ? "স্বর্ণ" : "রূপা";
  const fmtMoney = (v: number) => formatGoldBDT(v, locale);
  const fmtNum = (v: number, maxDecimals = 4) =>
    formatCleanDecimal(v, { maxDecimals, locale });

  const enteredWeightLabel = formatWeightLabel(result.enteredWeight, locale);
  const normalizedWeightLabel = formatWeightLabel(
    result.normalizedWeight,
    locale
  );

  const flashCopied = (kind: "summary" | "result" | "link") => {
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const buildSummaryText = (): string => {
    const labelMetal = isBn ? metalNameBn : metalNameEn;
    const lines = [
      isBn
        ? `${labelMetal} দাম হিসাব — Tools BD`
        : `${labelMetal} Price Calculation — Tools BD`,
      `${t("Weight", "ওজন")}: ${enteredWeightLabel}`,
      `${t("Total Weight", "মোট ওজন")}: ${fmtNum(result.totalBhori, 4)} ${t("Bhori", "ভরি")} (${fmtNum(result.totalPoint, 2)} ${t("Point", "পয়েন্ট")} · ${fmtNum(result.totalGrams, 4)} ${t("g", "গ্রাম")})`,
    ];

    if (result.status === "ready") {
      lines.push(
        `${t("Price per Bhori", "প্রতি ভরির দাম")}: ${fmtMoney(result.pricePerBhori)}`,
        `${isGold ? t("Gold Value", "মোট স্বর্ণের দাম") : t("Silver Value", "মোট রূপার দাম")}: ${fmtMoney(result.goldValue)}`
      );
      if (result.includeMakingCharge) {
        lines.push(
          `${t("Making Charge per Bhori", "প্রতি ভরি মজুরি")}: ${fmtMoney(result.makingChargePerBhori)}`,
          `${t("Total Making Charge", "মোট মজুরি")}: ${fmtMoney(result.totalMakingCharge)}`
        );
      }
      lines.push(`${t("Final Total", "সর্বমোট মূল্য")}: ${fmtMoney(result.finalTotal)}`);
    }

    return lines.join("\n");
  };

  const handleCopySummary = async (kind: "summary" | "result") => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      flashCopied(kind);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("metal", metal);
      if (result.enteredWeight.bhori > 0) {
        url.searchParams.set("bhori", String(result.enteredWeight.bhori));
      } else {
        url.searchParams.delete("bhori");
      }
      if (result.enteredWeight.ana > 0) {
        url.searchParams.set("ana", String(result.enteredWeight.ana));
      } else {
        url.searchParams.delete("ana");
      }
      if (result.enteredWeight.roti > 0) {
        url.searchParams.set("roti", String(result.enteredWeight.roti));
      } else {
        url.searchParams.delete("roti");
      }
      if (result.enteredWeight.point > 0) {
        url.searchParams.set("point", String(result.enteredWeight.point));
      } else {
        url.searchParams.delete("point");
      }
      if (result.pricePerBhori > 0) {
        url.searchParams.set("price", String(result.pricePerBhori));
      } else {
        url.searchParams.delete("price");
      }
      if (result.includeMakingCharge && result.makingChargePerBhori > 0) {
        url.searchParams.set("making", String(result.makingChargePerBhori));
      } else {
        url.searchParams.delete("making");
      }
      await navigator.clipboard.writeText(url.toString());
      flashCopied("link");
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleApplyPreset = (preset: WeightPreset) => {
    setBhoriText(preset.bhori);
    setAnaText(preset.ana);
    setRotiText(preset.roti);
    setPointText(preset.point);
  };

  const handleReset = () => {
    setBhoriText("");
    setAnaText("");
    setRotiText("");
    setPointText("");
    setPriceText("");
    setIncludeMakingCharge(false);
    setMakingChargeText("");
  };

  const isPresetActive = (p: WeightPreset) =>
    bhoriText === p.bhori &&
    anaText === p.ana &&
    rotiText === p.roti &&
    pointText === p.point;

  const getFieldErrorText = (err?: "negative" | "invalid") => {
    if (err === "negative") {
      return t("Negative values are not allowed.", "ঋণাত্মক মান গ্রহণযোগ্য নয়।");
    }
    if (err === "invalid") {
      return t("Enter a valid positive number.", "সঠিক ধনাত্মক সংখ্যা লিখুন।");
    }
    return null;
  };

  const accentFocusClass = isGold
    ? "focus:border-amber-500 focus:ring-amber-500/15"
    : "focus:border-slate-500 focus:ring-slate-500/15";

  const weightInputs = [
    {
      id: bhoriId,
      key: "bhori" as const,
      labelEn: "Bhori",
      labelBn: "ভরি",
      subLabel: isBn ? "Bhori" : "ভরি",
      value: bhoriText,
      onChange: setBhoriText,
      placeholder: isBn ? "০" : "0",
      hint: isBn ? "১ ভরি = ১৬ আনা" : "1 Bhori = 16 Ana",
      error: result.errors.bhori,
    },
    {
      id: anaId,
      key: "ana" as const,
      labelEn: "Ana",
      labelBn: "আনা",
      subLabel: isBn ? "Ana" : "আনা",
      value: anaText,
      onChange: setAnaText,
      placeholder: isBn ? "০" : "0",
      hint: isBn ? "১ আনা = ৬ রতি" : "1 Ana = 6 Roti",
      error: result.errors.ana,
    },
    {
      id: rotiId,
      key: "roti" as const,
      labelEn: "Roti",
      labelBn: "রতি",
      subLabel: isBn ? "Roti" : "রতি",
      value: rotiText,
      onChange: setRotiText,
      placeholder: isBn ? "০" : "0",
      hint: isBn ? "১ রতি = ১০ পয়েন্ট" : "1 Roti = 10 Point",
      error: result.errors.roti,
    },
    {
      id: pointId,
      key: "point" as const,
      labelEn: "Point",
      labelBn: "পয়েন্ট",
      subLabel: isBn ? "Point" : "পয়েন্ট",
      value: pointText,
      onChange: setPointText,
      placeholder: isBn ? "০" : "0",
      hint: isBn ? "৯৬০ পয়েন্ট = ১ ভরি" : "960 Point = 1 Bhori",
      error: result.errors.point,
    },
  ];

  const showZeroWeightHint =
    result.status === "empty_weight" &&
    (result.pricePerBhori > 0 || result.makingChargePerBhori > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:items-start">
      {/* Input Panel */}
      <aside className="lg:sticky lg:top-24">
        <div className={`${card} p-5 sm:p-6`}>
          {/* Gold / Silver Metal Toggle */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {t("Metal Type", "ধাতু নির্বাচন")}
            </span>
            <div
              role="group"
              aria-label={t("Select metal type", "ধাতু নির্বাচন করুন")}
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                aria-pressed={isGold}
                onClick={() => setMetal("gold")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-all ${
                  isGold
                    ? "bg-amber-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                <Gem className="h-3.5 w-3.5" aria-hidden="true" />
                {t("Gold (স্বর্ণ)", "স্বর্ণ (Gold)")}
              </button>
              <button
                type="button"
                aria-pressed={!isGold}
                onClick={() => setMetal("silver")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-all ${
                  !isGold
                    ? "bg-slate-700 text-white shadow-sm dark:bg-slate-600"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                {t("Silver (রূপা)", "রূপা (Silver)")}
              </button>
            </div>
          </div>

          {/* Weight Inputs Section */}
          <fieldset className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <legend className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                <Scale
                  className={`h-4 w-4 ${isGold ? "text-amber-600 dark:text-amber-400" : "text-slate-500 dark:text-slate-400"}`}
                  aria-hidden="true"
                />
                {isGold
                  ? t("Gold Weight", "স্বর্ণের ওজন")
                  : t("Silver Weight", "রূপার ওজন")}
              </legend>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t("Enter any combination", "যেকোনো এককে লিখুন")}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-3">
              {weightInputs.map((field) => {
                const errText = getFieldErrorText(field.error);
                return (
                  <div key={field.key}>
                    <label
                      htmlFor={field.id}
                      className="flex items-baseline justify-between gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <span>{t(field.labelEn, field.labelBn)}</span>
                      <span className="font-bangla text-[11px] font-normal text-slate-400">
                        {field.subLabel}
                      </span>
                    </label>
                    <input
                      id={field.id}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={field.value}
                      onKeyDown={blockNegativeKey}
                      onChange={(e) => field.onChange(e.target.value)}
                      placeholder={field.placeholder}
                      aria-invalid={Boolean(field.error)}
                      className={`mt-1 h-11 w-full rounded-xl border bg-white px-3.5 text-base font-bold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-4 dark:bg-slate-950 dark:text-white ${
                        field.error
                          ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
                          : `border-slate-300 dark:border-slate-700 ${accentFocusClass}`
                      }`}
                    />
                    {errText ? (
                      <p
                        role="alert"
                        className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                      >
                        {errText}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                        {field.hint}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick Weight Presets */}
            <div className="mt-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t("Quick weight presets", "দ্রুত ওজন প্রিসেট")}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {WEIGHT_PRESETS.map((preset) => {
                  const active = isPresetActive(preset);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className={`h-10 rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition-colors ${
                        active
                          ? isGold
                            ? "border-amber-600 bg-amber-600 text-white"
                            : "border-slate-700 bg-slate-700 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      {t(preset.labelEn, preset.labelBn)}
                    </button>
                  );
                })}
              </div>
            </div>

            {showZeroWeightHint && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <span>
                  {t(
                    "Please enter a weight greater than zero in Bhori, Ana, Roti, or Point.",
                    "মোট দাম হিসাব করতে ভরি, আনা, রতি বা পয়েন্টে শূন্যের চেয়ে বেশি ওজন লিখুন।"
                  )}
                </span>
              </div>
            )}
          </fieldset>

          {/* Current Price per Bhori */}
          <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
            <label
              htmlFor={priceId}
              className="flex items-baseline justify-between gap-2 text-sm font-semibold text-slate-900 dark:text-white"
            >
              <span>
                {isGold
                  ? t("Current Gold Price (per Bhori)", "প্রতি ভরি স্বর্ণের দাম")
                  : t("Current Silver Price (per Bhori)", "প্রতি ভরি রূপার দাম")}
              </span>
              <span className="font-bangla text-xs font-normal text-slate-400">
                {isBn ? "BDT / Bhori" : "প্রতি ভরির দাম"}
              </span>
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-400">
                ৳
              </span>
              <input
                id={priceId}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={priceText}
                onKeyDown={blockNegativeKey}
                onChange={(e) => setPriceText(e.target.value)}
                placeholder={
                  isGold
                    ? isBn
                      ? "যেমন: ১,৮০,০০০"
                      : "e.g. 1,80,000"
                    : isBn
                      ? "যেমন: ২,৫০০"
                      : "e.g. 2,500"
                }
                aria-invalid={Boolean(result.errors.pricePerBhori)}
                className={`h-13 w-full rounded-xl border bg-white pl-10 pr-24 text-xl font-bold tabular-nums text-slate-900 placeholder:text-base placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-4 dark:bg-slate-950 dark:text-white ${
                  result.errors.pricePerBhori
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
                    : `border-slate-300 dark:border-slate-700 ${accentFocusClass}`
                }`}
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                / {t("Bhori", "ভরি")}
              </span>
            </div>
            {result.errors.pricePerBhori ? (
              <p
                role="alert"
                className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {getFieldErrorText(result.errors.pricePerBhori)}
              </p>
            ) : (
              <p className="mt-1 min-h-[1.1rem] text-xs text-slate-500 dark:text-slate-400">
                {result.pricePerBhori > 0
                  ? `${formatBDTInWords(result.pricePerBhori, locale)} · ${t("Saved in browser", "ব্রাউজারে সংরক্ষিত")}`
                  : t(
                      "Enter today's rate manually — last entered price is saved in your browser.",
                      "আজকের বাজারদর নিজে লিখুন — সর্বশেষ দাম আপনার ব্রাউজারে সংরক্ষিত থাকবে।"
                    )}
              </p>
            )}
          </div>

          {/* Optional Making Charge */}
          <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p
                  id={makingSwitchId}
                  className="text-sm font-semibold text-slate-900 dark:text-white"
                >
                  {t("Add Making Charge", "মজুরি যোগ করুন")}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    "Optional per-Bhori charge, scaled proportionally by weight",
                    "প্রতি ভরি মজুরি — ওজন অনুযায়ী আনুপাতিক হারে যোগ হবে"
                  )}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={includeMakingCharge}
                aria-labelledby={makingSwitchId}
                onClick={() => setIncludeMakingCharge((prev) => !prev)}
                className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${
                  includeMakingCharge
                    ? isGold
                      ? "bg-amber-600"
                      : "bg-slate-700"
                    : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                    includeMakingCharge ? "translate-x-[22px]" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            {includeMakingCharge && (
              <div className="mt-3.5">
                <label
                  htmlFor={makingInputId}
                  className="flex items-baseline justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <span>
                    {t("Making Charge (per Bhori)", "প্রতি ভরি মজুরি")}
                  </span>
                  <span className="font-bangla text-[11px] font-normal text-slate-400">
                    {isBn ? "BDT / Bhori" : "মজুরি"}
                  </span>
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-semibold text-slate-400">
                    ৳
                  </span>
                  <input
                    id={makingInputId}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={makingChargeText}
                    onKeyDown={blockNegativeKey}
                    onChange={(e) => setMakingChargeText(e.target.value)}
                    placeholder={
                      isGold
                        ? isBn
                          ? "যেমন: ৬,০০০"
                          : "e.g. 6,000"
                        : isBn
                          ? "যেমন: ৩০০"
                          : "e.g. 300"
                    }
                    aria-invalid={Boolean(result.errors.makingChargePerBhori)}
                    className={`h-12 w-full rounded-xl border bg-white pl-9 pr-20 text-lg font-bold tabular-nums text-slate-900 placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-4 dark:bg-slate-950 dark:text-white ${
                      result.errors.makingChargePerBhori
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
                        : `border-slate-300 dark:border-slate-700 ${accentFocusClass}`
                    }`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                    / {t("Bhori", "ভরি")}
                  </span>
                </div>
                {result.errors.makingChargePerBhori ? (
                  <p
                    role="alert"
                    className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                  >
                    {getFieldErrorText(result.errors.makingChargePerBhori)}
                  </p>
                ) : (
                  <p className="mt-1 min-h-[1rem] text-[11px] text-slate-500 dark:text-slate-400">
                    {result.makingChargePerBhori > 0
                      ? formatBDTInWords(result.makingChargePerBhori, locale)
                      : t(
                          "Example: ৳6,000/Bhori × 0.5 Bhori = ৳3,000.",
                          "উদাহরণ: প্রতি ভরি ৳৬,০০০ হলে আধা ভরিতে ৳৩,০০০।"
                        )}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="mt-5 grid grid-cols-2 gap-2 print:hidden">
            <button
              type="button"
              onClick={() => handleCopySummary("summary")}
              disabled={result.status === "empty_weight"}
              className={`${ghostBtn} disabled:cursor-not-allowed disabled:opacity-50`}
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
                : t("Copy summary", "সারাংশ কপি")}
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
              disabled={result.status === "empty_weight"}
              className={`${ghostBtn} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              {t("Print receipt", "রসিদ প্রিন্ট")}
            </button>
            <button type="button" onClick={handleReset} className={ghostBtn}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t("Reset", "রিসেট")}
            </button>
          </div>
        </div>
      </aside>

      {/* Live Results Panel */}
      <section aria-live="polite" className="min-w-0 space-y-5">
        {/* Hero Final Payable Amount Card */}
        <article
          className={`rounded-2xl border p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors ${
            isGold
              ? "border-amber-300/80 bg-gradient-to-br from-amber-50/70 via-white to-white ring-4 ring-amber-500/5 dark:border-amber-500/30 dark:from-amber-500/10 dark:via-slate-900 dark:to-slate-900"
              : "border-slate-300/90 bg-gradient-to-br from-slate-100/70 via-white to-white ring-4 ring-slate-500/5 dark:border-slate-700 dark:from-slate-800/50 dark:via-slate-900 dark:to-slate-900"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isGold
                    ? "bg-amber-100/90 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"
                    : "bg-slate-200/80 text-slate-800 dark:bg-slate-700 dark:text-slate-200"
                }`}
              >
                {isGold
                  ? t("Gold Payable Summary", "স্বর্ণের সর্বমোট হিসাব")
                  : t("Silver Payable Summary", "রূপার সর্বমোট হিসাব")}
              </span>
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                {t("Final Payable Amount", "সর্বমোট মূল্য")}
              </p>
            </div>

            {result.status === "ready" && (
              <button
                type="button"
                onClick={() => handleCopySummary("result")}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-white hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 print:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {copied === "result" ? (
                  <Check
                    className="h-3.5 w-3.5 text-emerald-600"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copied === "result"
                  ? t("Copied", "কপি হয়েছে")
                  : t("Copy Result", "ফলাফল কপি")}
              </button>
            )}
          </div>

          {result.status === "ready" ? (
            <>
              <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white">
                {fmtMoney(result.finalTotal)}
              </p>
              <p className="mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
                {formatBDTInWords(result.finalTotal, locale)}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center rounded-lg border border-slate-200/90 bg-white/80 px-2.5 py-1 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                  {enteredWeightLabel}
                </span>
                <span className="inline-flex items-center rounded-lg border border-slate-200/90 bg-white/80 px-2.5 py-1 font-medium tabular-nums text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                  {fmtNum(result.totalBhori, 4)} {t("Bhori", "ভরি")} ·{" "}
                  {fmtNum(result.totalGrams, 4)} {t("g", "গ্রাম")}
                </span>
                {result.includeMakingCharge &&
                  result.totalMakingCharge > 0 && (
                    <span
                      className={`inline-flex items-center rounded-lg px-2.5 py-1 font-medium ${
                        isGold
                          ? "bg-amber-100/70 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"
                          : "bg-slate-200/70 text-slate-800 dark:bg-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {t("Includes making charge", "মজুরি অন্তর্ভুক্ত")}
                    </span>
                  )}
              </div>
            </>
          ) : result.status === "missing_price" ? (
            <div className="mt-2">
              <p className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {enteredWeightLabel}
              </p>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                {t(
                  `Weight conversions are ready below (${fmtNum(result.totalBhori, 4)} Bhori / ${fmtNum(result.totalGrams, 4)} g). Enter the current price per Bhori to calculate total cost.`,
                  `নিচে ওজন রূপান্তর প্রস্তুত (${fmtNum(result.totalBhori, 4)} ভরি / ${fmtNum(result.totalGrams, 4)} গ্রাম)। মোট দাম জানতে প্রতি ভরির দাম লিখুন।`
                )}
              </p>
            </div>
          ) : (
            <div className="mt-2">
              <p className="text-2xl font-bold tracking-tight text-slate-400 sm:text-3xl dark:text-slate-500">
                {isBn ? "৳০" : "৳0"}
              </p>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                {t(
                  "Enter weight in Bhori, Ana, Roti, or Point — or select a quick weight preset — along with today's price per Bhori.",
                  "ভরি, আনা, রতি বা পয়েন্টে ওজন লিখুন (অথবা দ্রুত প্রিসেট বেছে নিন) এবং প্রতি ভরির দাম দিন।"
                )}
              </p>
            </div>
          )}
        </article>

        {/* Exact Weight Conversion Grid */}
        <article className={`${card} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              {t("Exact Weight Conversion", "নির্ভুল ওজন রূপান্তর")}
            </h2>
            {result.hasSubUnitOverflow && result.totalPoint > 0 && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {t("Normalized:", "সমন্বিত:")} {normalizedWeightLabel}
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {[
              {
                labelEn: "Total Bhori",
                labelBn: "মোট ভরি",
                value: fmtNum(result.totalBhori, 4),
                unit: t("Bhori", "ভরি"),
              },
              {
                labelEn: "Total Ana",
                labelBn: "মোট আনা",
                value: fmtNum(result.totalAna, 4),
                unit: t("Ana", "আনা"),
              },
              {
                labelEn: "Total Roti",
                labelBn: "মোট রতি",
                value: fmtNum(result.totalRoti, 3),
                unit: t("Roti", "রতি"),
              },
              {
                labelEn: "Total Point",
                labelBn: "মোট পয়েন্ট",
                value: fmtNum(result.totalPoint, 2),
                unit: t("Point", "পয়েন্ট"),
              },
              {
                labelEn: "Total Grams",
                labelBn: "মোট গ্রাম",
                value: fmtNum(result.totalGrams, 4),
                unit: t("g", "গ্রাম"),
              },
            ].map((item) => (
              <div
                key={item.labelEn}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t(item.labelEn, item.labelBn)}
                </p>
                <p className="mt-1 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {item.value}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {item.unit}
                </p>
              </div>
            ))}
          </div>
        </article>

        {/* Price Summary Breakdown Card */}
        <article className={`${card} p-5 sm:p-6`}>
          <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            {t("Price Breakdown", "মূল্যের বিস্তারিত হিসাব")}
          </h2>

          <dl className="mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">
                {isGold
                  ? t("Gold Weight", "স্বর্ণের ওজন")
                  : t("Silver Weight", "রূপার ওজন")}
              </dt>
              <dd className="text-right font-semibold text-slate-900 dark:text-white">
                {enteredWeightLabel}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">
                {isGold
                  ? t("Gold Price per Bhori", "প্রতি ভরি স্বর্ণের দাম")
                  : t("Silver Price per Bhori", "প্রতি ভরি রূপার দাম")}
              </dt>
              <dd className="text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                {result.pricePerBhori > 0
                  ? `${fmtMoney(result.pricePerBhori)} / ${t("Bhori", "ভরি")}`
                  : "—"}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">
                {isGold
                  ? t(
                      "Gold Value (without making charge)",
                      "মোট স্বর্ণের দাম (মজুরি ছাড়া)"
                    )
                  : t(
                      "Silver Value (without making charge)",
                      "মোট রূপার দাম (মজুরি ছাড়া)"
                    )}
              </dt>
              <dd className="text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                {result.status === "ready" ? fmtMoney(result.goldValue) : "—"}
              </dd>
            </div>

            {result.includeMakingCharge && (
              <>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {t("Making Charge per Bhori", "প্রতি ভরি মজুরি")}
                  </dt>
                  <dd className="text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {result.makingChargePerBhori > 0
                      ? `${fmtMoney(result.makingChargePerBhori)} / ${t("Bhori", "ভরি")}`
                      : fmtMoney(0)}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {t("Total Making Charge", "মোট মজুরি")}
                  </dt>
                  <dd
                    className={`text-right font-semibold tabular-nums ${
                      isGold
                        ? "text-amber-700 dark:text-amber-400"
                        : "text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {result.totalPoint > 0
                      ? `+${fmtMoney(result.totalMakingCharge)}`
                      : "—"}
                  </dd>
                </div>
              </>
            )}

            <div className="flex items-center justify-between gap-4 pt-3.5">
              <dt className="font-bold text-slate-900 dark:text-white">
                {t("Final Payable Amount", "সর্বমোট মূল্য")}
              </dt>
              <dd
                className={`text-right text-lg font-extrabold tabular-nums ${
                  isGold
                    ? "text-amber-700 dark:text-amber-400"
                    : "text-slate-900 dark:text-white"
                }`}
              >
                {result.status === "ready" ? fmtMoney(result.finalTotal) : "—"}
              </dd>
            </div>
          </dl>
        </article>

        {/* Step-by-Step Calculation Breakdown */}
        {result.totalPoint > 0 && (
          <article className={`${card} p-5 sm:p-6`}>
            <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              <Calculator
                className={`h-4 w-4 ${isGold ? "text-amber-600 dark:text-amber-400" : "text-slate-500"}`}
                aria-hidden="true"
              />
              {t(
                "How the Total Was Calculated",
                "ধাপে ধাপে হিসাবের বিবরণ"
              )}
            </h2>

            <ol className="mt-4 space-y-2.5 rounded-xl bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
              <li className="tabular-nums">
                <span className="font-sans font-semibold text-slate-900 dark:text-white">
                  {t("1. Total Point:", "১. মোট পয়েন্ট:")}
                </span>{" "}
                ({fmtNum(result.enteredWeight.bhori, 3)} ×{" "}
                {isBn
                  ? toBanglaDigits(GOLD_UNITS.POINT_PER_BHORI)
                  : GOLD_UNITS.POINT_PER_BHORI}
                ) + ({fmtNum(result.enteredWeight.ana, 3)} ×{" "}
                {isBn
                  ? toBanglaDigits(GOLD_UNITS.POINT_PER_ANA)
                  : GOLD_UNITS.POINT_PER_ANA}
                ) + ({fmtNum(result.enteredWeight.roti, 3)} ×{" "}
                {isBn
                  ? toBanglaDigits(GOLD_UNITS.POINT_PER_ROTI)
                  : GOLD_UNITS.POINT_PER_ROTI}
                ) + {fmtNum(result.enteredWeight.point, 3)} ={" "}
                <strong className="text-slate-900 dark:text-white">
                  {fmtNum(result.totalPoint, 2)} {t("Point", "পয়েন্ট")}
                </strong>
              </li>
              <li className="tabular-nums">
                <span className="font-sans font-semibold text-slate-900 dark:text-white">
                  {t("2. Total Bhori:", "২. মোট ভরি:")}
                </span>{" "}
                {fmtNum(result.totalPoint, 2)} ÷{" "}
                {isBn ? toBanglaDigits(960) : "960"} ={" "}
                <strong className="text-slate-900 dark:text-white">
                  {fmtNum(result.totalBhori, 6)} {t("Bhori", "ভরি")}
                </strong>{" "}
                ({fmtNum(result.totalGrams, 4)} {t("g", "গ্রাম")})
              </li>
              {result.status === "ready" && (
                <>
                  <li className="tabular-nums">
                    <span className="font-sans font-semibold text-slate-900 dark:text-white">
                      {isGold
                        ? t("3. Gold Value:", "৩. স্বর্ণের দাম:")
                        : t("3. Silver Value:", "৩. রূপার দাম:")}
                    </span>{" "}
                    {fmtNum(result.totalBhori, 6)} ×{" "}
                    {fmtMoney(result.pricePerBhori)} ={" "}
                    <strong className="text-slate-900 dark:text-white">
                      {fmtMoney(result.goldValue)}
                    </strong>
                  </li>
                  {result.includeMakingCharge && (
                    <li className="tabular-nums">
                      <span className="font-sans font-semibold text-slate-900 dark:text-white">
                        {t("4. Making Charge:", "৪. মজুরি:")}
                      </span>{" "}
                      {fmtNum(result.totalBhori, 6)} ×{" "}
                      {fmtMoney(result.makingChargePerBhori)} ={" "}
                      <strong className="text-slate-900 dark:text-white">
                        {fmtMoney(result.totalMakingCharge)}
                      </strong>
                    </li>
                  )}
                  <li className="tabular-nums">
                    <span className="font-sans font-semibold text-slate-900 dark:text-white">
                      {result.includeMakingCharge
                        ? t("5. Final Total:", "৫. সর্বমোট মূল্য:")
                        : t("4. Final Total:", "৪. সর্বমোট মূল্য:")}
                    </span>{" "}
                    {result.includeMakingCharge
                      ? `${fmtMoney(result.goldValue)} + ${fmtMoney(result.totalMakingCharge)} = `
                      : ""}
                    <strong
                      className={
                        isGold
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-slate-900 dark:text-white"
                      }
                    >
                      {fmtMoney(result.finalTotal)}
                    </strong>
                  </li>
                </>
              )}
            </ol>
          </article>
        )}

        {/* Smart Insights */}
        {result.smartInsights.length > 0 && (
          <div className="space-y-3">
            {result.smartInsights.map((ins) => {
              const isPos = ins.tone === "positive";
              const Icon = isPos ? Sparkles : Info;
              return (
                <div
                  key={ins.id}
                  className={`flex gap-3 rounded-xl border p-4 ${
                    isPos
                      ? "border-amber-200 bg-amber-50/70 dark:border-amber-500/20 dark:bg-amber-500/5"
                      : "border-sky-200 bg-sky-50/70 dark:border-sky-500/20 dark:bg-sky-500/5"
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${
                      isPos
                        ? "text-amber-600 dark:text-amber-400"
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
      </section>
    </div>
  );
}
