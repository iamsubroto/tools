"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import {
  AlertCircle,
  Archive,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Crop,
  Download,
  Eye,
  FileImage,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Info,
  Lock,
  Maximize2,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  Unlock,
  UploadCloud,
  X,
} from "lucide-react";
import {
  buildEditedFilename,
  checkWebpEncodingSupport,
  computeEditorResizePlan,
  computeProportionalOutputDim,
  CROP_ASPECT_PRESETS,
  cropRectToPixels,
  deduplicateResizedName,
  DEFAULT_EDITOR_QUALITY,
  DEFAULT_JPG_BACKGROUND,
  DEFAULT_TRANSFORM,
  detectSupportedImageFormat,
  detectSupportedImageFormatAsync,
  EDITOR_OUTPUT_FORMAT_LIST,
  EDITOR_OUTPUT_FORMATS,
  EDITOR_PRESETS,
  fitMaxCropForAspect,
  formatBytesCompact,
  FULL_CROP_RECT,
  getTransformedDimensions,
  isFullCropRect,
  MAX_EDITOR_DIMENSION,
  MAX_EDITOR_QUALITY,
  MAX_EDITOR_SCALE_PERCENT,
  MIN_EDITOR_QUALITY,
  parsePositiveDimension,
  parseScalePercent,
  parseTargetKbInput,
  probeImageSize,
  processEditedImage,
  resolveCropAspectRatio,
  rotateClockwise,
  rotateCounterClockwise,
  snapshotImageFile,
  stripFileExtension,
  type CropAspectId,
  type EditedImageResult,
  type EditorOutputFormatKey,
  type EditorPreset,
  type EditorResizeMode,
  type EditorResizeOptions,
  type ImageFormatInfo,
  type ImageTransform,
  type NormalizedCropRect,
  type ProcessEditedImageOptions,
} from "@/lib/image-editor";
import { toBanglaDigits } from "@/lib/formatters";
import { useLanguage } from "@/i18n/LanguageContext";
import { ImageCropStage } from "./ImageCropStage";

type ItemStatus = "idle" | "processing" | "done" | "error";
type WorkspaceView = "crop" | "compare";

interface EditorImageItem {
  id: string;
  file: File;
  sourceFormat: ImageFormatInfo;
  sourcePreviewUrl: string;
  originalWidth: number | null;
  originalHeight: number | null;
  crop: NormalizedCropRect;
  committedCrop: NormalizedCropRect;
  aspectId: CropAspectId;
  transform: ImageTransform;
  customBaseName: string;
  status: ItemStatus;
  result: EditedImageResult | null;
  resultUrl: string | null;
  errorMessage: string | null;
  errorCode: string | null;
}

const QUALITY_CHIPS = [
  { value: 60, labelEn: "Small (60)", labelBn: "ছোট (৬০)" },
  { value: 80, labelEn: "Balanced (80)", labelBn: "ব্যালান্সড (৮০)" },
  { value: 92, labelEn: "Crisp (92)", labelBn: "উচ্চ মান (৯২)" },
] as const;

const PERCENT_CHIPS = [25, 50, 75, 100] as const;
const TARGET_KB_CHIPS = [60, 100, 200, 500] as const;
const BG_SWATCHES = [
  { hex: "#ffffff", labelEn: "White", labelBn: "সাদা" },
  { hex: "#000000", labelEn: "Black", labelBn: "কালো" },
  { hex: "#f1f5f9", labelEn: "Light Gray", labelBn: "হালকা ধূসর" },
] as const;

const CHECKER_STYLE = {
  backgroundImage:
    "linear-gradient(45deg, rgba(148,163,184,0.18) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.18) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.18) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.18) 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
} as const;

const card =
  "rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900";
const ghostBtn =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white";
const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400";
const inputBase =
  "h-10 w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-400 dark:focus:bg-slate-950";

let cachedWebpSupport: boolean | null = null;
function subscribeNoop(): () => void {
  return () => {};
}
function getClientWebpSupport(): boolean {
  if (cachedWebpSupport === null) {
    cachedWebpSupport = checkWebpEncodingSupport();
  }
  return cachedWebpSupport;
}
function getServerWebpSupport(): boolean {
  return true;
}
function getIsAndroidSnapshot(): boolean {
  return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
}
function getIsAndroidServerSnapshot(): boolean {
  return false;
}

function createUid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

