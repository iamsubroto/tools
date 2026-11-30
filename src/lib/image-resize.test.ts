import { describe, expect, it } from "vitest";
import {
  buildResizedFilename,
  computeLinkedDimension,
  computeNextDownscaleFactor,
  computeResizePlan,
  dataUrlToBlob,
  deduplicateResizedName,
  detectFormatFromHeaderBytes,
  detectSupportedImageFormat,
  detectSupportedImageFormatAsync,
  fitDimensionsWithinCanvasLimits,
  isHeifHeader,
  normalizeAsciiDigits,
  parsePositiveDimension,
  parseScalePercent,
  parseTargetKbInput,
  RESIZE_PRESETS,
  snapshotImageFile,
} from "./image-resize";

describe("detectSupportedImageFormat & filenames", () => {
  it("preserves exact format metadata for JPG, JPEG, PNG, and WebP", () => {
    expect(detectSupportedImageFormat({ name: "a.jpg", type: "image/jpeg" })).toMatchObject({
      key: "jpeg",
      mimeType: "image/jpeg",
      extension: ".jpg",
      supportsAlpha: false,
      supportsQuality: true,
    });
    expect(detectSupportedImageFormat({ name: "a.JPEG", type: "image/jpeg" })?.extension).toBe(
      ".jpeg"
    );
    expect(detectSupportedImageFormat({ name: "logo.png", type: "image/png" })).toMatchObject({
      key: "png",
      mimeType: "image/png",
      extension: ".png",
      supportsAlpha: true,
      supportsQuality: false,
    });
    expect(detectSupportedImageFormat({ name: "hero.webp", type: "image/webp" })).toMatchObject({
      key: "webp",
      mimeType: "image/webp",
      extension: ".webp",
      supportsAlpha: true,
      supportsQuality: true,
    });
  });

  it("rejects unsupported file formats", () => {
    expect(detectSupportedImageFormat({ name: "anim.gif", type: "image/gif" })).toBeNull();
    expect(detectSupportedImageFormat({ name: "icon.svg", type: "image/svg+xml" })).toBeNull();
    expect(detectSupportedImageFormat({ name: "file.pdf", type: "application/pdf" })).toBeNull();
  });

  it("keeps the original filename & extension and deduplicates for ZIP", () => {
    const jpg = detectSupportedImageFormat({ name: "holiday.jpg", type: "image/jpeg" })!;
    expect(buildResizedFilename("holiday.jpg", jpg)).toBe("holiday.jpg");

    const used = new Set<string>();
    expect(deduplicateResizedName("holiday.jpg", used)).toBe("holiday.jpg");
    expect(deduplicateResizedName("holiday.jpg", used)).toBe("holiday (2).jpg");
  });
});

describe("input validators", () => {
  it("validates dimensions, scale percentage, and target KB cap", () => {
    expect(parsePositiveDimension("1080")).toEqual({ value: 1080, error: null });
    expect(parsePositiveDimension("0").error).toBeTruthy();
    expect(parsePositiveDimension("10001").error).toBeTruthy();
    expect(parseScalePercent("50", false)).toEqual({ value: 50, error: null });
    expect(parseScalePercent("150", false).error).toBeTruthy();
    expect(parseScalePercent("150", true)).toEqual({ value: 150, error: null });
    expect(parseTargetKbInput("")).toEqual({ value: null, error: null });
    expect(parseTargetKbInput("200")).toEqual({ value: 200, error: null });
    expect(parseTargetKbInput("3").error).toBeTruthy();
    expect(parseTargetKbInput("25000").error).toBeTruthy();
    expect(parseTargetKbInput("abc").error).toBeTruthy();
    expect(computeLinkedDimension("width", 960, 1920, 1080)).toBe(540);
    expect(computeNextDownscaleFactor(400_000, 200_000)).toBeGreaterThan(0.5);
    expect(computeNextDownscaleFactor(400_000, 200_000)).toBeLessThan(0.88);
    expect(computeNextDownscaleFactor(100_000, 200_000)).toBe(1);
  });
});

