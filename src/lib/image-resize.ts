export const MAX_RESIZE_DIMENSION = 10000;
export const MIN_RESIZE_DIMENSION = 1;
export const MIN_RESIZE_PERCENT = 1;
export const MAX_RESIZE_PERCENT = 400;
export const DEFAULT_LOSSY_QUALITY = 92;
export const MIN_LOSSY_QUALITY = 50;
export const MAX_LOSSY_QUALITY = 100;
export const MIN_TARGET_KB = 5;
export const MAX_TARGET_KB = 20000;
const MIN_AUTO_QUALITY = 0.08;
const MIN_AUTO_DIMENSION = 32;
const MAX_SNAPSHOT_BYTES = 50 * 1024 * 1024;
const MAX_DATAURL_FALLBACK_BYTES = 25 * 1024 * 1024;
const SAFE_TARGET_KB_INITIAL_PIXELS = 4096 * 4096;
const SAFE_TARGET_KB_INITIAL_DIM = 4096;

const CANVAS_FALLBACK_LIMITS: ReadonlyArray<{ maxPixels: number; maxDim: number }> = [
  { maxPixels: 4096 * 4096, maxDim: 4096 },
  { maxPixels: 3072 * 3072, maxDim: 3072 },
  { maxPixels: 2560 * 2560, maxDim: 2560 },
  { maxPixels: 2048 * 2048, maxDim: 2048 },
  { maxPixels: 1600 * 1600, maxDim: 1600 },
];

export type ImageResizeErrorCode =
  | "UNSUPPORTED_FORMAT"
  | "HEIC_UNSUPPORTED"
  | "FILE_UNREADABLE"
  | "IMAGE_DECODE_FAILED"
  | "INVALID_IMAGE_DIMENSIONS"
  | "CANVAS_UNAVAILABLE"
  | "ENCODE_FAILED";

export type SupportedFormatKey = "jpeg" | "png" | "webp";
export type ResizeInputMode = "dimensions" | "percentage";
export type ResizeFitMode = "fit" | "cover" | "stretch";

export interface ImageFormatInfo {
  key: SupportedFormatKey;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  label: "JPG" | "PNG" | "WebP";
  extension: string;
  supportsQuality: boolean;
  supportsAlpha: boolean;
}

export interface ResizePreset {
  id: string;
  group: "social" | "forms";
  labelEn: string;
  labelBn: string;
  width: number;
  height: number;
  recommendedFit: ResizeFitMode;
}

export interface SameFormatResizeOptions {
  mode: ResizeInputMode;
  fitMode: ResizeFitMode;
  width: number | null;
  height: number | null;
  percentage: number;
  allowEnlarging: boolean;
  /** Used only for lossy formats (JPG & WebP); PNG remains lossless */
  quality: number;
  /** Optional maximum output file size in kilobytes (e.g. 200 for "Under 200 KB") */
  targetMaxKb: number | null;
}

export interface ResizeDrawPlan {
  destWidth: number;
  destHeight: number;
  srcX: number;
  srcY: number;
  srcWidth: number;
  srcHeight: number;
  wasResized: boolean;
  wasCropped: boolean;
  wasClampedToOriginal: boolean;
}

export interface SameFormatResizeResult {
  blob: Blob;
  outputFilename: string;
  format: ImageFormatInfo;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  originalSize: number;
  newSize: number;
  sizeDeltaPercent: number;
  wasCropped: boolean;
  wasClampedToOriginal: boolean;
  targetMaxKb: number | null;
  targetMet: boolean | null;
  appliedQuality: number | null;
  autoDownscaledForTarget: boolean;
}

export const RESIZE_PRESETS: readonly ResizePreset[] = [
  {
    id: "yt-thumb",
    group: "social",
    labelEn: "YouTube Thumbnail",
    labelBn: "ইউটিউব থাম্বনেইল",
    width: 1280,
    height: 720,
    recommendedFit: "cover",
  },
  {
    id: "ig-square",
    group: "social",
    labelEn: "Instagram Post",
    labelBn: "ইনস্টাগ্রাম পোস্ট",
    width: 1080,
    height: 1080,
    recommendedFit: "cover",
  },
  {
    id: "ig-story",
    group: "social",
    labelEn: "Story / Reels",
    labelBn: "স্টোরি / রিলস",
    width: 1080,
    height: 1920,
    recommendedFit: "cover",
  },
  {
    id: "fb-cover",
    group: "social",
    labelEn: "Facebook Cover",
    labelBn: "ফেসবুক কভার",
    width: 820,
    height: 312,
    recommendedFit: "cover",
  },
  {
    id: "full-hd",
    group: "social",
    labelEn: "Full HD 1080p",
    labelBn: "ফুল এইচডি ১০৮০পি",
    width: 1920,
    height: 1080,
    recommendedFit: "fit",
  },
  {
    id: "bd-job-photo",
    group: "forms",
    labelEn: "Teletalk / BCS Photo",
    labelBn: "টেলিটক / বিসিএস ছবি",
    width: 300,
    height: 300,
    recommendedFit: "cover",
  },
  {
    id: "bd-job-sig",
    group: "forms",
    labelEn: "Teletalk Signature",
    labelBn: "টেলিটক স্বাক্ষর",
    width: 300,
    height: 80,
    recommendedFit: "cover",
  },
  {
    id: "passport",
    group: "forms",
    labelEn: "Passport Square",
    labelBn: "পাসপোর্ট (৬০০×৬০০)",
    width: 600,
    height: 600,
    recommendedFit: "cover",
  },
];

