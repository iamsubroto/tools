import {
  computeNextDownscaleFactor,
  dataUrlToBlob,
  deduplicateResizedName,
  detectFormatFromHeaderBytes,
  detectSupportedImageFormat,
  detectSupportedImageFormatAsync,
  fitDimensionsWithinCanvasLimits,
  formatBytesCompact,
  isHeifHeader,
  normalizeAsciiDigits,
  parsePositiveDimension,
  parseScalePercent,
  parseTargetKbInput,
  probeImageSize,
  snapshotImageFile,
  type ImageFormatInfo,
  type SupportedFormatKey,
} from "./image-resize";
import { checkWebpEncodingSupport } from "./image-convert";

export {
  checkWebpEncodingSupport,
  deduplicateResizedName,
  detectFormatFromHeaderBytes,
  detectSupportedImageFormat,
  detectSupportedImageFormatAsync,
  fitDimensionsWithinCanvasLimits,
  formatBytesCompact,
  isHeifHeader,
  normalizeAsciiDigits,
  parsePositiveDimension,
  parseScalePercent,
  parseTargetKbInput,
  probeImageSize,
  snapshotImageFile,
};
export type { ImageFormatInfo, SupportedFormatKey };

export const MAX_EDITOR_DIMENSION = 10000;
export const MIN_EDITOR_DIMENSION = 1;
export const MIN_EDITOR_QUALITY = 10;
export const MAX_EDITOR_QUALITY = 100;
export const DEFAULT_EDITOR_QUALITY = 85;
export const MIN_EDITOR_SCALE_PERCENT = 1;
export const MAX_EDITOR_SCALE_PERCENT = 400;
export const MIN_TARGET_KB = 5;
export const MAX_TARGET_KB = 20000;
export const MIN_CROP_FRACTION = 0.02;
export const DEFAULT_JPG_BACKGROUND = "#ffffff";

const MIN_AUTO_QUALITY = 0.08;
const MIN_AUTO_DIMENSION = 32;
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

export type EditorOutputFormatKey = SupportedFormatKey;

export interface EditorOutputFormatInfo {
  key: EditorOutputFormatKey;
  mimeType: "image/webp" | "image/jpeg" | "image/png";
  label: "WebP" | "JPG" | "PNG";
  extension: ".webp" | ".jpg" | ".png";
  supportsQuality: boolean;
  supportsAlpha: boolean;
  tagEn: string;
  tagBn: string;
}

export const EDITOR_OUTPUT_FORMATS: Record<
  EditorOutputFormatKey,
  EditorOutputFormatInfo
> = {
  webp: {
    key: "webp",
    mimeType: "image/webp",
    label: "WebP",
    extension: ".webp",
    supportsQuality: true,
    supportsAlpha: true,
    tagEn: "Smallest · Alpha",
    tagBn: "সবচেয়ে ছোট · স্বচ্ছ",
  },
  jpeg: {
    key: "jpeg",
    mimeType: "image/jpeg",
    label: "JPG",
    extension: ".jpg",
    supportsQuality: true,
    supportsAlpha: false,
    tagEn: "Universal · Quality",
    tagBn: "সর্বজনীন · কোয়ালিটি",
  },
  png: {
    key: "png",
    mimeType: "image/png",
    label: "PNG",
    extension: ".png",
    supportsQuality: false,
    supportsAlpha: true,
    tagEn: "Lossless · Alpha",
    tagBn: "লসলেস · স্বচ্ছ",
  },
};

export const EDITOR_OUTPUT_FORMAT_LIST: readonly EditorOutputFormatInfo[] = [
  EDITOR_OUTPUT_FORMATS.webp,
  EDITOR_OUTPUT_FORMATS.jpeg,
  EDITOR_OUTPUT_FORMATS.png,
];

export type CropAspectId =
  | "free"
  | "original"
  | "1:1"
  | "4:3"
  | "3:2"
  | "16:9"
  | "9:16"
  | "15:4";

export interface CropAspectPreset {
  id: CropAspectId;
  labelEn: string;
  labelBn: string;
  /** Fixed pixel aspect ratio (width / height), or null for free / original */
  ratio: number | null;
}