describe("computeResizePlan", () => {
  it("fits proportionally without distortion in fit mode", () => {
    const plan = computeResizePlan(1920, 1080, {
      mode: "dimensions",
      fitMode: "fit",
      width: 1000,
      height: 1000,
      percentage: 100,
      allowEnlarging: false,
      quality: 92,
      targetMaxKb: null,
    });
    expect(plan).toEqual({
      destWidth: 1000,
      destHeight: 563,
      srcX: 0,
      srcY: 0,
      srcWidth: 1920,
      srcHeight: 1080,
      wasResized: true,
      wasCropped: false,
      wasClampedToOriginal: false,
    });
  });

  it("smart center-crops a 16:9 image to an exact 300x300 square in cover mode", () => {
    const plan = computeResizePlan(1920, 1080, {
      mode: "dimensions",
      fitMode: "cover",
      width: 300,
      height: 300,
      percentage: 100,
      allowEnlarging: false,
      quality: 92,
      targetMaxKb: null,
    });
    expect(plan).toEqual({
      destWidth: 300,
      destHeight: 300,
      srcX: 420,
      srcY: 0,
      srcWidth: 1080,
      srcHeight: 1080,
      wasResized: true,
      wasCropped: true,
      wasClampedToOriginal: false,
    });
  });

  it("prevents upscaling in cover mode when allowEnlarging is false", () => {
    const plan = computeResizePlan(400, 300, {
      mode: "dimensions",
      fitMode: "cover",
      width: 1080,
      height: 1080,
      percentage: 100,
      allowEnlarging: false,
      quality: 92,
      targetMaxKb: null,
    });
    expect(plan.destWidth).toBe(300);
    expect(plan.destHeight).toBe(300);
    expect(plan.wasCropped).toBe(true);
    expect(plan.wasClampedToOriginal).toBe(true);
  });

  it("allows upscaling in cover & stretch modes when allowEnlarging is true", () => {
    const cover = computeResizePlan(400, 300, {
      mode: "dimensions",
      fitMode: "cover",
      width: 1080,
      height: 1080,
      percentage: 100,
      allowEnlarging: true,
      quality: 92,
      targetMaxKb: null,
    });
    expect(cover.destWidth).toBe(1080);
    expect(cover.destHeight).toBe(1080);
    expect(cover.wasClampedToOriginal).toBe(false);

    const stretch = computeResizePlan(800, 600, {
      mode: "dimensions",
      fitMode: "stretch",
      width: 500,
      height: 500,
      percentage: 100,
      allowEnlarging: false,
      quality: 92,
      targetMaxKb: null,
    });
    expect(stretch.destWidth).toBe(500);
    expect(stretch.destHeight).toBe(500);
    expect(stretch.wasCropped).toBe(false);
  });

  it("scales cleanly by percentage and includes standard presets", () => {
    const plan = computeResizePlan(2000, 1000, {
      mode: "percentage",
      fitMode: "fit",
      width: null,
      height: null,
      percentage: 25,
      allowEnlarging: false,
      quality: 92,
      targetMaxKb: null,
    });
    expect(plan.destWidth).toBe(500);
    expect(plan.destHeight).toBe(250);
    expect(RESIZE_PRESETS.some((p) => p.width === 300 && p.height === 300)).toBe(true);
    expect(RESIZE_PRESETS.some((p) => p.width === 1280 && p.height === 720)).toBe(true);
  });
});