/**
 * Detects an accepted source image format (JPG/JPEG, PNG, WebP) and preserves its exact MIME/extension.
 */
export function detectSupportedImageFormat(
  file: Pick<File, "name" | "type">
): ImageFormatInfo | null {
  const mime = file.type.trim().toLowerCase();
  const name = file.name.trim();
  const extMatch = name.match(/\.([a-z0-9]+)$/i);
  const rawExt = extMatch ? extMatch[1].toLowerCase() : "";
  const isGenericMime =
    !mime || mime === "application/octet-stream" || mime === "image/*";

  if (
    mime === "image/jpeg" ||
    mime === "image/jpg" ||
    mime === "image/pjpeg" ||
    (isGenericMime && (rawExt === "jpg" || rawExt === "jpeg"))
  ) {
    return {
      key: "jpeg",
      mimeType: "image/jpeg",
      label: "JPG",
      extension: rawExt === "jpeg" ? ".jpeg" : ".jpg",
      supportsQuality: true,
      supportsAlpha: false,
    };
  }

  if (mime === "image/png" || (isGenericMime && rawExt === "png")) {
    return {
      key: "png",
      mimeType: "image/png",
      label: "PNG",
      extension: ".png",
      supportsQuality: false,
      supportsAlpha: true,
    };
  }

  if (mime === "image/webp" || (isGenericMime && rawExt === "webp")) {
    return {
      key: "webp",
      mimeType: "image/webp",
      label: "WebP",
      extension: ".webp",
      supportsQuality: true,
      supportsAlpha: true,
    };
  }

  return null;
}

/**
 * Preserves the exact original filename & extension (falling back to format extension if missing).
 */
export function buildResizedFilename(
  originalName: string,
  format: ImageFormatInfo
): string {
  const trimmed = originalName.trim();
  if (!trimmed) return `resized-image${format.extension}`;
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot <= 0) {
    return `${trimmed}${format.extension}`;
  }
  const base = trimmed.slice(0, lastDot);
  const currentExt = trimmed.slice(lastDot).toLowerCase();
  if (
    (format.key === "jpeg" && (currentExt === ".jpg" || currentExt === ".jpeg")) ||
    (format.key === "png" && currentExt === ".png") ||
    (format.key === "webp" && currentExt === ".webp")
  ) {
    return `${base}${currentExt}`;
  }
  return `${base}${format.extension}`;
}