export const CROP_ASPECT_PRESETS: readonly CropAspectPreset[] = [
  { id: "free", labelEn: "Free", labelBn: "ফ্রি", ratio: null },
  { id: "original", labelEn: "Original", labelBn: "মূল অনুপাত", ratio: null },
  { id: "1:1", labelEn: "1:1", labelBn: "১:১", ratio: 1 },
  { id: "4:3", labelEn: "4:3", labelBn: "৪:৩", ratio: 4 / 3 },
  { id: "3:2", labelEn: "3:2", labelBn: "৩:২", ratio: 3 / 2 },
  { id: "16:9", labelEn: "16:9", labelBn: "১৬:৯", ratio: 16 / 9 },
  { id: "9:16", labelEn: "9:16", labelBn: "৯:১৬", ratio: 9 / 16 },
  { id: "15:4", labelEn: "15:4 (Sig)", labelBn: "১৫:৪ (স্বাক্ষর)", ratio: 15 / 4 },
];

export interface NormalizedCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PixelCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CropHandle =
  | "move"
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w";

export type RotationAngle = 0 | 90 | 180 | 270;

export interface ImageTransform {
  rotation: RotationAngle;
  flipH: boolean;
  flipV: boolean;
}

export type EditorResizeMode = "crop" | "dimensions" | "percentage";

export interface EditorResizeOptions {
  mode: EditorResizeMode;
  width: number | null;
  height: number | null;
  percentage: number;
  keepAspectRatio: boolean;
  allowEnlarging: boolean;
}

export interface EditorResizePlan {
  width: number;
  height: number;
  wasResized: boolean;
  wasClampedToOriginal: boolean;
}

export interface EditorPreset {
  id: string;
  group: "social" | "forms";
  labelEn: string;
  labelBn: string;
  width: number;
  height: number;
  aspectId: CropAspectId;
}

export const EDITOR_PRESETS: readonly EditorPreset[] = [
  {
    id: "yt-thumb",
    group: "social",
    labelEn: "YouTube Thumbnail",
    labelBn: "ইউটিউব থাম্বনেইল",
    width: 1280,
    height: 720,
    aspectId: "16:9",
  },
  {
    id: "ig-square",
    group: "social",
    labelEn: "Instagram Post",
    labelBn: "ইনস্টাগ্রাম পোস্ট",
    width: 1080,
    height: 1080,
    aspectId: "1:1",
  },
  {
    id: "ig-story",
    group: "social",
    labelEn: "Story / Reels",
    labelBn: "স্টোরি / রিলস",
    width: 1080,
    height: 1920,
    aspectId: "9:16",
  },
  {
    id: "fb-cover",
    group: "social",
    labelEn: "Facebook Cover",
    labelBn: "ফেসবুক কভার",
    width: 820,
    height: 312,
    aspectId: "free",
  },
  {
    id: "full-hd",
    group: "social",
    labelEn: "Full HD 1080p",
    labelBn: "ফুল এইচডি ১০৮০পি",
    width: 1920,
    height: 1080,
    aspectId: "16:9",
  },
  {
    id: "bd-job-photo",
    group: "forms",
    labelEn: "Teletalk / BCS Photo",
    labelBn: "টেলিটক / বিসিএস ছবি",
    width: 300,
    height: 300,
    aspectId: "1:1",
  },
  {
    id: "bd-job-sig",
    group: "forms",
    labelEn: "Teletalk Signature",
    labelBn: "টেলিটক স্বাক্ষর",
    width: 300,
    height: 80,
    aspectId: "15:4",
  },
  {
    id: "passport",
    group: "forms",
    labelEn: "Passport Square",
    labelBn: "পাসপোর্ট (৬০০×৬০০)",
    width: 600,
    height: 600,
    aspectId: "1:1",
  },
];

export const FULL_CROP_RECT: NormalizedCropRect = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

export const DEFAULT_TRANSFORM: ImageTransform = {
  rotation: 0,
  flipH: false,
  flipV: false,
};

export interface ProcessEditedImageOptions {
  crop: NormalizedCropRect;
  transform: ImageTransform;
  resize: EditorResizeOptions;
  format: EditorOutputFormatKey;
  quality: number;
  backgroundColor: string;
  targetMaxKb: number | null;
  customBaseName?: string;
}

