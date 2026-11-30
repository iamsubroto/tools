import {
  dataUrlToBlob,
  detectFormatFromHeaderBytes,
  fitDimensionsWithinCanvasLimits,
  isHeifHeader,
  normalizeAsciiDigits,
  snapshotImageFile,
} from "./image-resize";

export { snapshotImageFile };

export const MAX_IMAGE_DIMENSION = 10000;
export const MIN_IMAGE_DIMENSION = 1;
export const MIN_WEBP_QUALITY = 10;
export const MAX_WEBP_QUALITY = 100;
export const DEFAULT_WEBP_QUALITY = 80;
export const MIN_SCALE_PERCENT = 1;
export const MAX_SCALE_PERCENT = 400;
const MAX_DATAURL_FALLBACK_BYTES = 25 * 1024 * 1024;

const CANVAS_FALLBACK_LIMITS: ReadonlyArray<{ maxPixels: number; maxDim: number }> = [
  { maxPixels: 4096 * 4096, maxDim: 4096 },
  { maxPixels: 3072 * 3072, maxDim: 3072 },
  { maxPixels: 2560 * 2560, maxDim: 2560 },
  { maxPixels: 2048 * 2048, maxDim: 2048 },
  { maxPixels: 1600 * 1600, maxDim: 1600 },
];

export type ResizeMode = "original" | "dimensions" | "percentage";

export interface ResizeOptions {
  mode: ResizeMode;
  width: number | null;
  height: number | null;
  percentage: number;
  keepAspectRatio: boolean;
  allowEnlarging: boolean;
}

export interface ConvertOptions {
  quality: number;
  resize: ResizeOptions;
}

export interface ComputedDimensions {
  width: number;
  height: number;
  wasResized: boolean;
  wasClampedToOriginal: boolean;
}

export interface ConversionResult {
  blob: Blob;
  outputFilename: string;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  originalSize: number;
  newSize: number;
  savedPercent: number;
  isLarger: boolean;
}

const ACCEPTED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
]);
const ACCEPTED_EXTENSION_REGEX = /\.(jpe?g|png)$/i;

/**
 * Validates whether a file is an accepted JPG/JPEG or PNG image.
 */
export function isAcceptedSourceImage(file: Pick<File, "name" | "type">): boolean {
  const mime = file.type.trim().toLowerCase();
  const isGenericMime =
    !mime || mime === "application/octet-stream" || mime === "image/*";
  if (!isGenericMime) {
    return ACCEPTED_MIME_TYPES.has(mime);
  }
  return ACCEPTED_EXTENSION_REGEX.test(file.name.trim());
}

/**
 * Validates JPG/JPEG or PNG by MIME/extension first, falling back to sniffing header bytes
 * when Android file pickers omit both MIME type and filename extension.
 */
export async function isAcceptedSourceImageAsync(file: File): Promise<boolean> {
  if (isAcceptedSourceImage(file)) return true;
  const mime = file.type.trim().toLowerCase();
  if (mime && mime !== "application/octet-stream" && mime !== "image/*") {
    return false;
  }
  try {
    const head = file.slice(0, 16);
    const buf = await readBlobBytes(head);
    const detected = detectFormatFromHeaderBytes(new Uint8Array(buf));
    return detected?.key === "jpeg" || detected?.key === "png";
  } catch {
    return false;
  }
}

/**
 * Replaces a filename's extension with `.webp`.
 */
export function toWebpFilename(originalName: string): string {
  const trimmed = originalName.trim();
  if (!trimmed) return "image.webp";
  const lastDot = trimmed.lastIndexOf(".");
  const base = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  return `${base}.webp`;
}

/**
 * Ensures unique filenames when bundling multiple converted images into a ZIP archive.
 */
