"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Banknote,
  Check,
  Copy,
  Info,
  Printer,
  RotateCcw,
  Share2,
  X,
} from "lucide-react";
import {
  convertNumberToWords,
  type BanglaLakhStyle,
  type EnglishNumberSystem,
} from "@/lib/calculators/numberToWords";
import { useLanguage } from "@/i18n/LanguageContext";

const card =
  "rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900";
const ghostBtn =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

interface PresetItem {
  value: string;
  labelEn: string;
  labelBn: string;
  enableCurrency?: boolean;
}

const PRESETS: PresetItem[] = [
  { value: "12345", labelEn: "12,345", labelBn: "১২,৩৪৫" },
  { value: "100000", labelEn: "1 Lakh", labelBn: "১ লক্ষ" },
  { value: "10000000", labelEn: "1 Crore", labelBn: "১ কোটি" },
  {
    value: "1250.50",
    labelEn: "৳1,250.50 Cheque",
    labelBn: "৳১,২৫০.৫০ চেক",
    enableCurrency: true,
  },
  { value: "১২,৩৪,৫৬৭", labelEn: "১২,৩৪,৫৬৭ (BN)", labelBn: "১২,৩৪,৫৬৭" },
];

const DEFAULT_INPUT = "12345";
const DEBOUNCE_MS = 120;

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function NumberToWordsClient() {
  const { locale } = useLanguage();
  const isBn = locale === "bn";
  const t = (en: string, bn: string) => (isBn ? bn : en);

  const inputId = useId();
  const errorId = useId();
  const helperId = useId();

  const [rawInput, setRawInput] = useState(DEFAULT_INPUT);
  const [debouncedInput, setDebouncedInput] = useState(DEFAULT_INPUT);
  const [englishSystem, setEnglishSystem] =
    useState<EnglishNumberSystem>("south-asian");
  const [banglaLakhStyle, setBanglaLakhStyle] =
    useState<BanglaLakhStyle>("লক্ষ");
  const [currencyMode, setCurrencyMode] = useState(false);
  const [copiedKey, setCopiedKey] = useState<
    "bn" | "en" | "both" | "share" | null
  >(null);

  const debounceTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleInputChange = (nextValue: string) => {
    setRawInput(nextValue);
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      setDebouncedInput(nextValue);
      debounceTimerRef.current = null;
    }, DEBOUNCE_MS);
  };

  const applyImmediateInput = (nextValue: string) => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setRawInput(nextValue);
    setDebouncedInput(nextValue);
  };

  const handleClear = () => {
    applyImmediateInput("");
    inputRef.current?.focus();
  };

  const handleReset = () => {
    applyImmediateInput(DEFAULT_INPUT);
    setEnglishSystem("south-asian");
    setBanglaLakhStyle("লক্ষ");
    setCurrencyMode(false);
  };

  const result = useMemo(
    () =>
      convertNumberToWords(debouncedInput, {
        englishSystem,
        banglaLakhStyle,
        currencyMode,
      }),
    [debouncedInput, englishSystem, banglaLakhStyle, currencyMode]
  );

  const flashCopied = (key: "bn" | "en" | "both" | "share") => {
    setCopiedKey(key);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null);
      copyTimerRef.current = null;
    }, 2000);
  };

  const handleCopySingle = async (kind: "bn" | "en") => {
    if (result.status !== "valid") return;
    const text = kind === "bn" ? result.banglaWords : result.englishWords;
    const ok = await copyTextToClipboard(text);
    if (ok) flashCopied(kind);
  };

  const handleCopyBoth = async () => {
    if (result.status !== "valid") return;
    const prefix = currencyMode ? "৳" : "";
    const text = [
      `${prefix}${result.groupedSouthAsianEn} (${prefix}${result.groupedSouthAsianBn})`,
      `Bangla: ${result.banglaWords}`,
      `English: ${result.englishWords}`,
    ].join("\n");
    const ok = await copyTextToClipboard(text);
    if (ok) flashCopied("both");
  };

  const handleShare = async () => {
    if (result.status !== "valid") return;
    const summary = `${result.groupedSouthAsianEn}\n${result.banglaWords}\n${result.englishWords}`;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Number to Words — Tools BD",
          text: summary,
          url: window.location.href,
        });
        return;
      } catch {
        // User dismissed or share unavailable; fall back to copying summary
      }
    }
    const ok = await copyTextToClipboard(`${summary}\n${window.location.href}`);
    if (ok) flashCopied("share");
  };

  const isError = result.status === "error";

  const segBase =
    "inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 sm:flex-initial";
  const segActive =
    "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900";
  const segIdle =
    "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white";

  return (
    <div className="space-y-6">
      {/* Input & Options Card */}
      <section className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label
            htmlFor={inputId}
            className="text-sm font-semibold text-slate-900 dark:text-white"
          >
            {t(
              "Enter a number (English 0–9 or Bangla ০–৯)",
              "সংখ্যা লিখুন (ইংরেজি 0–9 বা বাংলা ০–৯)"
            )}
          </label>
          <span
            id={helperId}
            className="text-xs text-slate-500 dark:text-slate-400"
          >
            {t(
              "Commas, decimals, negatives & up to 21 digits supported",
              "কমা, দশমিক, ঋণাত্মক ও সর্বোচ্চ ২১ অঙ্ক সমর্থিত"
            )}
          </span>
        </div>

        {/* Large Input with Clear Button */}
        <div className="relative mt-2.5">
          {currencyMode && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-emerald-700 dark:text-emerald-400"
            >
              ৳
            </span>
          )}
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            value={rawInput}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder={t(
              "e.g. 12345 or ১২,৫০০.৫০",
              "যেমন: ১২৩৪৫ বা 1,25,000.50"
            )}
            aria-invalid={isError}
            aria-describedby={isError ? `${helperId} ${errorId}` : helperId}
            className={`h-14 w-full rounded-xl border bg-slate-50/60 text-xl font-bold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 sm:text-2xl dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-950 ${
              currencyMode ? "pl-10" : "pl-4"
            } pr-14 ${
              isError
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-500/70"
                : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-500/15 dark:border-slate-700 dark:focus:border-emerald-400"
            }`}
          />
          {rawInput.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={t("Clear number", "সংখ্যা মুছুন")}
              className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Inline Validation Error */}
        {result.status === "error" && (
          <div
            id={errorId}
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium">
                {isBn ? result.messageBn : result.messageEn}
              </p>
            </div>
          </div>
        )}

        {/* Live Digit-Grouped Preview */}
        {result.status === "valid" && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {t("South Asian format", "দক্ষিণ এশীয় ফরম্যাট")}
              </span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                {currencyMode ? "৳" : ""}
                {result.groupedSouthAsianEn}
              </span>
              <span
                aria-hidden="true"
                className="text-slate-300 dark:text-slate-600"
              >
                ·
              </span>
              <span className="font-bangla text-base font-medium tabular-nums text-slate-700 dark:text-slate-200">
                {currencyMode ? "৳" : ""}
                {result.groupedSouthAsianBn}
              </span>
            </div>

            {result.groupedInternationalEn !== result.groupedSouthAsianEn && (
              <div className="flex items-baseline gap-2 border-slate-200 sm:border-l sm:pl-5 dark:border-slate-700">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t("International", "আন্তর্জাতিক")}
                </span>
                <span className="font-medium tabular-nums text-slate-700 dark:text-slate-300">
                  {currencyMode ? "৳" : ""}
                  {result.groupedInternationalEn}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t("Quick examples:", "উদাহরণ:")}
          </span>
          {PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => {
                if (preset.enableCurrency) {
                  setCurrencyMode(true);
                }
                applyImmediateInput(preset.value);
              }}
              className="inline-flex min-h-[36px] items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-medium tabular-nums text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300"
            >
              {isBn ? preset.labelBn : preset.labelEn}
            </button>
          ))}
        </div>

        {/* Controls Bar: Taka Mode, English System, Bangla Lakh Style */}
        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center lg:justify-between dark:border-slate-800 print:hidden">
          {/* Taka Currency Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={currencyMode}
            onClick={() => setCurrencyMode((prev) => !prev)}
            className={`inline-flex min-h-[44px] items-center justify-between gap-3 rounded-xl border px-4 py-2 text-left text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
              currencyMode
                ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-200"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-slate-600"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Banknote
                className={`h-4 w-4 ${
                  currencyMode
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-400"
                }`}
                aria-hidden="true"
              />
              {t("Taka mode (Cheque / Invoice)", "টাকা মোড (চেক / ইনভয়েস)")}
            </span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                currencyMode
                  ? "bg-emerald-600"
                  : "bg-slate-300 dark:bg-slate-600"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                  currencyMode ? "translate-x-[18px]" : "translate-x-[3px]"
                }`}
              />
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {/* English System Toggle */}
            <div
              role="group"
              aria-label={t("English numbering system", "ইংরেজি গণনা পদ্ধতি")}
              className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-100/80 p-1 sm:w-auto dark:border-slate-800 dark:bg-slate-950"
            >
              <button
                type="button"
                aria-pressed={englishSystem === "south-asian"}
                onClick={() => setEnglishSystem("south-asian")}
                className={`${segBase} ${
                  englishSystem === "south-asian" ? segActive : segIdle
                }`}
              >
                {t("South Asian (Lakh / Crore)", "দক্ষিণ এশীয় (লক্ষ / কোটি)")}
              </button>
              <button
                type="button"
                aria-pressed={englishSystem === "international"}
                onClick={() => setEnglishSystem("international")}
                className={`${segBase} ${
                  englishSystem === "international" ? segActive : segIdle
                }`}
              >
                {t("International (Million)", "আন্তর্জাতিক (মিলিয়ন)")}
              </button>
            </div>

            {/* Bangla Lakh Style Toggle */}
            <div
              role="group"
              aria-label={t("Bangla lakh spelling", "বাংলা লক্ষ বানান")}
              className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-100/80 p-1 sm:w-auto dark:border-slate-800 dark:bg-slate-950"
            >
              <button
                type="button"
                aria-pressed={banglaLakhStyle === "লক্ষ"}
                onClick={() => setBanglaLakhStyle("লক্ষ")}
                className={`${segBase} font-bangla ${
                  banglaLakhStyle === "লক্ষ" ? segActive : segIdle
                }`}
              >
                লক্ষ
              </button>
              <button
                type="button"
                aria-pressed={banglaLakhStyle === "লাখ"}
                onClick={() => setBanglaLakhStyle("লাখ")}
                className={`${segBase} font-bangla ${
                  banglaLakhStyle === "লাখ" ? segActive : segIdle
                }`}
              >
                লাখ
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Live Output Area */}
      <section aria-live="polite" aria-atomic="true" className="space-y-4">
        {result.status === "valid" ? (
          <>
            <div className="grid gap-5 md:grid-cols-2">
              {/* Bangla Result Card */}
              <div
                className={`${card} flex flex-col justify-between border-emerald-500/40 p-5 ring-4 ring-emerald-500/5 sm:p-6 dark:border-emerald-500/30`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        {t("Bangla Words", "বাংলায় কথায়")}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {currencyMode
                          ? t("Taka Cheque", "টাকা চেক")
                          : `${banglaLakhStyle} · কোটি`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopySingle("bn")}
                      className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 print:hidden ${
                        copiedKey === "bn"
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                      }`}
                    >
                      {copiedKey === "bn" ? (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      )}
                      {copiedKey === "bn"
                        ? t("Copied", "কপি হয়েছে")
                        : t("Copy", "কপি")}
                    </button>
                  </div>

                  <p
                    lang="bn"
                    className="mt-4 select-all font-bangla text-xl leading-[1.9] font-normal text-slate-900 sm:text-2xl sm:leading-[1.85] dark:text-white"
                  >
                    {result.banglaWords}
                  </p>
                </div>

                <p className="mt-4 border-t border-slate-100 pt-3 font-bangla text-xs tabular-nums text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {currencyMode ? "৳" : ""}
                  {result.groupedSouthAsianBn}
                </p>
              </div>

              {/* English Result Card */}
              <div className={`${card} flex flex-col justify-between p-5 sm:p-6`}>
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        {t("English Words", "ইংরেজিতে কথায়")}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {englishSystem === "south-asian"
                          ? t("South Asian", "দক্ষিণ এশীয়")
                          : t("International", "আন্তর্জাতিক")}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopySingle("en")}
                      className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 print:hidden ${
                        copiedKey === "en"
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      }`}
                    >
                      {copiedKey === "en" ? (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      )}
                      {copiedKey === "en"
                        ? t("Copied", "কপি হয়েছে")
                        : t("Copy", "কপি")}
                    </button>
                  </div>

                  <p
                    lang="en"
                    className="mt-4 select-all text-xl font-semibold leading-relaxed text-slate-900 sm:text-2xl sm:leading-relaxed dark:text-white"
                  >
                    {result.englishWords}
                  </p>
                </div>

                <p className="mt-4 border-t border-slate-100 pt-3 text-xs tabular-nums text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {currencyMode ? "৳" : ""}
                  {englishSystem === "south-asian"
                    ? result.groupedSouthAsianEn
                    : result.groupedInternationalEn}
                </p>
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyBoth}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                    copiedKey === "both"
                      ? "bg-emerald-700 text-white"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {copiedKey === "both" ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copiedKey === "both"
                    ? t("Copied both", "উভয়টি কপি হয়েছে")
                    : t("Copy both (Bangla + English)", "উভয়টি কপি করুন (বাংলা + ইংরেজি)")}
                </button>

                <button type="button" onClick={handleShare} className={ghostBtn}>
                  {copiedKey === "share" ? (
                    <Check
                      className="h-4 w-4 text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copiedKey === "share"
                    ? t("Link copied", "লিংক কপি হয়েছে")
                    : t("Share", "শেয়ার")}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className={ghostBtn}
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  {t("Print", "প্রিন্ট")}
                </button>
              </div>

              <button type="button" onClick={handleReset} className={ghostBtn}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t("Reset", "রিসেট")}
              </button>
            </div>

            {/* Smart Insights */}
            {result.smartInsights.length > 0 && (
              <div className="space-y-3 print:hidden">
                {result.smartInsights.map((ins) => (
                  <div
                    key={ins.id}
                    className={`flex gap-3 rounded-xl border p-4 ${
                      ins.tone === "warning"
                        ? "border-amber-200 bg-amber-50/70 dark:border-amber-500/20 dark:bg-amber-500/5"
                        : "border-sky-200 bg-sky-50/70 dark:border-sky-500/20 dark:bg-sky-500/5"
                    }`}
                  >
                    <Info
                      className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${
                        ins.tone === "warning"
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-sky-600 dark:text-sky-400"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {isBn ? ins.titleBn : ins.titleEn}
                      </p>
                      <p className="mt-0.5">
                        {isBn ? ins.bodyBn : ins.bodyEn}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : result.status === "empty" || result.status === "incomplete" ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {result.status === "incomplete"
                ? t(
                    "Keep typing digits to see the number in Bangla and English words.",
                    "বাংলা ও ইংরেজি কথায় দেখতে সংখ্যা লিখুন।"
                  )
                : t(
                    "Type any number above to convert it into Bangla and English words instantly.",
                    "তাৎক্ষণিক বাংলা ও ইংরেজি কথায় রূপান্তর করতে উপরে যেকোনো সংখ্যা লিখুন।"
                  )}
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