export interface EditedImageResult {
  blob: Blob;
  outputFilename: string;
  format: EditorOutputFormatInfo;
  originalWidth: number;
  originalHeight: number;
  transformedWidth: number;
  transformedHeight: number;
  croppedWidth: number;
  croppedHeight: number;
  width: number;
  height: number;
  originalSize: number;
  newSize: number;
  sizeDeltaPercent: number;
  isLarger: boolean;
  wasCropped: boolean;
  wasResized: boolean;
  wasClampedToOriginal: boolean;
  targetMaxKb: number | null;
  targetMet: boolean | null;
  appliedQuality: number | null;
  autoDownscaledForTarget: boolean;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function clampPx(value: number): number {
  return Math.max(
    MIN_EDITOR_DIMENSION,
    Math.min(MAX_EDITOR_DIMENSION, Math.round(value))
  );
}

/**
 * Returns the dimensions of the image after applying a 90° step rotation.
 */
export function getTransformedDimensions(
  origWidth: number,
  origHeight: number,
  rotation: RotationAngle
): { width: number; height: number } {
  const w = Math.max(1, Math.round(origWidth));
  const h = Math.max(1, Math.round(origHeight));
  if (rotation === 90 || rotation === 270) {
    return { width: h, height: w };
  }
  return { width: w, height: h };
}

export function rotateClockwise(rotation: RotationAngle): RotationAngle {
  return ((rotation + 90) % 360) as RotationAngle;
}

export function rotateCounterClockwise(rotation: RotationAngle): RotationAngle {
  return ((rotation + 270) % 360) as RotationAngle;
}

/**
 * Checks whether a normalized crop rectangle selects virtually the entire image.
 */
export function isFullCropRect(rect: NormalizedCropRect): boolean {
  const eps = 1e-3;
  return (
    rect.x <= eps &&
    rect.y <= eps &&
    rect.width >= 1 - eps &&
    rect.height >= 1 - eps
  );
}

/**
 * Clamps a normalized crop rectangle safely inside `[0, 1] x [0, 1]` with a minimum size.
 */
export function clampCropRect(
  rect: NormalizedCropRect,
  minFraction: number = MIN_CROP_FRACTION
): NormalizedCropRect {
  const minSize = Math.max(0.005, Math.min(0.5, minFraction));
  const width = Math.max(minSize, Math.min(1, Number.isFinite(rect.width) ? rect.width : 1));
  const height = Math.max(
    minSize,
    Math.min(1, Number.isFinite(rect.height) ? rect.height : 1)
  );
  const x = Math.max(0, Math.min(1 - width, clamp01(rect.x)));
  const y = Math.max(0, Math.min(1 - height, clamp01(rect.y)));
  return { x, y, width, height };
}

/**
 * Resolves the target pixel aspect ratio (`width / height`) for a crop aspect preset,
 * or `null` when cropping freely.
 */
export function resolveCropAspectRatio(
  aspectId: CropAspectId,
  transformedWidth: number,
  transformedHeight: number
): number | null {
  if (aspectId === "free") return null;
  if (aspectId === "original") {
    if (transformedWidth <= 0 || transformedHeight <= 0) return null;
    return transformedWidth / transformedHeight;
  }
  const found = CROP_ASPECT_PRESETS.find((p) => p.id === aspectId);
  return found?.ratio ?? null;
}

/**
 * Computes the largest centered normalized crop rectangle inside an image that matches
 * the exact target pixel aspect ratio (`targetAspect = width / height`).
 */
export function fitMaxCropForAspect(
  targetAspect: number,
  imageWidth: number,
  imageHeight: number
): NormalizedCropRect {
  if (
    !Number.isFinite(targetAspect) ||
    targetAspect <= 0 ||
    imageWidth <= 0 ||
    imageHeight <= 0
  ) {
    return { ...FULL_CROP_RECT };
  }

  const imageAspect = imageWidth / imageHeight;
  let cropW = imageWidth;
  let cropH = imageHeight;

  if (imageAspect > targetAspect) {
    cropH = imageHeight;
    cropW = imageHeight * targetAspect;
  } else {
    cropW = imageWidth;
    cropH = imageWidth / targetAspect;
  }

  const width = Math.max(MIN_CROP_FRACTION, Math.min(1, cropW / imageWidth));
  const height = Math.max(MIN_CROP_FRACTION, Math.min(1, cropH / imageHeight));
  return {
    x: (1 - width) / 2,
    y: (1 - height) / 2,
    width,
    height,
  };
}

/**
 * Converts a normalized `[0, 1]` crop rectangle into integer pixel coordinates clamped
 * within the transformed image bounds.
 */
export function cropRectToPixels(
  rect: NormalizedCropRect,
  imageWidth: number,
  imageHeight: number
): PixelCropRect {
  const imgW = Math.max(1, Math.round(imageWidth));
  const imgH = Math.max(1, Math.round(imageHeight));
  const safe = clampCropRect(rect, 0.001);

  const x = Math.max(0, Math.min(imgW - 1, Math.round(safe.x * imgW)));
  const y = Math.max(0, Math.min(imgH - 1, Math.round(safe.y * imgH)));
  const width = Math.max(1, Math.min(imgW - x, Math.round(safe.width * imgW)));
  const height = Math.max(1, Math.min(imgH - y, Math.round(safe.height * imgH)));

  return { x, y, width, height };
}

/**
 * Converts pixel crop coordinates back into a clamped normalized crop rectangle.
 */
export function pixelsToCropRect(
  px: PixelCropRect,
  imageWidth: number,
  imageHeight: number
): NormalizedCropRect {
  const imgW = Math.max(1, Math.round(imageWidth));
  const imgH = Math.max(1, Math.round(imageHeight));
  return clampCropRect(
    {
      x: px.x / imgW,
      y: px.y / imgH,
      width: px.width / imgW,
      height: px.height / imgH,
    },
    Math.min(MIN_CROP_FRACTION, 1 / Math.max(imgW, imgH))
  );
}

/**
 * Pure crop-drag math executed in isotropic image-pixel coordinates so locked aspect ratios
 * remain exact on any image shape and never drift at edges.
 */
export function applyCropDrag(
  startRect: NormalizedCropRect,
  handle: CropHandle,
  deltaXNorm: number,
  deltaYNorm: number,
  targetPixelAspect: number | null,
  imageWidth: number,
  imageHeight: number,
  minFraction: number = MIN_CROP_FRACTION
): NormalizedCropRect {
  const imgW = Math.max(1, imageWidth);
  const imgH = Math.max(1, imageHeight);
  const minW = Math.max(1, imgW * minFraction);
  const minH = Math.max(1, imgH * minFraction);

  const startL = startRect.x * imgW;
  const startT = startRect.y * imgH;
  const startW = startRect.width * imgW;
  const startH = startRect.height * imgH;
  const startR = startL + startW;
  const startB = startT + startH;

  const dx = deltaXNorm * imgW;
  const dy = deltaYNorm * imgH;

  // Move entire box without changing dimensions
  if (handle === "move") {
    const nextL = Math.max(0, Math.min(imgW - startW, startL + dx));
    const nextT = Math.max(0, Math.min(imgH - startH, startT + dy));
    return {
      x: nextL / imgW,
      y: nextT / imgH,
      width: startW / imgW,
      height: startH / imgH,
    };
  }

  // Freeform resizing (no aspect ratio lock)
  if (!targetPixelAspect || !Number.isFinite(targetPixelAspect) || targetPixelAspect <= 0) {
    let left = startL;
    let top = startT;
    let right = startR;
    let bottom = startB;

    if (handle.includes("w")) {
      left = Math.max(0, Math.min(startR - minW, startL + dx));
    }
    if (handle.includes("e")) {
      right = Math.min(imgW, Math.max(startL + minW, startR + dx));
    }
    if (handle.includes("n")) {
      top = Math.max(0, Math.min(startB - minH, startT + dy));
    }
    if (handle.includes("s")) {
      bottom = Math.min(imgH, Math.max(startT + minH, startB + dy));
    }

    return {
      x: left / imgW,
      y: top / imgH,
      width: (right - left) / imgW,
      height: (bottom - top) / imgH,
    };
  }

  // Aspect-locked resizing
  const aspect = targetPixelAspect;
  const minAspectW = Math.max(minW, minH * aspect);
  const minAspectH = minAspectW / aspect;

  // Corner handles anchor the opposite corner
  if (handle === "se" || handle === "sw" || handle === "ne" || handle === "nw") {
    const anchorX = handle.includes("e") ? startL : startR;
    const anchorY = handle.includes("s") ? startT : startB;
    const dirX = handle.includes("e") ? 1 : -1;
    const dirY = handle.includes("s") ? 1 : -1;

    const rawW = startW + dirX * dx;
    const rawH = startH + dirY * dy;

    const maxWFromEdge = dirX > 0 ? imgW - anchorX : anchorX;
    const maxHFromEdge = dirY > 0 ? imgH - anchorY : anchorY;
    const maxW = Math.min(maxWFromEdge, maxHFromEdge * aspect);

    // Choose width driven by whichever axis moved proportionally further
    const candidateW =
      Math.abs(rawW - startW) >= Math.abs(rawH * aspect - startW)
        ? rawW
        : rawH * aspect;

    const effectiveMinW = Math.min(minAspectW, maxW);
    const finalW = Math.max(effectiveMinW, Math.min(maxW, candidateW));
    const finalH = finalW / aspect;

    const left = dirX > 0 ? anchorX : anchorX - finalW;
    const top = dirY > 0 ? anchorY : anchorY - finalH;

    return {
      x: Math.max(0, left) / imgW,
      y: Math.max(0, top) / imgH,
      width: Math.min(imgW, finalW) / imgW,
      height: Math.min(imgH, finalH) / imgH,
    };
  }

  // Horizontal edge handles (e / w): anchor opposite vertical edge, keep vertical center
  if (handle === "e" || handle === "w") {
    const anchorX = handle === "e" ? startL : startR;
    const dirX = handle === "e" ? 1 : -1;
    const centerY = (startT + startB) / 2;

    const maxWFromEdge = dirX > 0 ? imgW - anchorX : anchorX;
    const maxW = Math.min(maxWFromEdge, imgH * aspect);
    const effectiveMinW = Math.min(minAspectW, maxW);
    const finalW = Math.max(effectiveMinW, Math.min(maxW, startW + dirX * dx));
    const finalH = finalW / aspect;

    const left = dirX > 0 ? anchorX : anchorX - finalW;
    const top = Math.max(0, Math.min(imgH - finalH, centerY - finalH / 2));

    return {
      x: Math.max(0, left) / imgW,
      y: top / imgH,
      width: finalW / imgW,
      height: finalH / imgH,
    };
  }

  // Vertical edge handles (n / s): anchor opposite horizontal edge, keep horizontal center
  const anchorY = handle === "s" ? startT : startB;
  const dirY = handle === "s" ? 1 : -1;
  const centerX = (startL + startR) / 2;

  const maxHFromEdge = dirY > 0 ? imgH - anchorY : anchorY;
  const maxH = Math.min(maxHFromEdge, imgW / aspect);
  const effectiveMinH = Math.min(minAspectH, maxH);
  const finalH = Math.max(effectiveMinH, Math.min(maxH, startH + dirY * dy));
  const finalW = finalH * aspect;

  const top = dirY > 0 ? anchorY : anchorY - finalH;
  const left = Math.max(0, Math.min(imgW - finalW, centerX - finalW / 2));

  return {
    x: left / imgW,
    y: Math.max(0, top) / imgH,
    width: finalW / imgW,
    height: finalH / imgH,
  };
}

/**
 * Computes paired proportional dimension when editing width or height with aspect lock enabled.
 */
export function computeProportionalOutputDim(
  changedAxis: "width" | "height",
  newValue: number,
  refWidth: number,
  refHeight: number
): number {
  if (refWidth <= 0 || refHeight <= 0 || newValue <= 0) return newValue;
  const computed =
    changedAxis === "width"
      ? Math.round((newValue * refHeight) / refWidth)
      : Math.round((newValue * refWidth) / refHeight);
  return clampPx(computed);
}

/**
 * Pure post-crop resolution calculator supporting Keep Cropped Size, Custom Pixels
 * (aspect locked or unlocked), Percentage Scale, and anti-upscale clamping.
 */
export function computeEditorResizePlan(
  croppedWidth: number,
  croppedHeight: number,
  options: EditorResizeOptions
): EditorResizePlan {
  const cropW = Math.max(1, Math.round(croppedWidth));
  const cropH = Math.max(1, Math.round(croppedHeight));

  if (options.mode === "crop") {
    return {
      width: cropW,
      height: cropH,
      wasResized: false,
      wasClampedToOriginal: false,
    };
  }

  if (options.mode === "percentage") {
    const rawPct = Number.isFinite(options.percentage) ? options.percentage : 100;
    const effectivePct = options.allowEnlarging
      ? Math.min(MAX_EDITOR_SCALE_PERCENT, Math.max(MIN_EDITOR_SCALE_PERCENT, rawPct))
      : Math.min(100, Math.max(MIN_EDITOR_SCALE_PERCENT, rawPct));
    const wasClamped = !options.allowEnlarging && rawPct > 100;
    const scale = effectivePct / 100;
    const width = clampPx(cropW * scale);
    const height = clampPx(cropH * scale);
    return {
      width,
      height,
      wasResized: width !== cropW || height !== cropH,
      wasClampedToOriginal: wasClamped,
    };
  }

  // mode === "dimensions"
  const reqW = options.width && options.width > 0 ? clampPx(options.width) : null;
  const reqH = options.height && options.height > 0 ? clampPx(options.height) : null;

  if (reqW === null && reqH === null) {
    return {
      width: cropW,
      height: cropH,
      wasResized: false,
      wasClampedToOriginal: false,
    };
  }

  if (options.keepAspectRatio) {
    let scale: number;
    if (reqW !== null && reqH !== null) {
      scale = Math.min(reqW / cropW, reqH / cropH);
    } else if (reqW !== null) {
      scale = reqW / cropW;
    } else {
      scale = (reqH as number) / cropH;
    }

    let wasClamped = false;
    if (!options.allowEnlarging && scale > 1) {
      scale = 1;
      wasClamped = true;
    }

    const maxScale = Math.min(
      MAX_EDITOR_DIMENSION / cropW,
      MAX_EDITOR_DIMENSION / cropH
    );
    scale = Math.min(scale, maxScale);

    const width = clampPx(cropW * scale);
    const height = clampPx(cropH * scale);
    return {
      width,
      height,
      wasResized: width !== cropW || height !== cropH,
      wasClampedToOriginal: wasClamped,
    };
  }

  // Unlocked aspect ratio (exact dimensions)
  const rawW = reqW ?? cropW;
  const rawH = reqH ?? cropH;
  let wasClamped = false;
  let width = rawW;
  let height = rawH;

  if (!options.allowEnlarging) {
    if (rawW > cropW || rawH > cropH) {
      wasClamped = true;
    }
    width = Math.min(rawW, cropW);
    height = Math.min(rawH, cropH);
  }

  const finalW = clampPx(width);
  const finalH = clampPx(height);
  return {
    width: finalW,
    height: finalH,
    wasResized: finalW !== cropW || finalH !== cropH,
    wasClampedToOriginal: wasClamped,
  };
}

/**
 * Strips any extension and produces a clean filename with the selected output format's extension.
 */
export function stripFileExtension(filename: string): string {
  const trimmed = filename.trim();
  if (!trimmed) return "image";
  const lastDot = trimmed.lastIndexOf(".");
  return lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
}

export function buildEditedFilename(
  originalName: string,
  formatKey: EditorOutputFormatKey,
  customBaseName?: string
): string {
  const format = EDITOR_OUTPUT_FORMATS[formatKey];
  const rawBase =
    customBaseName && customBaseName.trim().length > 0
      ? stripFileExtension(customBaseName)
      : `${stripFileExtension(originalName)}-edited`;
  const safeBase = rawBase.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").trim() || "image";
  return `${safeBase}${format.extension}`;
}

export function sanitizeBackgroundColor(color: string): string {
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed) || /^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return trimmed;
  }
  return DEFAULT_JPG_BACKGROUND;
}