export function deduplicateFilename(
  desiredName: string,
  usedNames: Set<string>
): string {
  const normalized = desiredName.toLowerCase();
  if (!usedNames.has(normalized)) {
    usedNames.add(normalized);
    return desiredName;
  }

  const lastDot = desiredName.lastIndexOf(".");
  const base = lastDot > 0 ? desiredName.slice(0, lastDot) : desiredName;
  const ext = lastDot > 0 ? desiredName.slice(lastDot) : "";

  let counter = 2;
  while (counter < 10000) {
    const candidate = `${base} (${counter})${ext}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
    counter += 1;
  }
  return `${base}-${Date.now()}${ext}`;
}

/**
 * Validates a positive integer pixel dimension string (empty string allowed as unset).
 */
export function parseDimensionInput(raw: string): {
  value: number | null;
  error: string | null;
} {
  const trimmed = normalizeAsciiDigits(raw).trim();
  if (!trimmed) {
    return { value: null, error: null };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      value: null,
      error: "Enter a whole positive number.",
    };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < MIN_IMAGE_DIMENSION) {
    return {
      value: null,
      error: `Minimum value is ${MIN_IMAGE_DIMENSION}px.`,
    };
  }
  if (parsed > MAX_IMAGE_DIMENSION) {
    return {
      value: null,
      error: `Maximum supported dimension is ${MAX_IMAGE_DIMENSION.toLocaleString("en-US")}px.`,
    };
  }
  return { value: parsed, error: null };
}

/**
 * Validates a positive integer percentage string.
 */
export function parsePercentageInput(
  raw: string,
  allowEnlarging: boolean
): {
  value: number | null;
  error: string | null;
} {
  const trimmed = normalizeAsciiDigits(raw).trim();
  if (!trimmed) {
    return { value: null, error: "Enter a scale percentage." };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: "Enter a whole positive percentage." };
  }
  const parsed = Number.parseInt(trimmed, 10);
  const maxAllowed = allowEnlarging ? MAX_SCALE_PERCENT : 100;
  if (parsed < MIN_SCALE_PERCENT) {
    return { value: null, error: `Minimum scale is ${MIN_SCALE_PERCENT}%.` };
  }
  if (parsed > maxAllowed) {
    return {
      value: null,
      error: allowEnlarging
        ? `Maximum scale is ${MAX_SCALE_PERCENT}%.`
        : "Enable 'Allow enlarging' to scale above 100%.",
    };
  }
  return { value: parsed, error: null };
}

/**
 * Computes paired dimension preserving aspect ratio when the user edits width or height.
 */
export function computeProportionalDimension(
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
  return Math.max(MIN_IMAGE_DIMENSION, Math.min(MAX_IMAGE_DIMENSION, computed));
}

function clampDim(val: number): number {
  return Math.max(
    MIN_IMAGE_DIMENSION,
    Math.min(MAX_IMAGE_DIMENSION, Math.round(val))
  );
}

/**
 * Pure resize dimension calculation applying original/dimensions/percentage modes,
 * aspect ratio lock, anti-upscale clamping, and 1..10000px bounds.
 */
export function computeTargetDimensions(
  originalWidth: number,
  originalHeight: number,
  options: ResizeOptions
): ComputedDimensions {
  const origW = Math.max(1, Math.round(originalWidth));
  const origH = Math.max(1, Math.round(originalHeight));

  if (options.mode === "original") {
    return {
      width: origW,
      height: origH,
      wasResized: false,
      wasClampedToOriginal: false,
    };
  }

  let targetW = origW;
  let targetH = origH;
  let wasClampedToOriginal = false;

  if (options.mode === "percentage") {
    const rawPct = Number.isFinite(options.percentage) ? options.percentage : 100;
    const effectivePct = options.allowEnlarging
      ? Math.min(MAX_SCALE_PERCENT, Math.max(MIN_SCALE_PERCENT, rawPct))
      : Math.min(100, Math.max(MIN_SCALE_PERCENT, rawPct));
    if (!options.allowEnlarging && rawPct > 100) {
      wasClampedToOriginal = true;
    }
    const scale = effectivePct / 100;
    targetW = clampDim(origW * scale);
    targetH = clampDim(origH * scale);
  } else {
    // mode === "dimensions"
    const reqW =
      options.width && options.width > 0
        ? clampDim(options.width)
        : null;
    const reqH =
      options.height && options.height > 0
        ? clampDim(options.height)
        : null;

    if (reqW === null && reqH === null) {
      targetW = origW;
      targetH = origH;
    } else if (options.keepAspectRatio) {
      let scale: number;
      if (reqW !== null && reqH !== null) {
        scale = Math.min(reqW / origW, reqH / origH);
      } else if (reqW !== null) {
        scale = reqW / origW;
      } else {
        scale = (reqH as number) / origH;
      }

      if (!options.allowEnlarging && scale > 1) {
        scale = 1;
        wasClampedToOriginal = true;
      }

      // Guard against exceeding MAX_IMAGE_DIMENSION on either axis
      const maxScale = Math.min(
        MAX_IMAGE_DIMENSION / origW,
        MAX_IMAGE_DIMENSION / origH
      );
      scale = Math.min(scale, maxScale);

      targetW = clampDim(origW * scale);
      targetH = clampDim(origH * scale);
    } else {
      const rawW = reqW ?? origW;
      const rawH = reqH ?? origH;
      if (!options.allowEnlarging) {
        if (rawW > origW || rawH > origH) {
          wasClampedToOriginal = true;
        }
        targetW = clampDim(Math.min(rawW, origW));
        targetH = clampDim(Math.min(rawH, origH));
      } else {
        targetW = clampDim(rawW);
        targetH = clampDim(rawH);
      }
    }
  }

  return {
    width: targetW,
    height: targetH,
    wasResized: targetW !== origW || targetH !== origH,
    wasClampedToOriginal,
  };
}

/**
 * Computes percentage saved (positive means smaller WebP, negative means larger).
 */
export function computeSavingsPercent(
  originalSize: number,
  newSize: number
): number {
  if (originalSize <= 0) return 0;
  return ((originalSize - newSize) / originalSize) * 100;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Checks whether the current browser can encode `image/webp` via HTML5 Canvas.
 */
export function checkWebpEncodingSupport(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const dataUrl = canvas.toDataURL("image/webp");
    return dataUrl.startsWith("data:image/webp");
  } catch {
    return false;
  }
}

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

interface DecodedImage {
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
      // Some mobile browsers reject img.decode() even after onload already succeeded
    }
  }

  return img;
}

async function decodeImageWithStrategy(
  file: File,
  strategy: DecodeStrategy
): Promise<DecodedImage> {
  if (strategy === "html-image-blob") {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadHtmlImage(objectUrl);
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        throw new Error("INVALID_IMAGE_DIMENSIONS");
      }
      return {
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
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

/**
 * Reads only the natural dimensions of an image file.
 */
export async function readImageDimensions(
  file: File
): Promise<{ width: number; height: number }> {
  let lastError: unknown = new Error("IMAGE_DECODE_FAILED");
  for (const strategy of DECODE_STRATEGIES) {
    try {
      const decoded = await decodeImageWithStrategy(file, strategy);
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

async function encodeCanvasAsWebp(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  if (typeof canvas.toBlob === "function") {
    try {
      const blob = await new Promise<Blob | null>((resolve, reject) => {
        try {
          canvas.toBlob((result) => resolve(result), "image/webp", quality);
        } catch (err) {
          reject(err);
        }
      });
      if (blob && blob.size > 0) {
        if (blob.type && blob.type !== "image/webp") {
          throw new Error("WEBP_UNSUPPORTED");
        }
        return blob;
      }
    } catch (err) {
      if (err instanceof Error && err.message === "WEBP_UNSUPPORTED") {
        throw err;
      }
      // Fall through to toDataURL fallback
    }
  }

  try {
    const dataUrl = canvas.toDataURL("image/webp", quality);
    if (dataUrl.startsWith("data:") && !dataUrl.startsWith("data:image/webp")) {
      throw new Error("WEBP_UNSUPPORTED");
    }
    const fallbackBlob = dataUrlToBlob(dataUrl, "image/webp");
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

async function renderAndEncodeWebpWithFallback(
  source: CanvasImageSource,
  requestedWidth: number,
  requestedHeight: number,
  quality: number
): Promise<{ blob: Blob; width: number; height: number }> {
  const candidates: Array<{ width: number; height: number }> = [
    { width: requestedWidth, height: requestedHeight },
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
      candidates.push({ width: fitted.width, height: fitted.height });
    }
  }

  let lastError: unknown = new Error("ENCODE_FAILED");
  for (const candidate of candidates) {
    let canvas: HTMLCanvasElement | null = null;
    try {
      canvas = document.createElement("canvas");
      canvas.width = candidate.width;
      canvas.height = candidate.height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("CANVAS_UNAVAILABLE");
      }

      // Ensure transparent canvas so PNG alpha channels are preserved cleanly
      ctx.clearRect(0, 0, candidate.width, candidate.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, candidate.width, candidate.height);

      const blob = await encodeCanvasAsWebp(canvas, quality);
      return { blob, width: candidate.width, height: candidate.height };
    } catch (err) {
      if (err instanceof Error && err.message === "WEBP_UNSUPPORTED") {
        throw err;
      }
      lastError = err;
    } finally {
      releaseCanvas(canvas);
    }
  }

  throw lastError;
}

/**
 * Converts a JPG/JPEG or PNG File into a WebP Blob entirely in the browser using Canvas,
 * preserving PNG transparency, using multi-strategy mobile-safe decoding and hardware
 * canvas-limit recovery for high-megapixel phone photos.
 */
export async function convertImageToWebp(
  file: File,
  options: ConvertOptions
): Promise<ConversionResult> {
  const clampedQuality = Math.min(
    MAX_WEBP_QUALITY,
    Math.max(MIN_WEBP_QUALITY, Math.round(options.quality))
  );

  let lastError: unknown = new Error("IMAGE_DECODE_FAILED");
  let sawUnreadableError = false;

  for (const strategy of DECODE_STRATEGIES) {
    let decoded: DecodedImage | null = null;
    try {
      decoded = await decodeImageWithStrategy(file, strategy);
      const { width: origW, height: origH } = decoded;
      if (origW <= 0 || origH <= 0) {
        throw new Error("INVALID_IMAGE_DIMENSIONS");
      }

      const target = computeTargetDimensions(origW, origH, options.resize);
      const rendered = await renderAndEncodeWebpWithFallback(
        decoded.source,
        target.width,
        target.height,
        clampedQuality / 100
      );

      const savedPercent = computeSavingsPercent(file.size, rendered.blob.size);

      return {
        blob: rendered.blob,
        outputFilename: toWebpFilename(file.name),
        originalWidth: origW,
        originalHeight: origH,
        width: rendered.width,
        height: rendered.height,
        originalSize: file.size,
        newSize: rendered.blob.size,
        savedPercent,
        isLarger: rendered.blob.size > file.size,
      };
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