function triggerFileDownload(url: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function ImageEditorClient() {
  const { locale } = useLanguage();
  const isBn = locale === "bn";
  const t = useCallback((en: string, bn: string) => (isBn ? bn : en), [isBn]);

  const fileInputId = useId();
  const qualitySliderId = useId();
  const widthInputId = useId();
  const heightInputId = useId();
  const percentInputId = useId();
  const targetKbId = useId();
  const allowEnlargeId = useId();
  const filenameId = useId();
  const bgColorId = useId();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const deviceFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeUrlsRef = useRef<Set<string>>(new Set());
  const renderRunIdRef = useRef(0);

  const webpSupported = useSyncExternalStore(
    subscribeNoop,
    getClientWebpSupport,
    getServerWebpSupport
  );
  const isAndroid = useSyncExternalStore(
    subscribeNoop,
    getIsAndroidSnapshot,
    getIsAndroidServerSnapshot
  );

  // Clear `<input type="file">` ONLY right before opening a new picker—never during/after `onChange`,
  // which can revoke Android `content://` URI handles before async reads finish.
  const openFilePicker = useCallback((useDeviceFiles = false) => {
    const input = useDeviceFiles ? deviceFileInputRef.current : fileInputRef.current;
    if (!input) return;
    input.value = "";
    input.click();
  }, []);

  // Loaded images & active selection
  const [items, setItems] = useState<EditorImageItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<WorkspaceView>("crop");
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [rejectedNames, setRejectedNames] = useState<string[]>([]);
  const [isZipping, setIsZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number } | null>(
    null
  );

  // Output format, quality & resize controls
  const [selectedFormat, setSelectedFormat] = useState<EditorOutputFormatKey>("webp");
  const [quality, setQuality] = useState<number>(DEFAULT_EDITOR_QUALITY);
  const [backgroundColor, setBackgroundColor] = useState<string>(DEFAULT_JPG_BACKGROUND);
  const [targetKbText, setTargetKbText] = useState<string>("");

  const [resizeMode, setResizeMode] = useState<EditorResizeMode>("crop");
  const [widthText, setWidthText] = useState<string>("");
  const [heightText, setHeightText] = useState<string>("");
  const [percentText, setPercentText] = useState<string>("50");
  const [keepAspectRatio, setKeepAspectRatio] = useState<boolean>(true);
  const [allowEnlarging, setAllowEnlarging] = useState<boolean>(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Effective output format falls back to JPG if WebP encoding is unavailable in the browser
  const effectiveFormat: EditorOutputFormatKey =
    selectedFormat === "webp" && !webpSupported ? "jpeg" : selectedFormat;
  const effectiveFormatInfo = EDITOR_OUTPUT_FORMATS[effectiveFormat];

  const createTrackedUrl = useCallback((blob: Blob): string => {
    const url = URL.createObjectURL(blob);
    activeUrlsRef.current.add(url);
    return url;
  }, []);

  const revokeTrackedUrl = useCallback((url: string | null | undefined) => {
    if (!url) return;
    if (activeUrlsRef.current.has(url)) {
      activeUrlsRef.current.delete(url);
    }
    URL.revokeObjectURL(url);
  }, []);

  // Revoke all tracked object URLs on unmount to keep mobile memory clean
  useEffect(() => {
    const urlSet = activeUrlsRef.current;
    return () => {
      renderRunIdRef.current += 1;
      for (const url of urlSet) {
        URL.revokeObjectURL(url);
      }
      urlSet.clear();
    };
  }, []);

  const activeItem = useMemo(() => {
    if (items.length === 0) return null;
    if (activeId) {
      const found = items.find((it) => it.id === activeId);
      if (found) return found;
    }
    return items[0];
  }, [items, activeId]);

  const mapErrorCodeToMessage = useCallback(
    (code: string): string => {
      if (code === "WEBP_UNSUPPORTED") {
        return t(
          "This browser does not support WebP canvas encoding. Switch output format to JPG or PNG.",
          "এই ব্রাউজার WebP এনকোডিং সমর্থন করে না। অনুগ্রহ করে আউটপুট ফরম্যাট JPG বা PNG বেছে নিন।"
        );
      }
      if (code === "HEIC_UNSUPPORTED") {
        return t(
          "HEIC/HEIF photos are not supported by mobile browsers. Convert to JPG or turn off High Efficiency photos in Camera settings.",
          "এই ছবিটি HEIC/HEIF ফরম্যাটে আছে, যা মোবাইল ব্রাউজার সরাসরি সাপোর্ট করে না। অনুগ্রহ করে JPG হিসেবে সেভ করে চেষ্টা করুন।"
        );
      }
      if (code === "FILE_UNREADABLE") {
        return t(
          "Android Photo Picker did not allow reading this file. Tap 'Browse Device Files' below to pick it from My Files / Internal Storage.",
          "অ্যান্ড্রয়েড ফটো পিকার থেকে এই ফাইলটি পড়া যায়নি। নিচের 'ডিভাইস ফাইল থেকে বেছে নিন' বাটনে ট্যাপ করে My Files / Downloads থেকে ছবিটি বেছে নিন।"
        );
      }
      if (code === "CANVAS_UNAVAILABLE" || code === "ENCODE_FAILED") {
        return t(
          "This image exceeded your browser's canvas memory limit. Try entering a smaller width/height (e.g. 1280px) and retry.",
          "ছবিটি মোবাইল ব্রাউজারের মেমোরি সীমার চেয়ে বড়। অনুগ্রহ করে ছোট প্রস্থ/উচ্চতা (যেমন 1280px) দিয়ে আবার চেষ্টা করুন।"
        );
      }
      return t(
        "Could not decode or process this image. The file may be corrupted or unsupported.",
        "এই ছবিটি ডিকোড বা প্রসেস করা যায়নি। ফাইলটি ক্ষতিগ্রস্ত হতে পারে।"
      );
    },
    [t]
  );

  // Validation
  const widthCheck = useMemo(
    () =>
      resizeMode === "dimensions"
        ? parsePositiveDimension(widthText)
        : { value: null, error: null },
    [resizeMode, widthText]
  );
  const heightCheck = useMemo(
    () =>
      resizeMode === "dimensions"
        ? parsePositiveDimension(heightText)
        : { value: null, error: null },
    [resizeMode, heightText]
  );
  const percentCheck = useMemo(
    () =>
      resizeMode === "percentage"
        ? parseScalePercent(percentText, allowEnlarging)
        : { value: 100, error: null },
    [resizeMode, percentText, allowEnlarging]
  );
  const targetKbCheck = useMemo(
    () => parseTargetKbInput(targetKbText),
    [targetKbText]
  );

  const hasValidationError = Boolean(
    widthCheck.error ||
      heightCheck.error ||
      percentCheck.error ||
      targetKbCheck.error
  );

  const resizeOptions: EditorResizeOptions = useMemo(
    () => ({
      mode: resizeMode,
      width: widthCheck.value,
      height: heightCheck.value,
      percentage: percentCheck.value ?? 100,
      keepAspectRatio,
      allowEnlarging,
    }),
    [
      resizeMode,
      widthCheck.value,
      heightCheck.value,
      percentCheck.value,
      keepAspectRatio,
      allowEnlarging,
    ]
  );

  // Active image derived dimensions (pure synchronous computation)
  const activeTransformedDims = useMemo(() => {
    if (!activeItem || !activeItem.originalWidth || !activeItem.originalHeight) {
      return { width: 1280, height: 720 };
    }
    return getTransformedDimensions(
      activeItem.originalWidth,
      activeItem.originalHeight,
      activeItem.transform.rotation
    );
  }, [activeItem]);

  const activeCropPx = useMemo(() => {
    if (!activeItem) {
      return { x: 0, y: 0, width: 1280, height: 720 };
    }
    return cropRectToPixels(
      activeItem.crop,
      activeTransformedDims.width,
      activeTransformedDims.height
    );
  }, [activeItem, activeTransformedDims.width, activeTransformedDims.height]);

  const activePlannedOutput = useMemo(
    () =>
      computeEditorResizePlan(
        activeCropPx.width,
        activeCropPx.height,
        resizeOptions
      ),
    [activeCropPx.width, activeCropPx.height, resizeOptions]
  );

  const activeResolvedAspect = useMemo(() => {
    if (!activeItem) return null;
    return resolveCropAspectRatio(
      activeItem.aspectId,
      activeTransformedDims.width,
      activeTransformedDims.height
    );
  }, [activeItem, activeTransformedDims.width, activeTransformedDims.height]);

  // Helper to update the active item cleanly
  const updateActiveItem = useCallback(
    (updater: (item: EditorImageItem) => EditorImageItem) => {
      const targetId = activeItem?.id;
      if (!targetId) return;
      setItems((prev) => prev.map((it) => (it.id === targetId ? updater(it) : it)));
    },
    [activeItem?.id]
  );

  // Build full process options for any item
  const buildOptionsForItem = useCallback(
    (item: EditorImageItem): ProcessEditedImageOptions => ({
      crop: item.committedCrop,
      transform: item.transform,
      resize: resizeOptions,
      format: effectiveFormat,
      quality,
      backgroundColor,
      targetMaxKb: targetKbCheck.value,
      customBaseName: item.customBaseName || undefined,
    }),
    [
      resizeOptions,
      effectiveFormat,
      quality,
      backgroundColor,
      targetKbCheck.value,
    ]
  );

  // Debounced live render for the active item ONLY after pointer release (`committedCrop`) or control settle
  const activeItemId = activeItem?.id ?? null;
  const activeFile = activeItem?.file ?? null;
  const activeCommittedCrop = activeItem?.committedCrop ?? FULL_CROP_RECT;
  const activeTransform = activeItem?.transform ?? DEFAULT_TRANSFORM;
  const activeCustomBaseName = activeItem?.customBaseName ?? "";

  useEffect(() => {
    if (!activeItemId || !activeFile || hasValidationError) return;

    const myRunId = ++renderRunIdRef.current;
    const options: ProcessEditedImageOptions = {
      crop: activeCommittedCrop,
      transform: activeTransform,
      resize: resizeOptions,
      format: effectiveFormat,
      quality,
      backgroundColor,
      targetMaxKb: targetKbCheck.value,
      customBaseName: activeCustomBaseName || undefined,
    };

    const timer = window.setTimeout(() => {
      if (renderRunIdRef.current !== myRunId) return;

      setItems((prev) =>
        prev.map((it) =>
          it.id === activeItemId
            ? { ...it, status: "processing", errorMessage: null, errorCode: null }
            : it
        )
      );

      void processEditedImage(activeFile, options)
        .then((result) => {
          if (renderRunIdRef.current !== myRunId) return;
          const nextUrl = createTrackedUrl(result.blob);
          setItems((prev) =>
            prev.map((it) => {
              if (it.id !== activeItemId) return it;
              if (it.resultUrl) revokeTrackedUrl(it.resultUrl);
              return {
                ...it,
                originalWidth: result.originalWidth,
                originalHeight: result.originalHeight,
                status: "done",
                result,
                resultUrl: nextUrl,
                errorMessage: null,
                errorCode: null,
              };
            })
          );
        })
        .catch((err: unknown) => {
          if (renderRunIdRef.current !== myRunId) return;
          const code = err instanceof Error ? err.message : "IMAGE_DECODE_FAILED";
          const friendly = mapErrorCodeToMessage(code);
          setItems((prev) =>
            prev.map((it) =>
              it.id === activeItemId
                ? {
                    ...it,
                    status: "error",
                    errorMessage: friendly,
                    errorCode: code,
                  }
                : it
            )
          );
        });
    }, 240);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    activeItemId,
    activeFile,
    activeCommittedCrop,
    activeTransform,
    activeCustomBaseName,
    resizeOptions,
    effectiveFormat,
    quality,
    backgroundColor,
    targetKbCheck.value,
    hasValidationError,
    createTrackedUrl,
    revokeTrackedUrl,
    mapErrorCodeToMessage,
  ]);

  // Mobile-safe incoming files ingestion (identical safeguards to /image-to-webp)
  const handleIncomingFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      const accepted: Array<{ file: File; format: ImageFormatInfo }> = [];
      const rejected: string[] = [];

      for (const file of incoming) {
        const mime = file.type.trim().toLowerCase();
        // Skip clearly non-image files from unrestricted Android file manager
        if (
          mime &&
          !mime.startsWith("image/") &&
          mime !== "application/octet-stream"
        ) {
          rejected.push(file.name || "Unknown file");
          continue;
        }
        const fmt =
          detectSupportedImageFormat(file) ??
          (await detectSupportedImageFormatAsync(file));
        if (fmt) {
          accepted.push({ file, format: fmt });
        } else {
          rejected.push(file.name || "Unknown file");
        }
      }

      setRejectedNames(rejected);
      if (accepted.length === 0) return;

      // Snapshot picked files into memory with multi-method read + Android retry delays
      // so crop/resize/format changes never lose access to Android `content://` URIs.
      const prepared: EditorImageItem[] = [];
      for (const entry of accepted) {
        const stableFile = await snapshotImageFile(entry.file);
        let originalWidth: number | null = null;
        let originalHeight: number | null = null;
        try {
          const probed = await probeImageSize(stableFile);
          originalWidth = probed.width;
          originalHeight = probed.height;
        } catch {
          // Handled cleanly during render with actionable error messages
        }

        prepared.push({
          id: createUid(),
          file: stableFile,
          sourceFormat: entry.format,
          sourcePreviewUrl: createTrackedUrl(stableFile),
          originalWidth,
          originalHeight,
          crop: { ...FULL_CROP_RECT },
          committedCrop: { ...FULL_CROP_RECT },
          aspectId: "free",
          transform: { ...DEFAULT_TRANSFORM },
          customBaseName: "",
          status: "idle",
          result: null,
          resultUrl: null,
          errorMessage: null,
          errorCode: null,
        });
      }

      setItems((prev) => [...prev, ...prepared]);
      if (prepared[0]) {
        setActiveId((prevActive) => prevActive ?? prepared[0].id);
      }
      setView("crop");
    },
    [createTrackedUrl]
  );

  // Global clipboard paste support (Ctrl+V screenshots)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems || clipboardItems.length === 0) return;
      const pastedFiles: File[] = [];
      for (let i = 0; i < clipboardItems.length; i += 1) {
        const item = clipboardItems[i];
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) pastedFiles.push(file);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        void handleIncomingFiles(pastedFiles);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleIncomingFiles]);

  // Crop & Transform handlers
  const handleSelectAspect = (aspectId: CropAspectId) => {
    setActivePresetId(null);
    updateActiveItem((item) => {
      if (aspectId === "free") {
        return { ...item, aspectId: "free" };
      }
      const dims = getTransformedDimensions(
        item.originalWidth ?? 1280,
        item.originalHeight ?? 720,
        item.transform.rotation
      );
      const ratio = resolveCropAspectRatio(aspectId, dims.width, dims.height);
      const nextCrop = ratio
        ? fitMaxCropForAspect(ratio, dims.width, dims.height)
        : { ...FULL_CROP_RECT };
      return {
        ...item,
        aspectId,
        crop: nextCrop,
        committedCrop: nextCrop,
      };
    });
  };

  const handleRotate = (dir: "cw" | "ccw") => {
    updateActiveItem((item) => {
      const nextRot =
        dir === "cw"
          ? rotateClockwise(item.transform.rotation)
          : rotateCounterClockwise(item.transform.rotation);
      const nextDims = getTransformedDimensions(
        item.originalWidth ?? 1280,
        item.originalHeight ?? 720,
        nextRot
      );
      const ratio = resolveCropAspectRatio(
        item.aspectId,
        nextDims.width,
        nextDims.height
      );
      const nextCrop = ratio
        ? fitMaxCropForAspect(ratio, nextDims.width, nextDims.height)
        : { ...FULL_CROP_RECT };
      return {
        ...item,
        transform: { ...item.transform, rotation: nextRot },
        crop: nextCrop,
        committedCrop: nextCrop,
      };
    });
  };

  const handleFlip = (axis: "h" | "v") => {
    updateActiveItem((item) => ({
      ...item,
      transform: {
        ...item.transform,
        flipH: axis === "h" ? !item.transform.flipH : item.transform.flipH,
        flipV: axis === "v" ? !item.transform.flipV : item.transform.flipV,
      },
    }));
  };

  const handleSelectFullCrop = () => {
    setActivePresetId(null);
    updateActiveItem((item) => ({
      ...item,
      aspectId: "free",
      crop: { ...FULL_CROP_RECT },
      committedCrop: { ...FULL_CROP_RECT },
    }));
  };

  const handleResetActiveImage = () => {
    setActivePresetId(null);
    updateActiveItem((item) => ({
      ...item,
      aspectId: "free",
      crop: { ...FULL_CROP_RECT },
      committedCrop: { ...FULL_CROP_RECT },
      transform: { ...DEFAULT_TRANSFORM },
    }));
  };

  // Resize input handlers (linked to cropped area dimensions)
  const handleWidthChange = (raw: string) => {
    setActivePresetId(null);
    setWidthText(raw);
    if (!keepAspectRatio) return;
    const parsed = parsePositiveDimension(raw);
    if (parsed.value !== null && !parsed.error) {
      const paired = computeProportionalOutputDim(
        "width",
        parsed.value,
        activeCropPx.width,
        activeCropPx.height
      );
      setHeightText(String(paired));
    } else if (!raw.trim()) {
      setHeightText("");
    }
  };

  const handleHeightChange = (raw: string) => {
    setActivePresetId(null);
    setHeightText(raw);
    if (!keepAspectRatio) return;
    const parsed = parsePositiveDimension(raw);
    if (parsed.value !== null && !parsed.error) {
      const paired = computeProportionalOutputDim(
        "height",
        parsed.value,
        activeCropPx.width,
        activeCropPx.height
      );
      setWidthText(String(paired));
    } else if (!raw.trim()) {
      setWidthText("");
    }
  };

  const handleSwapDimensions = () => {
    setActivePresetId(null);
    setWidthText(heightText);
    setHeightText(widthText);
  };

  const handleToggleAspectLock = () => {
    const next = !keepAspectRatio;
    setKeepAspectRatio(next);
    if (next) {
      const wParsed = parsePositiveDimension(widthText);
      const hParsed = parsePositiveDimension(heightText);
      if (wParsed.value !== null && !wParsed.error) {
        const paired = computeProportionalOutputDim(
          "width",
          wParsed.value,
          activeCropPx.width,
          activeCropPx.height
        );
        setHeightText(String(paired));
      } else if (hParsed.value !== null && !hParsed.error) {
        const paired = computeProportionalOutputDim(
          "height",
          hParsed.value,
          activeCropPx.width,
          activeCropPx.height
        );
        setWidthText(String(paired));
      }
    }
  };

  const applyPreset = (preset: EditorPreset) => {
    setActivePresetId(preset.id);
    setResizeMode("dimensions");
    setWidthText(String(preset.width));
    setHeightText(String(preset.height));
    setKeepAspectRatio(true);

    // Also fit the active image's crop box to the preset's exact aspect ratio
    if (activeItem) {
      const ratio = preset.width / preset.height;
      updateActiveItem((item) => {
        const dims = getTransformedDimensions(
          item.originalWidth ?? 1280,
          item.originalHeight ?? 720,
          item.transform.rotation
        );
        const nextCrop = fitMaxCropForAspect(ratio, dims.width, dims.height);
        return {
          ...item,
          aspectId: preset.aspectId,
          crop: nextCrop,
          committedCrop: nextCrop,
        };
      });
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const found = prev.find((it) => it.id === id);
      if (found) {
        revokeTrackedUrl(found.sourcePreviewUrl);
        revokeTrackedUrl(found.resultUrl);
      }
      const next = prev.filter((it) => it.id !== id);
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null);
      }
      if (next.length === 0) {
        renderRunIdRef.current += 1;
        setView("crop");
      }
      return next;
    });
  };

  const handleClearAll = () => {
    renderRunIdRef.current += 1;
    setActiveId(null);
    setView("crop");
    setRejectedNames([]);
    setItems((prev) => {
      for (const it of prev) {
        revokeTrackedUrl(it.sourcePreviewUrl);
        revokeTrackedUrl(it.resultUrl);
      }
      return [];
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (deviceFileInputRef.current) deviceFileInputRef.current.value = "";
  };

  const handleDownloadActive = async () => {
    if (!activeItem || hasValidationError) return;
    if (activeItem.status === "done" && activeItem.result && activeItem.resultUrl) {
      const filename = buildEditedFilename(
        activeItem.file.name,
        effectiveFormat,
        activeItem.customBaseName || undefined
      );
      triggerFileDownload(activeItem.resultUrl, filename);
      return;
    }

    // Fallback on-demand render if user taps Download before debounce finishes
    try {
      const result = await processEditedImage(
        activeItem.file,
        buildOptionsForItem(activeItem)
      );
      const url = createTrackedUrl(result.blob);
      triggerFileDownload(url, result.outputFilename);
    } catch {
      // Error state is handled by the live render effect
    }
  };

  const handleDownloadAllZip = async () => {
    if (items.length < 2 || isZipping || hasValidationError) return;
    setIsZipping(true);
    setZipProgress({ current: 0, total: items.length });
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const usedNames = new Set<string>();

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        setZipProgress({ current: i + 1, total: items.length });
        await yieldToMainThread();
        try {
          const processed = await processEditedImage(
            item.file,
            buildOptionsForItem(item)
          );
          const uniqueName = deduplicateResizedName(
            processed.outputFilename,
            usedNames
          );
          zip.file(uniqueName, processed.blob);
        } catch {
          // Skip failed item so remaining valid images still export cleanly
        }
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const zipUrl = URL.createObjectURL(zipBlob);
      triggerFileDownload(zipUrl, "edited-images.zip");
      window.setTimeout(() => URL.revokeObjectURL(zipUrl), 10000);
    } finally {
      setIsZipping(false);
      setZipProgress(null);
    }
  };

  const handleDropzoneDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDropzoneDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDraggingOver(false);
  };

  const handleDropzoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleIncomingFiles(e.dataTransfer.files);
    }
  };

  const socialPresets = useMemo(
    () => EDITOR_PRESETS.filter((p) => p.group === "social"),
    []
  );
  const formPresets = useMemo(
    () => EDITOR_PRESETS.filter((p) => p.group === "forms"),
    []
  );

  const previewFilename = activeItem
    ? buildEditedFilename(
        activeItem.file.name,
        effectiveFormat,
        activeItem.customBaseName || undefined
      )
    : `image-edited${effectiveFormatInfo.extension}`;

  return (
    <div className="space-y-5">
      {/* Hidden Mobile-Safe File Inputs (Identical Android Safeguard Pattern to /image-to-webp) */}
      <input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        multiple
        accept={
          isAndroid
            ? undefined
            : "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        }
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const files = e.currentTarget.files;
          if (files && files.length > 0) {
            void handleIncomingFiles(Array.from(files));
          }
        }}
        className="sr-only"
      />
      <input
        ref={deviceFileInputRef}
        type="file"
        multiple
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const files = e.currentTarget.files;
          if (files && files.length > 0) {
            void handleIncomingFiles(Array.from(files));
          }
        }}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Rejected Files Notice */}
      {rejectedNames.length > 0 && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {t(
                  "Some files were skipped (only JPG, PNG, and WebP are supported):",
                  "কিছু ফাইল বাদ দেওয়া হয়েছে (শুধুমাত্র JPG, PNG ও WebP সমর্থিত):"
                )}
              </p>
              <p className="mt-1 break-all opacity-90">
                {rejectedNames.join(", ")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRejectedNames([])}
            aria-label={t("Dismiss notice", "বার্তা বন্ধ করুন")}
            className="rounded-lg p-1 hover:bg-amber-200/50 dark:hover:bg-amber-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Responsive Two-Column Studio */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start">
        {/* ── Left/Main Column: Upload or Interactive Crop & Preview Stage ── */}
        <div className="space-y-5">
          {!activeItem ? (
            <>
              {/* Empty Dropzone */}
              <div
                role="button"
                tabIndex={0}
                aria-label={t(
                  "Upload JPG, PNG, or WebP images by clicking or dragging and dropping",
                  "JPG, PNG বা WebP ছবি আপলোড করতে ক্লিক করুন বা ড্র্যাগ অ্যান্ড ড্রপ করুন"
                )}
                onClick={() => openFilePicker(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openFilePicker(false);
                  }
                }}
                onDragOver={handleDropzoneDragOver}
                onDragEnter={handleDropzoneDragOver}
                onDragLeave={handleDropzoneDragLeave}
                onDrop={handleDropzoneDrop}
                className={`group flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors focus:outline-none focus:ring-4 focus:ring-emerald-500/20 sm:min-h-[380px] ${
                  isDraggingOver
                    ? "border-emerald-500 bg-emerald-50/70 dark:border-emerald-400 dark:bg-emerald-500/10"
                    : "border-slate-300 bg-white hover:border-emerald-400 hover:bg-slate-50/80 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-emerald-500/60 dark:hover:bg-slate-800/50"
                }`}
              >
                <span
                  className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ring-inset transition-colors ${
                    isDraggingOver
                      ? "bg-emerald-100 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-600 ring-slate-200 group-hover:bg-emerald-50 group-hover:text-emerald-700 group-hover:ring-emerald-600/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700 dark:group-hover:bg-emerald-500/15 dark:group-hover:text-emerald-300"
                  }`}
                >
                  <UploadCloud className="h-7 w-7" aria-hidden="true" />
                </span>

                <p className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  {isDraggingOver
                    ? t(
                        "Drop your JPG, PNG, or WebP images here",
                        "এখানে JPG, PNG বা WebP ছবি ছাড়ুন"
                      )
                    : t(
                        "Select or drop an image to crop, resize & convert",
                        "ক্রপ, রিসাইজ ও কনভার্ট করতে ছবি বাছাই করুন বা ড্রপ করুন"
                      )}
                </p>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {t(
                    "Supports JPG, PNG & WebP · Paste from clipboard (Ctrl+V) · Drop multiple images for ZIP export · 100% browser-side",
                    "JPG, PNG ও WebP সমর্থিত · ক্লিপবোর্ড থেকে পেস্ট (Ctrl+V) · একাধিক ছবির জন্য ZIP · সম্পূর্ণ ব্রাউজারেই প্রসেস হয়"
                  )}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <span className={primaryBtn}>
                    <UploadCloud className="h-4 w-4" aria-hidden="true" />
                    {t("Choose Image", "ছবি বাছাই করুন")}
                  </span>
                  {isAndroid && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openFilePicker(true);
                      }}
                      className={ghostBtn}
                    >
                      <FolderOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      {t("Browse Device Files", "ডিভাইস ফাইল")}
                    </button>
                  )}
                </div>
              </div>

              {/* 3 Quick Highlight Cards */}
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    icon: Crop,
                    titleEn: "Select Exact Crop Area",
                    titleBn: "নির্দিষ্ট অংশ ক্রপ করুন",
                    descEn:
                      "Drag corners or edges smoothly on phone or desktop with Free, 1:1, 16:9, or Teletalk ratios.",
                    descBn:
                      "মোবাইল বা কম্পিউটারে ড্র্যাগ করে পছন্দের অংশ বাছাই করুন—ফ্রি, ১:১, ১৬:৯ বা টেলিটক অনুপাতে।",
                  },
                  {
                    icon: Maximize2,
                    titleEn: "Resize & Convert Format",
                    titleBn: "রিসাইজ ও ফরম্যাট বদলান",
                    descEn:
                      "Resize pixels or percentage and save directly as WebP, JPG, or lossless PNG in one step.",
                    descBn:
                      "পিক্সেল বা শতাংশে রিসাইজ করে এক ধাপেই WebP, JPG বা লসলেস PNG হিসেবে সেভ করুন।",
                  },
                  {
                    icon: FileImage,
                    titleEn: "Quality & Target KB",
                    titleBn: "কোয়ালিটি ও KB লিমিট",
                    descEn:
                      "Tune visual quality (10–100%) or set an exact KB limit (60KB, 100KB, 200KB) with live size preview.",
                    descBn:
                      "কোয়ালিটি স্লাইডার (১০–১০০%) বা নির্দিষ্ট KB সীমা (৬০/১০০/২০০ KB) দিয়ে লাইভ সাইজ দেখুন।",
                  },
                ].map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div key={feat.titleEn} className={`${card} p-4`}>
                      <div className="flex items-center gap-2">
                        <Icon
                          className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                          {isBn ? feat.titleBn : feat.titleEn}
                        </h3>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {isBn ? feat.descBn : feat.descEn}
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <section
              onDragOver={handleDropzoneDragOver}
              onDragEnter={handleDropzoneDragOver}
              onDragLeave={handleDropzoneDragLeave}
              onDrop={handleDropzoneDrop}
              className={`${card} p-4 sm:p-5 ${
                isDraggingOver ? "ring-2 ring-emerald-500" : ""
              }`}
            >
              {/* Multi-Image Filmstrip (Only shown when 2+ images are loaded) */}
              {items.length > 1 && (
                <div className="mb-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {isBn
                        ? `লোড করা ছবি (${toBanglaDigits(items.length)}) — প্রতিটি আলাদা ক্রপ করতে ট্যাপ করুন`
                        : `Loaded images (${items.length}) — click any to adjust its crop`}
                    </span>
                    <button
                      type="button"
                      onClick={() => openFilePicker(false)}
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("Add more", "আরও যোগ করুন")}
                    </button>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {items.map((it) => {
                      const selected = it.id === activeItem.id;
                      return (
                        <div
                          key={it.id}
                          className={`group relative flex shrink-0 items-center gap-2 rounded-xl border p-1.5 pr-7 transition-colors ${
                            selected
                              ? "border-emerald-500 bg-emerald-50/70 dark:border-emerald-400 dark:bg-emerald-500/15"
                              : "border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/60"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveId(it.id)}
                            className="flex items-center gap-2 text-left"
                          >
                            <span
                              className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
                              style={CHECKER_STYLE}
                            >
                              <Image
                                src={it.sourcePreviewUrl}
                                alt={it.file.name}
                                fill
                                unoptimized
                                sizes="40px"
                                className="object-cover"
                              />
                            </span>
                            <span className="max-w-[110px]">
                              <span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">
                                {it.file.name}
                              </span>
                              <span className="block text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                                {it.sourceFormat.label} · {formatBytesCompact(it.file.size)}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(it.id)}
                            aria-label={t(`Remove ${it.file.name}`, `${it.file.name} সরান`)}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-slate-700 dark:hover:text-rose-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Top Studio Action Bar */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                {/* View Switcher: Crop vs Output Preview */}
                <div
                  role="tablist"
                  aria-label={t("Workspace view", "ওয়ার্কস্পেস ভিউ")}
                  className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === "crop"}
                    onClick={() => setView("crop")}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      view === "crop"
                        ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("Crop & Adjust", "ক্রপ ও অ্যাডজাস্ট")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === "compare"}
                    onClick={() => setView("compare")}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      view === "compare"
                        ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("Before / After", "আগে ও পরে")}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openFilePicker(false)}
                    className={ghostBtn}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("Add Image", "ছবি যোগ করুন")}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className={`${ghostBtn} text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("Clear", "মুছুন")}
                  </button>
                </div>
              </div>

              {/* Error Recovery Banner (with Android Browse Device Files button) */}
              {activeItem.status === "error" && activeItem.errorMessage && (
                <div
                  role="alert"
                  className="mb-4 space-y-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200"
                >
                  <p className="flex items-start gap-2 font-medium">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{activeItem.errorMessage}</span>
                  </p>
                  {activeItem.errorCode === "FILE_UNREADABLE" && (
                    <button
                      type="button"
                      onClick={() => openFilePicker(true)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      {t("Browse Device Files", "ডিভাইস ফাইল থেকে বেছে নিন")}
                    </button>
                  )}
                </div>
              )}

              {/* View 1: Interactive Crop & Transform Stage */}
              {view === "crop" ? (
                <div className="space-y-4">
                  <ImageCropStage
                    imageUrl={activeItem.sourcePreviewUrl}
                    alt={activeItem.file.name}
                    originalWidth={activeItem.originalWidth ?? 1280}
                    originalHeight={activeItem.originalHeight ?? 720}
                    transform={activeItem.transform}
                    crop={activeItem.crop}
                    aspectRatio={activeResolvedAspect}
                    outputWidth={activePlannedOutput.width}
                    outputHeight={activePlannedOutput.height}
                    isBn={isBn}
                    onChange={(next) =>
                      updateActiveItem((item) => ({ ...item, crop: next }))
                    }
                    onCommit={(next) =>
                      updateActiveItem((item) => ({
                        ...item,
                        crop: next,
                        committedCrop: next,
                      }))
                    }
                  />

                  {/* Aspect Ratio Quick Strip */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t("Crop Aspect Ratio", "ক্রপ অনুপাত")}
                      </span>
                      <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        X:{activeCropPx.x} · Y:{activeCropPx.y} · {activeCropPx.width}×
                        {activeCropPx.height}px
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CROP_ASPECT_PRESETS.map((preset) => {
                        const active = activeItem.aspectId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectAspect(preset.id)}
                            className={`min-h-9 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                              active
                                ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                            }`}
                          >
                            {isBn ? preset.labelBn : preset.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Rotate, Flip & Reset Toolbar */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleRotate("ccw")}
                      className={ghostBtn}
                      title={t("Rotate 90° left", "৯০° বামে ঘোরান")}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("Rotate -90°", "-৯০°")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRotate("cw")}
                      className={ghostBtn}
                      title={t("Rotate 90° right", "৯০° ডানে ঘোরান")}
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("Rotate +90°", "+৯০°")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFlip("h")}
                      aria-pressed={activeItem.transform.flipH}
                      className={`${ghostBtn} ${
                        activeItem.transform.flipH
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : ""
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("Flip H", "ফ্লিপ H")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFlip("v")}
                      aria-pressed={activeItem.transform.flipV}
                      className={`${ghostBtn} ${
                        activeItem.transform.flipV
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : ""
                      }`}
                    >
                      <FlipVertical2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("Flip V", "ফ্লিপ V")}
                    </button>
                    {!isFullCropRect(activeItem.crop) && (
                      <button
                        type="button"
                        onClick={handleSelectFullCrop}
                        className={ghostBtn}
                      >
                        {t("Select Full", "সম্পূর্ণ ছবি")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetActiveImage}
                      className={`${ghostBtn} ml-auto`}
                    >
                      {t("Reset Crop", "রিসেট")}
                    </button>
                  </div>
                </div>
              ) : (
                /* View 2: Side-by-Side Before / After Output Comparison */
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {t("Original", "মূল ছবি")}
                      </span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {activeItem.originalWidth ?? "—"}×{activeItem.originalHeight ?? "—"} ·{" "}
                        {activeItem.sourceFormat.label} ·{" "}
                        {formatBytesCompact(activeItem.file.size)}
                      </span>
                    </div>
                    <div
                      className="relative flex h-[280px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 sm:h-[360px] dark:border-slate-800"
                      style={CHECKER_STYLE}
                    >
                      <Image
                        src={activeItem.sourcePreviewUrl}
                        alt={activeItem.file.name}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, 400px"
                        className="object-contain p-2"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {t("Edited Output", "প্রস্তুত আউটপুট")}
                      </span>
                      <span className="tabular-nums text-slate-600 dark:text-slate-300">
                        {activeItem.result
                          ? `${activeItem.result.width}×${activeItem.result.height} · ${activeItem.result.format.label} · ${formatBytesCompact(activeItem.result.newSize)}`
                          : t("Updating…", "আপডেট হচ্ছে…")}
                      </span>
                    </div>
                    <div
                      className="relative flex h-[280px] items-center justify-center overflow-hidden rounded-xl border border-emerald-200 sm:h-[360px] dark:border-emerald-500/30"
                      style={CHECKER_STYLE}
                    >
                      {activeItem.status === "processing" ? (
                        <div className="flex flex-col items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
                          {t("Rendering preview…", "প্রিভিউ তৈরি হচ্ছে…")}
                        </div>
                      ) : activeItem.resultUrl ? (
                        <Image
                          src={activeItem.resultUrl}
                          alt={previewFilename}
                          fill
                          unoptimized
                          sizes="(max-width: 640px) 100vw, 400px"
                          className="object-contain p-2"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">
                          {t("Preview unavailable", "প্রিভিউ পাওয়া যায়নি")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* ── Right Column: Sticky Export Format, Quality, Resize & Save Controls ── */}
        <aside className={`${card} p-5 sm:p-6 lg:sticky lg:top-24`}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <SlidersHorizontal
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              {t("Export, Resize & Quality", "ফরম্যাট, রিসাইজ ও কোয়ালিটি")}
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {effectiveFormatInfo.label}
            </span>
          </div>

          <div className="mt-5 space-y-6">
            {/* 1. Output Format (Strictly WebP, JPG, PNG) */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t("Output Format", "আউটপুট ফরম্যাট")}
              </p>
              <div
                role="radiogroup"
                aria-label={t("Output image format", "আউটপুট ইমেজ ফরম্যাট")}
                className="mt-2.5 grid grid-cols-3 gap-2"
              >
                {EDITOR_OUTPUT_FORMAT_LIST.map((fmt) => {
                  const disabled = fmt.key === "webp" && !webpSupported;
                  const active = effectiveFormat === fmt.key;
                  return (
                    <button
                      key={fmt.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={disabled}
                      onClick={() => setSelectedFormat(fmt.key)}
                      className={`flex min-h-[60px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        active
                          ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600/20 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-200"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      <span className="text-sm font-extrabold tracking-tight">
                        {fmt.label}
                      </span>
                      <span className="mt-0.5 text-[10px] leading-tight opacity-75">
                        {isBn ? fmt.tagBn : fmt.tagEn}
                      </span>
                    </button>
                  );
                })}
              </div>

              {!webpSupported && (
                <p className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {t(
                      "WebP canvas encoding is unsupported in this browser; JPG and PNG work normally.",
                      "এই ব্রাউজারে WebP এনকোডিং সমর্থিত নয়; JPG ও PNG স্বাভাবিকভাবে কাজ করবে।"
                    )}
                  </span>
                </p>
              )}

              {/* Background Fill Color Picker when exporting JPG (non-alpha) */}
              {effectiveFormat === "jpeg" && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={bgColorId}
                      className="text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t("Transparent Area Fill (JPG)", "স্বচ্ছ অংশের ব্যাকগ্রাউন্ড (JPG)")}
                    </label>
                    <div className="flex items-center gap-1.5">
                      {BG_SWATCHES.map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => setBackgroundColor(swatch.hex)}
                          title={isBn ? swatch.labelBn : swatch.labelEn}
                          aria-label={isBn ? swatch.labelBn : swatch.labelEn}
                          style={{ backgroundColor: swatch.hex }}
                          className={`h-6 w-6 rounded-md border transition-transform ${
                            backgroundColor.toLowerCase() === swatch.hex
                              ? "scale-105 border-emerald-600 ring-2 ring-emerald-500/40"
                              : "border-slate-300 dark:border-slate-600"
                          }`}
                        />
                      ))}
                      <input
                        id={bgColorId}
                        type="color"
                        value={backgroundColor}
                        onChange={(e) => setBackgroundColor(e.target.value)}
                        aria-label={t("Custom background color", "পছন্দের ব্যাকগ্রাউন্ড রঙ")}
                        className="h-6 w-7 cursor-pointer rounded-md border border-slate-300 bg-transparent p-0 dark:border-slate-600"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Image Quality & Optional Target Max KB */}
            <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
              {effectiveFormatInfo.supportsQuality ? (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={qualitySliderId}
                      className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                    >
                      {t(`${effectiveFormatInfo.label} Quality`, `${effectiveFormatInfo.label} কোয়ালিটি`)}
                    </label>
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-sm font-extrabold tabular-nums text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {isBn ? toBanglaDigits(quality) : quality}%
                    </span>
                  </div>

                  <input
                    id={qualitySliderId}
                    type="range"
                    min={MIN_EDITOR_QUALITY}
                    max={MAX_EDITOR_QUALITY}
                    step={1}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600 dark:bg-slate-800 dark:accent-emerald-400"
                  />

                  <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-slate-400">
                    <span>10 ({t("Smallest", "সবচেয়ে ছোট")})</span>
                    <span>100 ({t("Best", "সর্বোচ্চ মান")})</span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                    {QUALITY_CHIPS.map((chip) => (
                      <button
                        key={chip.value}
                        type="button"
                        onClick={() => setQuality(chip.value)}
                        className={`min-h-8 rounded-lg border px-2 text-xs font-medium transition-colors ${
                          quality === chip.value
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                        }`}
                      >
                        {isBn ? chip.labelBn : chip.labelEn}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>
                    {t(
                      "PNG is lossless and preserves full transparency. Use Target Max KB below or switch to WebP/JPG for smaller files.",
                      "PNG লসলেস ফরম্যাট এবং স্বচ্ছ ব্যাকগ্রাউন্ড অক্ষুণ্ণ রাখে। ছোট ফাইলের জন্য নিচে Target KB দিন অথবা WebP/JPG বেছে নিন।"
                    )}
                  </span>
                </p>
              )}

              {/* Optional Target Max File Size (KB) */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={targetKbId}
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t("Target Max Size (Optional)", "সর্বোচ্চ ফাইল সাইজ (ঐচ্ছিক)")}
                  </label>
                  {targetKbText && (
                    <button
                      type="button"
                      onClick={() => setTargetKbText("")}
                      className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                    >
                      {t("Clear", "মুছুন")}
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <input
                    id={targetKbId}
                    type="text"
                    inputMode="numeric"
                    value={targetKbText}
                    onChange={(e) => setTargetKbText(e.target.value)}
                    placeholder={t("e.g. 100 (leave blank for no limit)", "যেমন 100 (খালি রাখলে সীমা নেই)")}
                    aria-invalid={Boolean(targetKbCheck.error)}
                    className={`${inputBase} pr-11 ${
                      targetKbCheck.error
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-500"
                        : ""
                    }`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    KB
                  </span>
                </div>
                {targetKbCheck.error && (
                  <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {targetKbCheck.error}
                  </p>
                )}
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {TARGET_KB_CHIPS.map((kb) => (
                    <button
                      key={kb}
                      type="button"
                      onClick={() => setTargetKbText(String(kb))}
                      className={`min-h-8 rounded-lg border text-[11px] font-semibold tabular-nums transition-colors ${
                        targetKbText === String(kb)
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                      }`}
                    >
                      ≤{kb}KB
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Output Resolution (Resize) */}
            <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t("Resize Resolution", "রেজোলিউশন রিসাইজ")}
              </p>

              <div
                role="radiogroup"
                aria-label={t("Resize mode", "রিসাইজ মোড")}
                className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950"
              >
                {(
                  [
                    { id: "crop" as const, en: "Cropped", bn: "ক্রপ সাইজ" },
                    { id: "dimensions" as const, en: "Custom px", bn: "পিক্সেল" },
                    { id: "percentage" as const, en: "Scale %", bn: "শতাংশ %" },
                  ] as const
                ).map((m) => {
                  const active = resizeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setResizeMode(m.id);
                        if (m.id !== "dimensions") setActivePresetId(null);
                      }}
                      className={`min-h-9 rounded-lg px-2 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      }`}
                    >
                      {isBn ? m.bn : m.en}
                    </button>
                  );
                })}
              </div>

              {resizeMode === "dimensions" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
                    <div>
                      <label
                        htmlFor={widthInputId}
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        {t("Width (px)", "প্রস্থ (px)")}
                      </label>
                      <input
                        id={widthInputId}
                        type="text"
                        inputMode="numeric"
                        value={widthText}
                        onChange={(e) => handleWidthChange(e.target.value)}
                        placeholder={String(activeCropPx.width)}
                        aria-invalid={Boolean(widthCheck.error)}
                        className={`mt-1 ${inputBase} ${
                          widthCheck.error
                            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-500"
                            : ""
                        }`}
                      />
                    </div>

                    <div className="flex flex-col gap-1 pt-6">
                      <button
                        type="button"
                        onClick={handleToggleAspectLock}
                        aria-pressed={keepAspectRatio}
                        title={
                          keepAspectRatio
                            ? t("Aspect ratio locked", "অনুপাত লক করা আছে")
                            : t("Aspect ratio unlocked", "অনুপাত আনলক করা আছে")
                        }
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                          keepAspectRatio
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "border-slate-200 bg-white text-slate-400 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:text-white"
                        }`}
                      >
                        {keepAspectRatio ? (
                          <Lock className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Unlock className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor={heightInputId}
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        {t("Height (px)", "উচ্চতা (px)")}
                      </label>
                      <input
                        id={heightInputId}
                        type="text"
                        inputMode="numeric"
                        value={heightText}
                        onChange={(e) => handleHeightChange(e.target.value)}
                        placeholder={String(activeCropPx.height)}
                        aria-invalid={Boolean(heightCheck.error)}
                        className={`mt-1 ${inputBase} ${
                          heightCheck.error
                            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-500"
                            : ""
                        }`}
                      />
                    </div>
                  </div>

                  {(widthCheck.error || heightCheck.error) && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {widthCheck.error || heightCheck.error}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={handleSwapDimensions}
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("Swap W/H", "প্রস্থ/উচ্চতা বদলান")}
                    </button>
                    <span className="tabular-nums text-[11px]">
                      {t("Max", "সর্বোচ্চ")} {MAX_EDITOR_DIMENSION.toLocaleString("en-US")}px
                    </span>
                  </div>
                </div>
              )}

              {resizeMode === "percentage" && (
                <div className="space-y-2.5">
                  <div className="relative">
                    <input
                      id={percentInputId}
                      type="text"
                      inputMode="numeric"
                      value={percentText}
                      onChange={(e) => setPercentText(e.target.value)}
                      aria-label={t("Scale percentage", "স্কেল শতাংশ")}
                      aria-invalid={Boolean(percentCheck.error)}
                      className={`${inputBase} pr-9 ${
                        percentCheck.error
                          ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-500"
                          : ""
                      }`}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                      %
                    </span>
                  </div>
                  {percentCheck.error && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {percentCheck.error}
                    </p>
                  )}
                  <div className="grid grid-cols-4 gap-1.5">
                    {PERCENT_CHIPS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setPercentText(String(pct))}
                        className={`min-h-8 rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                          percentText === String(pct)
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {resizeMode !== "crop" && (
                <label
                  htmlFor={allowEnlargeId}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <input
                    id={allowEnlargeId}
                    type="checkbox"
                    checked={allowEnlarging}
                    onChange={(e) => setAllowEnlarging(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>
                    <span className="block font-semibold text-slate-800 dark:text-slate-200">
                      {t("Allow enlarging", "মূল সাইজের চেয়ে বড় করার অনুমতি")}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {t(
                        `Off by default so cropped images aren't blurred. Max ${MAX_EDITOR_SCALE_PERCENT}%.`,
                        "ডিফল্টভাবে বন্ধ থাকে যাতে ছোট ছবি ঝাপসা না হয়।"
                      )}
                    </span>
                  </span>
                </label>
              )}

              {/* Quick Social & BD Portal Presets */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t("Quick Crop + Size Presets", "দ্রুত প্রিসেট (ক্রপ + সাইজ)")}
                </p>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1.5">
                    {formPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`min-h-8 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                          activePresetId === preset.id
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700"
                        }`}
                      >
                        {isBn ? preset.labelBn : preset.labelEn}{" "}
                        <span className="tabular-nums opacity-65">
                          {preset.width}×{preset.height}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {socialPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`min-h-8 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                          activePresetId === preset.id
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-700"
                        }`}
                      >
                        {isBn ? preset.labelBn : preset.labelEn}{" "}
                        <span className="tabular-nums opacity-65">
                          {preset.width}×{preset.height}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Live Output Summary & Download Actions */}
            {activeItem && (
              <div className="space-y-3.5 border-t border-slate-100 pt-5 dark:border-slate-800">
                {/* Live Output Metrics Box */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {activeItem.status === "processing" ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          {t("Updating output…", "আউটপুট তৈরি হচ্ছে…")}
                        </span>
                      ) : activeItem.result ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {t("Ready to save", "সেভ করার জন্য প্রস্তুত")}
                        </span>
                      ) : (
                        t("Output summary", "আউটপুট সারাংশ")
                      )}
                    </span>
                    {activeItem.result && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          !activeItem.result.isLarger
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        }`}
                      >
                        {!activeItem.result.isLarger ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />−
                            {activeItem.result.sizeDeltaPercent.toFixed(1)}%
                          </>
                        ) : (
                          <>+{Math.abs(activeItem.result.sizeDeltaPercent).toFixed(1)}%</>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 space-y-1 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    <div className="flex items-center justify-between gap-2">
                      <span>{t("Resolution", "রেজোলিউশন")}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {activeItem.originalWidth ?? "—"}×{activeItem.originalHeight ?? "—"} →{" "}
                        {activeItem.result
                          ? `${activeItem.result.width}×${activeItem.result.height}`
                          : `${activePlannedOutput.width}×${activePlannedOutput.height}`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>{t("File size", "ফাইল সাইজ")}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatBytesCompact(activeItem.file.size)} →{" "}
                        {activeItem.result
                          ? formatBytesCompact(activeItem.result.newSize)
                          : "…"}
                      </span>
                    </div>
                    {activeItem.result?.targetMaxKb && (
                      <div className="flex items-center justify-between gap-2">
                        <span>{t("Target limit", "টার্গেট সীমা")}</span>
                        <span
                          className={`font-semibold ${
                            activeItem.result.targetMet
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          {activeItem.result.targetMet
                            ? t(
                                `Met (≤${activeItem.result.targetMaxKb}KB${activeItem.result.appliedQuality ? ` · Q${activeItem.result.appliedQuality}` : ""})`,
                                `পূরণ হয়েছে (≤${activeItem.result.targetMaxKb}KB)`
                              )
                            : t(
                                `Closest possible to ${activeItem.result.targetMaxKb}KB`,
                                `${activeItem.result.targetMaxKb}KB-এর সবচেয়ে কাছাকাছি`
                              )}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Editable Filename */}
                <div>
                  <label
                    htmlFor={filenameId}
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t("Output Filename", "ফাইলের নাম")}
                  </label>
                  <div className="relative mt-1">
                    <input
                      id={filenameId}
                      type="text"
                      value={activeItem.customBaseName}
                      onChange={(e) =>
                        updateActiveItem((it) => ({
                          ...it,
                          customBaseName: e.target.value,
                        }))
                      }
                      placeholder={`${stripFileExtension(activeItem.file.name)}-edited`}
                      className={`${inputBase} pr-14 font-sans`}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-slate-400">
                      {effectiveFormatInfo.extension}
                    </span>
                  </div>
                </div>

                {/* Primary Save / Download CTA */}
                <button
                  type="button"
                  disabled={
                    hasValidationError ||
                    activeItem.status === "processing" ||
                    activeItem.status === "error"
                  }
                  onClick={() => void handleDownloadActive()}
                  className={`${primaryBtn} w-full`}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {t(
                    `Download ${effectiveFormatInfo.label}`,
                    `${effectiveFormatInfo.label} ডাউনলোড করুন`
                  )}
                </button>

                {/* Multi-Image ZIP Export (Only when 2+ images loaded) */}
                {items.length >= 2 && (
                  <button
                    type="button"
                    disabled={hasValidationError || isZipping}
                    onClick={() => void handleDownloadAllZip()}
                    className={`${ghostBtn} w-full`}
                  >
                    {isZipping ? (
                      <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    )}
                    {isZipping && zipProgress
                      ? t(
                          `Exporting ZIP (${zipProgress.current}/${zipProgress.total})…`,
                          `ZIP তৈরি হচ্ছে (${toBanglaDigits(zipProgress.current)}/${toBanglaDigits(zipProgress.total)})…`
                        )
                      : t(
                          `Download all as ZIP (${items.length})`,
                          `সবগুলো ZIP ডাউনলোড (${toBanglaDigits(items.length)})`
                        )}
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