export function deduplicateResizedName(
  desiredName: string,
  usedNames: Set<string>
): string {
  const key = desiredName.toLowerCase();
  if (!usedNames.has(key)) {
    usedNames.add(key);
    return desiredName;
  }
  const lastDot = desiredName.lastIndexOf(".");
  const base = lastDot > 0 ? desiredName.slice(0, lastDot) : desiredName;
  const ext = lastDot > 0 ? desiredName.slice(lastDot) : "";

  let n = 2;
  while (n < 10000) {
    const candidate = `${base} (${n})${ext}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
    n += 1;
  }
  return `${base}-${Date.now()}${ext}`;
}

/**
 * Normalizes Bengali digits (০-৯) into ASCII digits (0-9) for mobile Bangla keyboards.
 */
export function normalizeAsciiDigits(raw: string): string {
  return raw.replace(/[\u09E6-\u09EF]/g, (ch) =>
    String(ch.charCodeAt(0) - 0x09e6)
  );
}

export function parsePositiveDimension(raw: string): {
  value: number | null;
  error: string | null;
} {
  const trimmed = normalizeAsciiDigits(raw).trim();
  if (!trimmed) return { value: null, error: null };
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: "Enter a whole positive number." };
  }
  const num = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(num) || num < MIN_RESIZE_DIMENSION) {
    return { value: null, error: `Minimum is ${MIN_RESIZE_DIMENSION}px.` };
  }
  if (num > MAX_RESIZE_DIMENSION) {
    return {
      value: null,
      error: `Maximum is ${MAX_RESIZE_DIMENSION.toLocaleString("en-US")}px.`,
    };
  }
  return { value: num, error: null };
}

export function parseScalePercent(
  raw: string,
  allowEnlarging: boolean
): { value: number | null; error: string | null } {
  const trimmed = normalizeAsciiDigits(raw).trim();
  if (!trimmed) return { value: null, error: "Enter a percentage." };
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: "Enter a whole positive percentage." };
  }
  const num = Number.parseInt(trimmed, 10);
  const maxAllowed = allowEnlarging ? MAX_RESIZE_PERCENT : 100;
  if (num < MIN_RESIZE_PERCENT) {
    return { value: null, error: `Minimum is ${MIN_RESIZE_PERCENT}%.` };
  }
  if (num > maxAllowed) {
    return {
      value: null,
      error: allowEnlarging
        ? `Maximum is ${MAX_RESIZE_PERCENT}%.`
        : "Enable 'Allow enlarging' to scale above 100%.",
    };
  }
  return { value: num, error: null };
}

/**
 * Validates an optional target max file size in KB (empty string = disabled).
 */
export function parseTargetKbInput(raw: string): {
  value: number | null;
  error: string | null;
} {
  const trimmed = normalizeAsciiDigits(raw).trim();
  if (!trimmed) return { value: null, error: null };
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: "Enter a whole number in KB (e.g. 200)." };
  }
  const num = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(num) || num < MIN_TARGET_KB) {
    return { value: null, error: `Minimum target size is ${MIN_TARGET_KB} KB.` };
  }
  if (num > MAX_TARGET_KB) {
    return {
      value: null,
      error: `Maximum target size is ${MAX_TARGET_KB.toLocaleString("en-US")} KB.`,
    };
  }
  return { value: num, error: null };
}

/**
 * Estimates a safe proportional scale factor (< 1) to reduce encoded byte size toward targetBytes.
 */
export function computeNextDownscaleFactor(
  currentBytes: number,
  targetBytes: number
): number {
  if (currentBytes <= 0 || targetBytes <= 0 || currentBytes <= targetBytes) {
    return 1;
  }
  const ratio = Math.sqrt(targetBytes / currentBytes) * 0.92;
  return Math.max(0.45, Math.min(0.88, ratio));
}

export function computeLinkedDimension(
  axis: "width" | "height",
  value: number,
  refWidth: number,
  refHeight: number
): number {
  if (refWidth <= 0 || refHeight <= 0 || value <= 0) return value;
  const computed =
    axis === "width"
      ? Math.round((value * refHeight) / refWidth)
      : Math.round((value * refWidth) / refHeight);
  return Math.max(MIN_RESIZE_DIMENSION, Math.min(MAX_RESIZE_DIMENSION, computed));
}

function clampPx(v: number): number {
  return Math.max(MIN_RESIZE_DIMENSION, Math.min(MAX_RESIZE_DIMENSION, Math.round(v)));
}

/**
 * Pure resize & center-crop draw plan supporting Fit (aspect locked), Cover (smart center crop),
 * Stretch (exact fill), Percentage scaling, and anti-upscale clamping.
 */
export function computeResizePlan(
  originalWidth: number,
  originalHeight: number,
  options: SameFormatResizeOptions
): ResizeDrawPlan {
  const origW = Math.max(1, Math.round(originalWidth));
  const origH = Math.max(1, Math.round(originalHeight));

  if (options.mode === "percentage") {
    const rawPct = Number.isFinite(options.percentage) ? options.percentage : 100;
    const effectivePct = options.allowEnlarging
      ? Math.min(MAX_RESIZE_PERCENT, Math.max(MIN_RESIZE_PERCENT, rawPct))
      : Math.min(100, Math.max(MIN_RESIZE_PERCENT, rawPct));
    const wasClamped = !options.allowEnlarging && rawPct > 100;
    const scale = effectivePct / 100;
    const destW = clampPx(origW * scale);
    const destH = clampPx(origH * scale);
    return {
      destWidth: destW,
      destHeight: destH,
      srcX: 0,
      srcY: 0,
      srcWidth: origW,
      srcHeight: origH,
      wasResized: destW !== origW || destH !== origH,
      wasCropped: false,
      wasClampedToOriginal: wasClamped,
    };
  }

  // mode === "dimensions"
  const reqW = options.width && options.width > 0 ? clampPx(options.width) : null;
  const reqH = options.height && options.height > 0 ? clampPx(options.height) : null;

  if (reqW === null && reqH === null) {
    return {
      destWidth: origW,
      destHeight: origH,
      srcX: 0,
      srcY: 0,
      srcWidth: origW,
      srcHeight: origH,
      wasResized: false,
      wasCropped: false,
      wasClampedToOriginal: false,
    };
  }

  // 1. Fit (Keep Aspect Ratio — never crops, never stretches)
  if (options.fitMode === "fit" || reqW === null || reqH === null) {
    let scale: number;
    if (reqW !== null && reqH !== null) {
      scale = Math.min(reqW / origW, reqH / origH);
    } else if (reqW !== null) {
      scale = reqW / origW;
    } else {
      scale = (reqH as number) / origH;
    }

    let wasClamped = false;
    if (!options.allowEnlarging && scale > 1) {
      scale = 1;
      wasClamped = true;
    }

    const maxScale = Math.min(
      MAX_RESIZE_DIMENSION / origW,
      MAX_RESIZE_DIMENSION / origH
    );
    scale = Math.min(scale, maxScale);

    const destW = clampPx(origW * scale);
    const destH = clampPx(origH * scale);
    return {
      destWidth: destW,
      destHeight: destH,
      srcX: 0,
      srcY: 0,
      srcWidth: origW,
      srcHeight: origH,
      wasResized: destW !== origW || destH !== origH,
      wasCropped: false,
      wasClampedToOriginal: wasClamped,
    };
  }

  // 2. Smart Center-Crop (Cover — exact target aspect ratio without distortion)
  if (options.fitMode === "cover") {
    const targetRatio = reqW / reqH;
    const origRatio = origW / origH;

    let cropW = origW;
    let cropH = origH;
    if (origRatio > targetRatio) {
      // Source is wider than target -> crop left/right equally
      cropW = Math.min(origW, Math.max(1, Math.round(origH * targetRatio)));
      cropH = origH;
    } else if (origRatio < targetRatio) {
      // Source is taller than target -> crop top/bottom equally
      cropW = origW;
      cropH = Math.min(origH, Math.max(1, Math.round(origW / targetRatio)));
    }

    const srcX = Math.max(0, Math.floor((origW - cropW) / 2));
    const srcY = Math.max(0, Math.floor((origH - cropH) / 2));

    let destW = reqW;
    let destH = reqH;
    let wasClamped = false;

    if (!options.allowEnlarging && (destW > cropW || destH > cropH)) {
      // Preserve exact target aspect ratio without upscaling beyond cropped source pixels
      const downScale = Math.min(cropW / destW, cropH / destH);
      destW = clampPx(destW * downScale);
      destH = clampPx(destH * downScale);
      wasClamped = true;
    }

    return {
      destWidth: destW,
      destHeight: destH,
      srcX,
      srcY,
      srcWidth: cropW,
      srcHeight: cropH,
      wasResized: destW !== origW || destH !== origH,
      wasCropped: cropW !== origW || cropH !== origH,
      wasClampedToOriginal: wasClamped,
    };
  }

  // 3. Stretch (Exact Fill — ignores aspect ratio)
  let destW = reqW;
  let destH = reqH;
  let wasClamped = false;
  if (!options.allowEnlarging) {
    if (destW > origW || destH > origH) {
      wasClamped = true;
    }
    destW = Math.min(destW, origW);
    destH = Math.min(destH, origH);
  }

  return {
    destWidth: clampPx(destW),
    destHeight: clampPx(destH),
    srcX: 0,
    srcY: 0,
    srcWidth: origW,
    srcHeight: origH,
    wasResized: destW !== origW || destH !== origH,
    wasCropped: false,
    wasClampedToOriginal: wasClamped,
  };
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const HEIF_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "mif1",
  "msf1",
]);

/**
 * Detects an ISO BMFF HEIC/HEIF container header (common on Samsung/iPhone cameras)
 * even when renamed to `.jpg`.
 */
export function isHeifHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  const ftyp = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (ftyp !== "ftyp") return false;
  const brand = String.fromCharCode(
    bytes[8],
    bytes[9],
    bytes[10],
    bytes[11]
  ).toLowerCase();
  return HEIF_BRANDS.has(brand);
}

/**
 * Proportionally scales dimensions down so they stay within both maxPixels and maxDimension.
 */
export function fitDimensionsWithinCanvasLimits(
  width: number,
  height: number,
  maxPixels: number,
  maxDimension: number
): { width: number; height: number; scaled: boolean } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  let scale = 1;

  if (safeW > maxDimension || safeH > maxDimension) {
    scale = Math.min(scale, maxDimension / Math.max(safeW, safeH));
  }
  const area = safeW * safeH;
  if (area > maxPixels) {
    scale = Math.min(scale, Math.sqrt(maxPixels / area));
  }

  if (scale >= 1) {
    return { width: safeW, height: safeH, scaled: false };
  }

  return {
    width: Math.max(1, Math.floor(safeW * scale)),
    height: Math.max(1, Math.floor(safeH * scale)),
    scaled: true,
  };
}

/**
 * Decodes a base64 `data:` URL into a Blob (fallback when mobile `canvas.toBlob` returns null).
 */
export function dataUrlToBlob(
  dataUrl: string,
  fallbackMimeType: string
): Blob | null {
  if (!dataUrl || dataUrl === "data:," || !dataUrl.startsWith("data:")) {
    return null;
  }
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx <= 0) return null;

  const meta = dataUrl.slice(5, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);
  if (!payload) return null;

  const mimeMatch = meta.match(/^([^;]+)/);
  const mimeType = mimeMatch ? mimeMatch[1] : fallbackMimeType;
  const isBase64 = /;base64$/i.test(meta);

  try {
    if (isBase64) {
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      if (bytes.byteLength === 0) return null;
      return new Blob([bytes], { type: mimeType });
    }
    const decoded = decodeURIComponent(payload);
    if (!decoded) return null;
    return new Blob([decoded], { type: mimeType });
  } catch {
    return null;
  }
}

/**
 * Detects JPG, PNG, or WebP from raw file magic bytes when mobile pickers omit both MIME type & extension.
 */
export function detectFormatFromHeaderBytes(
  bytes: Uint8Array
): ImageFormatInfo | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return {
      key: "jpeg",
      mimeType: "image/jpeg",
      label: "JPG",
      extension: ".jpg",
      supportsQuality: true,
      supportsAlpha: false,
    };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return {
      key: "png",
      mimeType: "image/png",
      label: "PNG",
      extension: ".png",
      supportsQuality: false,
      supportsAlpha: true,
    };
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "RIFF" &&
    String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === "WEBP"
  ) {
    return {
      key: "webp",
      mimeType: "image/webp",
      label: "WebP",
      extension: ".webp",
      supportsQuality: true,
      supportsAlpha: true,
    };
  }
  return null;
}

function readBlobViaFileReader(file: Blob): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    if (typeof FileReader === "undefined") {
      reject(new Error("FILE_UNREADABLE"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error("FILE_UNREADABLE"));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("FILE_UNREADABLE"));
    reader.readAsArrayBuffer(file);
  });
}

async function readBlobViaObjectUrlFetch(file: Blob): Promise<ArrayBuffer> {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function" || typeof fetch !== "function") {
    throw new Error("FILE_UNREADABLE");
  }
  const url = URL.createObjectURL(file);
  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error("FILE_UNREADABLE");
    }
    return await res.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function readFileAsArrayBuffer(file: Blob): Promise<ArrayBuffer> {
  let lastError: unknown = new Error("FILE_UNREADABLE");

  if (typeof file.arrayBuffer === "function") {
    try {
      const buf = await file.arrayBuffer();
      if (buf.byteLength > 0 || file.size === 0) return buf;
    } catch (err) {
      lastError = err;
    }
  }

  try {
    const buf = await readBlobViaFileReader(file);
    if (buf.byteLength > 0 || file.size === 0) return buf;
  } catch (err) {
    lastError = err;
  }

  try {
    const buf = await readBlobViaObjectUrlFetch(file);
    if (buf.byteLength > 0 || file.size === 0) return buf;
  } catch (err) {
    lastError = err;
  }

  if (typeof Response !== "undefined") {
    try {
      const buf = await new Response(file).arrayBuffer();
      if (buf.byteLength > 0 || file.size === 0) return buf;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError;
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string" && reader.result.startsWith("data:")) {
        resolve(reader.result);
      } else {
        reject(new Error("FILE_UNREADABLE"));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("FILE_UNREADABLE"));
    reader.readAsDataURL(file);
  });
}

/**
 * Snapshots a picked File into an in-memory File copy once upon selection, with multi-method
 * reading and short retries for Android activity-resume `content://` URI staging delays.
 * Prevents Android Chrome / Samsung Internet handle invalidation when re-running "Resize all".
 */
export async function snapshotImageFile(file: File): Promise<File> {
  if (file.size <= 0 || file.size > MAX_SNAPSHOT_BYTES) {
    return file;
  }
  const retryDelays = [0, 250, 600];
  for (const wait of retryDelays) {
    if (wait > 0) {
      await delayMs(wait);
    }
    try {
      const buffer = await readFileAsArrayBuffer(file);
      if (buffer.byteLength > 0) {
        return new File([buffer], file.name, {
          type: file.type,
          lastModified: file.lastModified,
        });
      }
    } catch {
      // Retry next attempt after brief delay
    }
  }
  // Fall back to original File handle so decoder can still try objectURL / ImageBitmap
  return file;
}

/**
 * Detects an accepted format from MIME/extension first, falling back to sniffing header bytes
 * when Android file pickers return extensionless files without a MIME type.
 */
export async function detectSupportedImageFormatAsync(
  file: File
): Promise<ImageFormatInfo | null> {
  const direct = detectSupportedImageFormat(file);
  if (direct) return direct;
  try {
    const head = file.slice(0, 16);
    const buf = await readFileAsArrayBuffer(head);
    return detectFormatFromHeaderBytes(new Uint8Array(buf));
  } catch {
    return null;
  }
}

async function detectHeifFile(file: File): Promise<boolean> {
  try {
    const head = file.slice(0, 16);
    const buffer = await readFileAsArrayBuffer(head);
    return isHeifHeader(new Uint8Array(buffer));
  } catch {
    return false;
  }
}

function isNotReadableError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === "NotReadableError" ||
    err.message === "FILE_UNREADABLE" ||
    /notreadable|permission|could not be read/i.test(err.message)
  );
}