// ── Mobile-Safe Decoding & Canvas Encoding Pipeline ────────────────────────────

function readBlobBytes(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") {
    return blob.arrayBuffer();
  }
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
    reader.readAsArrayBuffer(blob);
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    if (typeof FileReader === "undefined") {
      reject(new Error("FILE_UNREADABLE"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string" && reader.result.startsWith("data:")) {
        resolve(reader.result);
      } else {
        reject(new Error("FILE_UNREADABLE"));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("FILE_UNREADABLE"));
    reader.readAsDataURL(blob);
  });
}

async function detectHeifFile(file: File): Promise<boolean> {
  try {
    const head = file.slice(0, 16);
    const buffer = await readBlobBytes(head);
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
      // Some mobile browsers reject img.decode() even after onload succeeded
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

  if (file.size > MAX_DATAURL_FALLBACK_BYTES) {
    throw new Error("IMAGE_DECODE_FAILED");
  }
  const dataUrl = await readBlobAsDataUrl(file);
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

function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * Draws a transformed + cropped region directly onto a single destination canvas without
 * allocating a full-resolution intermediate rotated canvas—critical for mobile RAM limits.
 */
function drawTransformedCroppedToCanvas(
  source: CanvasImageSource,
  format: EditorOutputFormatInfo,
  backgroundColor: string,
  origWidth: number,
  origHeight: number,
  transform: ImageTransform,
  cropPx: PixelCropRect,
  destWidth: number,
  destHeight: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = destWidth;
  canvas.height = destHeight;

  // Standard 2D context (avoids `{ alpha: false }` encoder bugs on certain mobile GPUs)
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    releaseCanvas(canvas);
    throw new Error("CANVAS_UNAVAILABLE");
  }

  try {
    if (format.supportsAlpha) {
      ctx.clearRect(0, 0, destWidth, destHeight);
    } else {
      ctx.fillStyle = sanitizeBackgroundColor(backgroundColor);
      ctx.fillRect(0, 0, destWidth, destHeight);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const isIdentityTransform =
      transform.rotation === 0 && !transform.flipH && !transform.flipV;

    if (isIdentityTransform) {
      const safeX = Math.max(0, Math.min(origWidth - 1, cropPx.x));
      const safeY = Math.max(0, Math.min(origHeight - 1, cropPx.y));
      const safeW = Math.max(1, Math.min(origWidth - safeX, cropPx.width));
      const safeH = Math.max(1, Math.min(origHeight - safeY, cropPx.height));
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
    } else {
      const { width: transW, height: transH } = getTransformedDimensions(
        origWidth,
        origHeight,
        transform.rotation
      );
      ctx.save();
      ctx.scale(destWidth / cropPx.width, destHeight / cropPx.height);
      ctx.translate(-cropPx.x, -cropPx.y);
      ctx.translate(transW / 2, transH / 2);
      ctx.scale(transform.flipH ? -1 : 1, transform.flipV ? -1 : 1);
      ctx.rotate((transform.rotation * Math.PI) / 180);
      ctx.drawImage(
        source,
        -origWidth / 2,
        -origHeight / 2,
        origWidth,
        origHeight
      );
      ctx.restore();
    }
  } catch (err) {
    releaseCanvas(canvas);
    throw err;
  }

  return canvas;
}

async function encodeCanvasToFormat(
  canvas: HTMLCanvasElement,
  format: EditorOutputFormatInfo,
  quality?: number
): Promise<Blob> {
  if (typeof canvas.toBlob === "function") {
    try {
      const blob = await new Promise<Blob | null>((resolve, reject) => {
        try {
          canvas.toBlob(
            (result) => resolve(result),
            format.mimeType,
            format.supportsQuality ? quality : undefined
          );
        } catch (err) {
          reject(err);
        }
      });
      if (blob && blob.size > 0) {
        if (
          format.key === "webp" &&
          blob.type &&
          blob.type !== "image/webp"
        ) {
          throw new Error("WEBP_UNSUPPORTED");
        }
        return blob;
      }
    } catch (err) {
      if (err instanceof Error && err.message === "WEBP_UNSUPPORTED") {
        throw err;
      }
      // Fall through to toDataURL fallback for mobile browsers / WebViews
    }
  }

  try {
    const dataUrl = canvas.toDataURL(
      format.mimeType,
      format.supportsQuality ? quality : undefined
    );
    if (
      format.key === "webp" &&
      dataUrl.startsWith("data:") &&
      !dataUrl.startsWith("data:image/webp")
    ) {
      throw new Error("WEBP_UNSUPPORTED");
    }
    const fallbackBlob = dataUrlToBlob(dataUrl, format.mimeType);
    if (fallbackBlob && fallbackBlob.size > 0) {
      return fallbackBlob;
    }
  } catch (err) {
    if (err instanceof Error && err.message === "WEBP_UNSUPPORTED") {
      throw err;
    }
  }

  throw new Error("ENCODE_FAILED");
}

async function renderAndEncodeWithFallback(
  source: CanvasImageSource,
  format: EditorOutputFormatInfo,
  backgroundColor: string,
  origWidth: number,
  origHeight: number,
  transform: ImageTransform,
  cropPx: PixelCropRect,
  requestedWidth: number,
  requestedHeight: number,
  quality?: number
): Promise<{
  canvas: HTMLCanvasElement;
  blob: Blob;
  width: number;
  height: number;
  downscaledForCanvasLimit: boolean;
}> {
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
      canvas = drawTransformedCroppedToCanvas(
        source,
        format,
        backgroundColor,
        origWidth,
        origHeight,
        transform,
        cropPx,
        candidate.width,
        candidate.height
      );
      const blob = await encodeCanvasToFormat(canvas, format, quality);
      return {
        canvas,
        blob,
        width: candidate.width,
        height: candidate.height,
        downscaledForCanvasLimit: candidate.downscaled,
      };
    } catch (err) {
      releaseCanvas(canvas);
      if (err instanceof Error && err.message === "WEBP_UNSUPPORTED") {
        throw err;
      }
      lastError = err;
    }
  }

  throw lastError;
}