describe("mobile browser safeguards & fallbacks", () => {
  it("handles generic Android MIME types and image/pjpeg by extension", () => {
    expect(
      detectSupportedImageFormat({ name: "IMG_2026.jpg", type: "application/octet-stream" })
    ).toMatchObject({ key: "jpeg", mimeType: "image/jpeg", extension: ".jpg" });
    expect(
      detectSupportedImageFormat({ name: "photo.jpg", type: "image/pjpeg" })
    ).toMatchObject({ key: "jpeg", mimeType: "image/jpeg" });
    expect(
      detectSupportedImageFormat({ name: "shot.png", type: "image/*" })
    ).toMatchObject({ key: "png", mimeType: "image/png" });
    expect(
      detectSupportedImageFormat({ name: "pic.webp", type: "" })
    ).toMatchObject({ key: "webp", mimeType: "image/webp" });
  });

  it("normalizes Bengali digits in mobile numeric inputs", () => {
    expect(normalizeAsciiDigits("১২৮০")).toBe("1280");
    expect(parsePositiveDimension("৬০০")).toEqual({ value: 600, error: null });
    expect(parseScalePercent("৫০", false)).toEqual({ value: 50, error: null });
    expect(parseTargetKbInput("১০০")).toEqual({ value: 100, error: null });
  });

  it("detects HEIC/HEIF headers while ignoring standard JPEG headers", () => {
    const heic = new Uint8Array([
      0x00, 0x00, 0x00, 0x18,
      0x66, 0x74, 0x79, 0x70, // "ftyp"
      0x68, 0x65, 0x69, 0x63, // "heic"
    ]);
    const mif1 = new Uint8Array([
      0x00, 0x00, 0x00, 0x18,
      0x66, 0x74, 0x79, 0x70, // "ftyp"
      0x6d, 0x69, 0x66, 0x31, // "mif1"
    ]);
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    expect(isHeifHeader(heic)).toBe(true);
    expect(isHeifHeader(mif1)).toBe(true);
    expect(isHeifHeader(jpeg)).toBe(false);
  });

  it("scales 64MP mobile photos proportionally within safe canvas limits", () => {
    // Samsung A52 64MP photo (9248 x 6936, 4:3)
    const fitted = fitDimensionsWithinCanvasLimits(9248, 6936, 4096 * 4096, 4096);
    expect(fitted.scaled).toBe(true);
    expect(fitted.width).toBe(4096);
    expect(fitted.height).toBe(3072);
    expect(fitted.width * fitted.height).toBeLessThanOrEqual(4096 * 4096);

    // Already within safe limits
    const unchanged = fitDimensionsWithinCanvasLimits(1280, 720, 4096 * 4096, 4096);
    expect(unchanged).toEqual({ width: 1280, height: 720, scaled: false });
  });

  it("converts valid base64 data URLs to Blobs and rejects invalid canvas data URLs", () => {
    const blob = dataUrlToBlob("data:image/jpeg;base64,/9j/2w==", "image/jpeg");
    expect(blob).not.toBeNull();
    expect(blob?.type).toBe("image/jpeg");
    expect(blob?.size).toBe(4);

    expect(dataUrlToBlob("data:,", "image/jpeg")).toBeNull();
    expect(dataUrlToBlob("", "image/jpeg")).toBeNull();
  });

  it("snapshots a File into an independent in-memory File copy", async () => {
    const source = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], "cam.jpg", {
      type: "image/jpeg",
    });
    const copy = await snapshotImageFile(source);
    expect(copy).not.toBe(source);
    expect(copy.name).toBe("cam.jpg");
    expect(copy.type).toBe("image/jpeg");
    expect(copy.size).toBe(4);
  });

  it("detects JPEG, PNG, and WebP from raw magic bytes for extensionless Android files", async () => {
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webpBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    expect(detectFormatFromHeaderBytes(jpgBytes)?.key).toBe("jpeg");
    expect(detectFormatFromHeaderBytes(pngBytes)?.key).toBe("png");
    expect(detectFormatFromHeaderBytes(webpBytes)?.key).toBe("webp");
    expect(detectFormatFromHeaderBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBeNull();

    const extensionless = new File([jpgBytes], "1000147760", { type: "" });
    const detected = await detectSupportedImageFormatAsync(extensionless);
    expect(detected).toMatchObject({ key: "jpeg", mimeType: "image/jpeg", extension: ".jpg" });
  });
});