interface DecodedSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

type DecodeStrategy = "html-image-blob" | "image-bitmap" | "html-image-dataurl";

const DECODE_STRATEGIES: readonly DecodeStrategy[] = [
  "html-image-blob",
  "image-bitmap",
  "html-image-dataurl",
];

async function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.decoding = "async";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("IMAGE_DECODE_FAILED"));
    el.src = src;
  });

  if (typeof img.decode === "function") {
    try {
      await img.decode();
    } catch {
      // Some mobile browsers reject img.decode() even when onload already succeeded
    }
  }

  return img;
}

async function decodeWithStrategy(
  file: File,
  strategy: DecodeStrategy
): Promise<DecodedSource> {
  if (strategy === "html-image-blob") {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadHtmlImage(url);
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        throw new Error("INVALID_IMAGE_DIMENSIONS");
      }
      return {
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(url),
      };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  if (strategy === "image-bitmap") {
    if (typeof createImageBitmap !== "function") {
      throw new Error("IMAGE_DECODE_FAILED");
    }
    const bitmap = await createImageBitmap(file);
    if (bitmap.width <= 0 || bitmap.height <= 0) {
      bitmap.close();
      throw new Error("INVALID_IMAGE_DIMENSIONS");
    }
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  // strategy === "html-image-dataurl"
  if (file.size > MAX_DATAURL_FALLBACK_BYTES) {
    throw new Error("IMAGE_DECODE_FAILED");
  }
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadHtmlImage(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (width <= 0 || height <= 0) {
    throw new Error("INVALID_IMAGE_DIMENSIONS");
  }
  return {
    source: img,
    width,
    height,
    cleanup: () => {
      img.src = "";
    },
  };
}

export async function probeImageSize(
  file: File
): Promise<{ width: number; height: number }> {
  let lastError: unknown = new Error("IMAGE_DECODE_FAILED");
  for (const strategy of DECODE_STRATEGIES) {
    try {
      const decoded = await decodeWithStrategy(file, strategy);
      try {
        return { width: decoded.width, height: decoded.height };
      } finally {
        decoded.cleanup();
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

function drawToCanvas(
  source: CanvasImageSource,
  format: ImageFormatInfo,
  origWidth: number,
  origHeight: number,
  srcX: number,
  srcY: number,
  srcWidth: number,
  srcHeight: number,
  destWidth: number,
  destHeight: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = destWidth;
  canvas.height = destHeight;

  // Use standard 2D context (avoid `{ alpha: false }` which triggers encoder bugs on some mobile GPUs)
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    releaseCanvas(canvas);
    throw new Error("CANVAS_UNAVAILABLE");
  }

  try {
    if (format.supportsAlpha) {
      ctx.clearRect(0, 0, destWidth, destHeight);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, destWidth, destHeight);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const isFullSource =
      srcX === 0 &&
      srcY === 0 &&
      srcWidth === origWidth &&
      srcHeight === origHeight;

    if (isFullSource) {
      ctx.drawImage(source, 0, 0, destWidth, destHeight);
    } else {
      const safeX = Math.max(0, Math.min(origWidth - 1, srcX));
      const safeY = Math.max(0, Math.min(origHeight - 1, srcY));
      const safeW = Math.max(1, Math.min(origWidth - safeX, srcWidth));
      const safeH = Math.max(1, Math.min(origHeight - safeY, srcHeight));
      ctx.drawImage(
        source,
        safeX,
        safeY,
        safeW,
        safeH,
        0,
        0,
        destWidth,
        destHeight
      );
    }
  } catch (err) {
    releaseCanvas(canvas);
    throw err;
  }

  return canvas;
}

async function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  mimeType: ImageFormatInfo["mimeType"],
  quality?: number
): Promise<Blob> {
  if (typeof canvas.toBlob === "function") {
    try {
      const blob = await new Promise<Blob | null>((resolve, reject) => {
        try {
          canvas.toBlob((result) => resolve(result), mimeType, quality);
        } catch (err) {
          reject(err);
        }
      });
      if (blob && blob.size > 0) {
        return blob;
      }
    } catch {
      // Fall through to toDataURL fallback
    }
  }

  // Fallback for mobile browsers / WebViews where canvas.toBlob returns null
  try {
    const dataUrl = canvas.toDataURL(mimeType, quality);
    const fallbackBlob = dataUrlToBlob(dataUrl, mimeType);
    if (fallbackBlob && fallbackBlob.size > 0) {
      return fallbackBlob;
    }
  } catch {
    // Throw ENCODE_FAILED below
  }

  throw new Error("ENCODE_FAILED");
}

/**
 * Draws and encodes at the requested dimensions, automatically stepping down through safe
 * mobile hardware canvas caps if the browser rejects a very large canvas (e.g. 32MP–64MP phone photos).
 */
async function renderAndEncodeWithCanvasFallback(
  source: CanvasImageSource,
  format: ImageFormatInfo,
  origWidth: number,
  origHeight: number,
  plan: ResizeDrawPlan,
  requestedWidth: number,
  requestedHeight: number,
  quality?: number
): Promise<{ canvas: HTMLCanvasElement; blob: Blob; width: number; height: number; downscaledForCanvasLimit: boolean }> {
  const candidates: Array<{ width: number; height: number; downscaled: boolean }> = [
    { width: requestedWidth, height: requestedHeight, downscaled: false },
  ];

  for (const limit of CANVAS_FALLBACK_LIMITS) {
    const fitted = fitDimensionsWithinCanvasLimits(
      requestedWidth,
      requestedHeight,
      limit.maxPixels,
      limit.maxDim
    );
    if (!fitted.scaled) continue;
    const prev = candidates[candidates.length - 1];
    if (fitted.width < prev.width || fitted.height < prev.height) {
      candidates.push({
        width: fitted.width,
        height: fitted.height,
        downscaled: true,
      });
    }
  }

  let lastError: unknown = new Error("ENCODE_FAILED");
  for (const candidate of candidates) {
    let canvas: HTMLCanvasElement | null = null;
    try {
      canvas = drawToCanvas(
        source,
        format,
        origWidth,
        origHeight,
        plan.srcX,
        plan.srcY,
        plan.srcWidth,
        plan.srcHeight,
        candidate.width,
        candidate.height
      );
      const blob = await encodeCanvasBlob(canvas, format.mimeType, quality);
      return {
        canvas,
        blob,
        width: candidate.width,
        height: candidate.height,
        downscaledForCanvasLimit: candidate.downscaled,
      };
    } catch (err) {
      releaseCanvas(canvas);
      lastError = err;
    }
  }

  throw lastError;
}

/**
 * Binary-searches lossy quality (0.08..maxQuality) to find the highest visual quality
 * that stays at or below targetBytes.
 */
async function binarySearchLossyQuality(
  canvas: HTMLCanvasElement,
  mimeType: ImageFormatInfo["mimeType"],
  maxQuality: number,
  targetBytes: number
): Promise<{ blob: Blob; quality: number; met: boolean }> {
  // Check minimum quality first to know whether this canvas size can fit at all
  const minBlob = await encodeCanvasBlob(canvas, mimeType, MIN_AUTO_QUALITY);
  if (minBlob.size > targetBytes) {
    return { blob: minBlob, quality: MIN_AUTO_QUALITY, met: false };
  }

  let low = MIN_AUTO_QUALITY;
  let high = maxQuality;
  let bestBlob = minBlob;
  let bestQuality = MIN_AUTO_QUALITY;

  for (let step = 0; step < 7; step += 1) {
    const mid = (low + high) / 2;
    const candidate = await encodeCanvasBlob(canvas, mimeType, mid);
    if (candidate.size <= targetBytes) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  return { blob: bestBlob, quality: bestQuality, met: true };
}

async function runResizeWithDecodedSource(
  file: File,
  format: ImageFormatInfo,
  decoded: DecodedSource,
  options: SameFormatResizeOptions
): Promise<SameFormatResizeResult> {
  const { width: origW, height: origH } = decoded;
  if (origW <= 0 || origH <= 0) {
    throw new Error("INVALID_IMAGE_DIMENSIONS");
  }

  const plan = computeResizePlan(origW, origH, options);
  const startQuality = format.supportsQuality
    ? Math.min(
        MAX_LOSSY_QUALITY,
        Math.max(MIN_LOSSY_QUALITY, Math.round(options.quality))
      ) / 100
    : undefined;

  const targetKb =
    options.targetMaxKb && options.targetMaxKb >= MIN_TARGET_KB
      ? Math.round(options.targetMaxKb)
      : null;

  let requestedW = plan.destWidth;
  let requestedH = plan.destHeight;
  let autoDownscaledForTarget = false;

  // When only a target KB budget is set (no explicit W/H) on a massive 16MP–64MP phone photo,
  // cap the initial working canvas to 4096px / 16.7MP to avoid mobile OOM before KB downscaling.
  if (
    targetKb !== null &&
    options.mode === "dimensions" &&
    options.width === null &&
    options.height === null
  ) {
    const capped = fitDimensionsWithinCanvasLimits(
      requestedW,
      requestedH,
      SAFE_TARGET_KB_INITIAL_PIXELS,
      SAFE_TARGET_KB_INITIAL_DIM
    );
    if (capped.scaled) {
      requestedW = capped.width;
      requestedH = capped.height;
      autoDownscaledForTarget = true;
    }
  }

  let canvas: HTMLCanvasElement | null = null;
  try {
    const initial = await renderAndEncodeWithCanvasFallback(
      decoded.source,
      format,
      origW,
      origH,
      plan,
      requestedW,
      requestedH,
      startQuality
    );
    canvas = initial.canvas;
    let blob = initial.blob;
    let finalWidth = initial.width;
    let finalHeight = initial.height;
    if (initial.downscaledForCanvasLimit && targetKb !== null) {
      autoDownscaledForTarget = true;
    }

    let appliedQuality: number | null =
      startQuality !== undefined ? Math.round(startQuality * 100) : null;
    let targetMet: boolean | null = null;

    if (targetKb !== null) {
      const targetBytes = targetKb * 1024;

      if (blob.size <= targetBytes) {
        targetMet = true;
      } else if (format.supportsQuality && startQuality !== undefined) {
        // Step 1: Try keeping requested dimensions and optimizing JPG/WebP quality
        const search = await binarySearchLossyQuality(
          canvas,
          format.mimeType,
          startQuality,
          targetBytes
        );
        blob = search.blob;
        appliedQuality = Math.round(search.quality * 100);
        targetMet = search.met;

        // Step 2: If even minimum quality exceeds targetBytes, progressively downscale dimensions
        let attempts = 0;
        while (
          !targetMet &&
          attempts < 6 &&
          Math.max(finalWidth, finalHeight) > MIN_AUTO_DIMENSION
        ) {
          attempts += 1;
          const factor = computeNextDownscaleFactor(blob.size, targetBytes);
          const nextW = Math.max(MIN_AUTO_DIMENSION, Math.round(finalWidth * factor));
          const nextH = Math.max(MIN_AUTO_DIMENSION, Math.round(finalHeight * factor));
          if (nextW === finalWidth && nextH === finalHeight) break;

          finalWidth = nextW;
          finalHeight = nextH;
          autoDownscaledForTarget = true;

          releaseCanvas(canvas);
          canvas = drawToCanvas(
            decoded.source,
            format,
            origW,
            origH,
            plan.srcX,
            plan.srcY,
            plan.srcWidth,
            plan.srcHeight,
            finalWidth,
            finalHeight
          );

          // Try a balanced quality at the smaller dimensions before binary searching
          const balanced = Math.min(startQuality, 0.78);
          const trial = await encodeCanvasBlob(canvas, format.mimeType, balanced);
          if (trial.size <= targetBytes) {
            blob = trial;
            appliedQuality = Math.round(balanced * 100);
            targetMet = true;
            break;
          }

          const stepSearch = await binarySearchLossyQuality(
            canvas,
            format.mimeType,
            balanced,
            targetBytes
          );
          blob = stepSearch.blob;
          appliedQuality = Math.round(stepSearch.quality * 100);
          targetMet = stepSearch.met;
        }
      } else {
        // Lossless PNG: progressively downscale dimensions while keeping PNG transparency
        targetMet = false;
        let attempts = 0;
        while (
          blob.size > targetBytes &&
          attempts < 8 &&
          Math.max(finalWidth, finalHeight) > MIN_AUTO_DIMENSION
        ) {
          attempts += 1;
          const factor = computeNextDownscaleFactor(blob.size, targetBytes);
          const nextW = Math.max(MIN_AUTO_DIMENSION, Math.round(finalWidth * factor));
          const nextH = Math.max(MIN_AUTO_DIMENSION, Math.round(finalHeight * factor));
          if (nextW === finalWidth && nextH === finalHeight) break;

          finalWidth = nextW;
          finalHeight = nextH;
          autoDownscaledForTarget = true;

          releaseCanvas(canvas);
          canvas = drawToCanvas(
            decoded.source,
            format,
            origW,
            origH,
            plan.srcX,
            plan.srcY,
            plan.srcWidth,
            plan.srcHeight,
            finalWidth,
            finalHeight
          );
          blob = await encodeCanvasBlob(canvas, format.mimeType);
          if (blob.size <= targetBytes) {
            targetMet = true;
            break;
          }
        }
      }
    }

    const sizeDeltaPercent =
      file.size > 0 ? ((file.size - blob.size) / file.size) * 100 : 0;

    return {
      blob,
      outputFilename: buildResizedFilename(file.name, format),
      format,
      originalWidth: origW,
      originalHeight: origH,
      width: finalWidth,
      height: finalHeight,
      originalSize: file.size,
      newSize: blob.size,
      sizeDeltaPercent,
      wasCropped: plan.wasCropped,
      wasClampedToOriginal: plan.wasClampedToOriginal,
      targetMaxKb: targetKb,
      targetMet,
      appliedQuality,
      autoDownscaledForTarget,
    };
  } finally {
    releaseCanvas(canvas);
  }
}

/**
 * Resizes a JPG/JPEG, PNG, or WebP file client-side while preserving its exact original file format.
 * Uses multi-strategy mobile-safe decoding (HTMLImageElement -> ImageBitmap -> DataURL),
 * automatic hardware canvas-limit recovery for high-megapixel phone photos, explicit canvas
 * memory cleanup, and target-KB optimization.
 */
export async function resizeImageSameFormat(
  file: File,
  options: SameFormatResizeOptions
): Promise<SameFormatResizeResult> {
  const format = await detectSupportedImageFormatAsync(file);
  if (!format) {
    throw new Error("UNSUPPORTED_FORMAT");
  }

  let lastError: unknown = new Error("IMAGE_DECODE_FAILED");
  let sawUnreadableError = false;

  for (const strategy of DECODE_STRATEGIES) {
    let decoded: DecodedSource | null = null;
    try {
      decoded = await decodeWithStrategy(file, strategy);
      return await runResizeWithDecodedSource(file, format, decoded, options);
    } catch (err) {
      if (isNotReadableError(err)) {
        sawUnreadableError = true;
      }
      lastError = err;
    } finally {
      decoded?.cleanup();
    }
  }

  if (await detectHeifFile(file)) {
    throw new Error("HEIC_UNSUPPORTED");
  }
  if (sawUnreadableError) {
    throw new Error("FILE_UNREADABLE");
  }
  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error("IMAGE_DECODE_FAILED");
}