async function binarySearchLossyQuality(
  canvas: HTMLCanvasElement,
  format: EditorOutputFormatInfo,
  maxQuality: number,
  targetBytes: number
): Promise<{ blob: Blob; quality: number; met: boolean }> {
  const minBlob = await encodeCanvasToFormat(canvas, format, MIN_AUTO_QUALITY);
  if (minBlob.size > targetBytes) {
    return { blob: minBlob, quality: MIN_AUTO_QUALITY, met: false };
  }

  let low = MIN_AUTO_QUALITY;
  let high = maxQuality;
  let bestBlob = minBlob;
  let bestQuality = MIN_AUTO_QUALITY;

  for (let step = 0; step < 7; step += 1) {
    const mid = (low + high) / 2;
    const candidate = await encodeCanvasToFormat(canvas, format, mid);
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

async function runProcessWithDecodedSource(
  file: File,
  decoded: DecodedSource,
  options: ProcessEditedImageOptions
): Promise<EditedImageResult> {
  const { width: origW, height: origH } = decoded;
  if (origW <= 0 || origH <= 0) {
    throw new Error("INVALID_IMAGE_DIMENSIONS");
  }

  const format = EDITOR_OUTPUT_FORMATS[options.format];
  const { width: transW, height: transH } = getTransformedDimensions(
    origW,
    origH,
    options.transform.rotation
  );
  const cropPx = cropRectToPixels(options.crop, transW, transH);
  const wasCropped =
    cropPx.x > 0 ||
    cropPx.y > 0 ||
    cropPx.width < transW ||
    cropPx.height < transH;

  const resizePlan = computeEditorResizePlan(
    cropPx.width,
    cropPx.height,
    options.resize
  );

  const startQuality = format.supportsQuality
    ? Math.min(
        MAX_EDITOR_QUALITY,
        Math.max(MIN_EDITOR_QUALITY, Math.round(options.quality))
      ) / 100
    : undefined;

  const targetKb =
    options.targetMaxKb && options.targetMaxKb >= MIN_TARGET_KB
      ? Math.round(options.targetMaxKb)
      : null;

  let requestedW = resizePlan.width;
  let requestedH = resizePlan.height;
  let autoDownscaledForTarget = false;

  // Cap huge initial working canvases when targetMaxKb is requested with no explicit dimensions
  if (targetKb !== null && options.resize.mode === "crop") {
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
    const initial = await renderAndEncodeWithFallback(
      decoded.source,
      format,
      options.backgroundColor,
      origW,
      origH,
      options.transform,
      cropPx,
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
        const search = await binarySearchLossyQuality(
          canvas,
          format,
          startQuality,
          targetBytes
        );
        blob = search.blob;
        appliedQuality = Math.round(search.quality * 100);
        targetMet = search.met;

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
          canvas = drawTransformedCroppedToCanvas(
            decoded.source,
            format,
            options.backgroundColor,
            origW,
            origH,
            options.transform,
            cropPx,
            finalWidth,
            finalHeight
          );

          const balanced = Math.min(startQuality, 0.78);
          const trial = await encodeCanvasToFormat(canvas, format, balanced);
          if (trial.size <= targetBytes) {
            blob = trial;
            appliedQuality = Math.round(balanced * 100);
            targetMet = true;
            break;
          }

          const stepSearch = await binarySearchLossyQuality(
            canvas,
            format,
            balanced,
            targetBytes
          );
          blob = stepSearch.blob;
          appliedQuality = Math.round(stepSearch.quality * 100);
          targetMet = stepSearch.met;
        }
      } else {
        // Lossless PNG: progressively scale down dimensions while preserving transparency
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
          canvas = drawTransformedCroppedToCanvas(
            decoded.source,
            format,
            options.backgroundColor,
            origW,
            origH,
            options.transform,
            cropPx,
            finalWidth,
            finalHeight
          );
          blob = await encodeCanvasToFormat(canvas, format);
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
      outputFilename: buildEditedFilename(
        file.name,
        format.key,
        options.customBaseName
      ),
      format,
      originalWidth: origW,
      originalHeight: origH,
      transformedWidth: transW,
      transformedHeight: transH,
      croppedWidth: cropPx.width,
      croppedHeight: cropPx.height,
      width: finalWidth,
      height: finalHeight,
      originalSize: file.size,
      newSize: blob.size,
      sizeDeltaPercent,
      isLarger: blob.size > file.size,
      wasCropped,
      wasResized: finalWidth !== cropPx.width || finalHeight !== cropPx.height,
      wasClampedToOriginal: resizePlan.wasClampedToOriginal,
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
 * Crops, transforms, resizes, and converts a JPG/JPEG, PNG, or WebP file completely
 * client-side with full mobile browser safeguards matching `/image-to-webp` & `/image-resizer`.
 */
export async function processEditedImage(
  file: File,
  options: ProcessEditedImageOptions
): Promise<EditedImageResult> {
  const sourceFormat = await detectSupportedImageFormatAsync(file);
  if (!sourceFormat) {
    if (await detectHeifFile(file)) {
      throw new Error("HEIC_UNSUPPORTED");
    }
    throw new Error("UNSUPPORTED_FORMAT");
  }

  let lastError: unknown = new Error("IMAGE_DECODE_FAILED");
  let sawUnreadableError = false;

  for (const strategy of DECODE_STRATEGIES) {
    let decoded: DecodedSource | null = null;
    try {
      decoded = await decodeWithStrategy(file, strategy);
      return await runProcessWithDecodedSource(file, decoded, options);
    } catch (err) {
      if (err instanceof Error && err.message === "WEBP_UNSUPPORTED") {
        throw err;
      }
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
