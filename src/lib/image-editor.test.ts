import { describe, expect, it } from "vitest";
import {
  applyCropDrag,
  buildEditedFilename,
  clampCropRect,
  computeEditorResizePlan,
  computeProportionalOutputDim,
  cropRectToPixels,
  detectSupportedImageFormat,
  detectSupportedImageFormatAsync,
  EDITOR_OUTPUT_FORMATS,
  EDITOR_PRESETS,
  fitMaxCropForAspect,
  FULL_CROP_RECT,
  getTransformedDimensions,
  isFullCropRect,
  normalizeAsciiDigits,
  parsePositiveDimension,
  parseScalePercent,
  parseTargetKbInput,
  pixelsToCropRect,
  resolveCropAspectRatio,
  rotateClockwise,
  rotateCounterClockwise,
  sanitizeBackgroundColor,
  stripFileExtension,
} from "./image-editor";

describe("format metadata & filenames (strictly JPG, PNG, WebP)", () => {
  it("exposes strictly WebP, JPG, and PNG output formats", () => {
    expect(Object.keys(EDITOR_OUTPUT_FORMATS).sort()).toEqual([
      "jpeg",
      "png",
      "webp",
    ]);
    expect(EDITOR_OUTPUT_FORMATS.webp).toMatchObject({
      mimeType: "image/webp",
      extension: ".webp",
      supportsQuality: true,
      supportsAlpha: true,
    });
    expect(EDITOR_OUTPUT_FORMATS.jpeg).toMatchObject({
      mimeType: "image/jpeg",
      extension: ".jpg",
      supportsQuality: true,
      supportsAlpha: false,
    });
    expect(EDITOR_OUTPUT_FORMATS.png).toMatchObject({
      mimeType: "image/png",
      extension: ".png",
      supportsQuality: false,
      supportsAlpha: true,
    });
  });

  it("rejects non-JPG/PNG/WebP formats on input detection", () => {
    expect(detectSupportedImageFormat({ name: "a.gif", type: "image/gif" })).toBeNull();
    expect(detectSupportedImageFormat({ name: "a.bmp", type: "image/bmp" })).toBeNull();
    expect(detectSupportedImageFormat({ name: "a.avif", type: "image/avif" })).toBeNull();
    expect(detectSupportedImageFormat({ name: "a.svg", type: "image/svg+xml" })).toBeNull();
  });

  it("detects extensionless Android files via magic bytes", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const file = new File([pngBytes], "10004521", { type: "" });
    const detected = await detectSupportedImageFormatAsync(file);
    expect(detected).toMatchObject({ key: "png", mimeType: "image/png" });
  });

  it("builds clean edited filenames and strips unsafe characters", () => {
    expect(stripFileExtension("portrait.png")).toBe("portrait");
    expect(buildEditedFilename("portrait.png", "webp")).toBe("portrait-edited.webp");
    expect(buildEditedFilename("photo.jpeg", "jpeg", "bcs-photo")).toBe("bcs-photo.jpg");
    expect(buildEditedFilename("banner.webp", "png", "hero:final*.jpg")).toBe(
      "hero-final-.png"
    );
  });

  it("sanitizes background hex colors safely", () => {
    expect(sanitizeBackgroundColor("#000000")).toBe("#000000");
    expect(sanitizeBackgroundColor("#fff")).toBe("#fff");
    expect(sanitizeBackgroundColor("not-a-color")).toBe("#ffffff");
  });
});

describe("transform & crop geometry", () => {
  it("swaps dimensions on 90° and 270° rotations", () => {
    expect(getTransformedDimensions(1600, 900, 0)).toEqual({ width: 1600, height: 900 });
    expect(getTransformedDimensions(1600, 900, 90)).toEqual({ width: 900, height: 1600 });
    expect(getTransformedDimensions(1600, 900, 180)).toEqual({ width: 1600, height: 900 });
    expect(getTransformedDimensions(1600, 900, 270)).toEqual({ width: 900, height: 1600 });
    expect(rotateClockwise(270)).toBe(0);
    expect(rotateCounterClockwise(0)).toBe(270);
  });

  it("clamps crop rectangles and converts accurately to/from pixels", () => {
    expect(isFullCropRect(FULL_CROP_RECT)).toBe(true);
    expect(
      isFullCropRect({ x: 0.1, y: 0, width: 0.9, height: 1 })
    ).toBe(false);

    const clamped = clampCropRect({ x: -0.2, y: 0.9, width: 0.5, height: 0.4 });
    expect(clamped.x).toBe(0);
    expect(clamped.y).toBeCloseTo(0.6, 5);
    expect(clamped.width).toBe(0.5);
    expect(clamped.height).toBe(0.4);

    const px = cropRectToPixels({ x: 0.25, y: 0.1, width: 0.5, height: 0.5 }, 2000, 1000);
    expect(px).toEqual({ x: 500, y: 100, width: 1000, height: 500 });

    const back = pixelsToCropRect(px, 2000, 1000);
    expect(back).toEqual({ x: 0.25, y: 0.1, width: 0.5, height: 0.5 });
  });

  it("fits maximum centered aspect-ratio crop inside landscape & portrait images", () => {
    // 1:1 inside 1600x800 landscape => 800x800 centered (x = 0.25, w = 0.5, y = 0, h = 1)
    const sq = fitMaxCropForAspect(1, 1600, 800);
    expect(sq.x).toBeCloseTo(0.25, 5);
    expect(sq.y).toBeCloseTo(0, 5);
    expect(sq.width).toBeCloseTo(0.5, 5);
    expect(sq.height).toBeCloseTo(1, 5);

    // 16:9 inside 1000x1000 square => 1000x562.5 centered
    const wide = fitMaxCropForAspect(16 / 9, 1000, 1000);
    expect(wide.width).toBeCloseTo(1, 5);
    expect(wide.height).toBeCloseTo(9 / 16, 5);
    expect(wide.y).toBeCloseTo((1 - 9 / 16) / 2, 5);

    expect(resolveCropAspectRatio("free", 1600, 900)).toBeNull();
    expect(resolveCropAspectRatio("original", 1600, 800)).toBe(2);
    expect(resolveCropAspectRatio("15:4", 1600, 800)).toBeCloseTo(3.75, 5);
  });

  it("moves and resizes crop box cleanly in freeform mode with boundary clamping", () => {
    const start = { x: 0.2, y: 0.2, width: 0.5, height: 0.5 };

    // Move past right & bottom edge clamps neatly
    const moved = applyCropDrag(start, "move", 0.6, 0.6, null, 1000, 1000);
    expect(moved.x).toBeCloseTo(0.5, 5);
    expect(moved.y).toBeCloseTo(0.5, 5);
    expect(moved.width).toBeCloseTo(0.5, 5);
    expect(moved.height).toBeCloseTo(0.5, 5);

    // Drag NW handle inward
    const nw = applyCropDrag(start, "nw", 0.1, 0.05, null, 1000, 1000);
    expect(nw.x).toBeCloseTo(0.3, 5);
    expect(nw.y).toBeCloseTo(0.25, 5);
    expect(nw.width).toBeCloseTo(0.4, 5);
    expect(nw.height).toBeCloseTo(0.45, 5);

    // Drag SE handle past bounds clamps to image edge
    const se = applyCropDrag(start, "se", 0.9, 0.9, null, 1000, 1000);
    expect(se.x).toBeCloseTo(0.2, 5);
    expect(se.y).toBeCloseTo(0.2, 5);
    expect(se.width).toBeCloseTo(0.8, 5);
    expect(se.height).toBeCloseTo(0.8, 5);
  });

  it("preserves exact pixel aspect ratio across corner and edge drags on non-square images", () => {
    // 1:1 square centered in a 2000x1000 landscape image
    const start = fitMaxCropForAspect(1, 2000, 1000); // x=0.25, y=0, w=0.5, h=1 (1000x1000 px)

    // Drag SE handle inward by -10% width (-200px) -> should become 800x800 px anchored at NW (500, 0)
    const se = applyCropDrag(start, "se", -0.1, -0.1, 1, 2000, 1000);
    const sePx = cropRectToPixels(se, 2000, 1000);
    expect(sePx.x).toBe(500);
    expect(sePx.y).toBe(0);
    expect(sePx.width).toBe(800);
    expect(sePx.height).toBe(800);

    // Drag E handle inward by -20% width (-400px) -> 600x600 px centered vertically
    const eEdge = applyCropDrag(start, "e", -0.2, 0, 1, 2000, 1000);
    const ePx = cropRectToPixels(eEdge, 2000, 1000);
    expect(ePx.width).toBe(600);
    expect(ePx.height).toBe(600);
    expect(ePx.x).toBe(500);
    expect(ePx.y).toBe(200);
  });
});

describe("post-crop resize plans & mobile numeric parsing", () => {
  it("keeps cropped dimensions in crop mode", () => {
    const plan = computeEditorResizePlan(800, 600, {
      mode: "crop",
      width: 300,
      height: 300,
      percentage: 50,
      keepAspectRatio: true,
      allowEnlarging: false,
    });
    expect(plan).toEqual({
      width: 800,
      height: 600,
      wasResized: false,
      wasClampedToOriginal: false,
    });
  });

  it("scales proportionally in dimensions mode and prevents upscaling by default", () => {
    const down = computeEditorResizePlan(1600, 900, {
      mode: "dimensions",
      width: 800,
      height: null,
      percentage: 100,
      keepAspectRatio: true,
      allowEnlarging: false,
    });
    expect(down).toEqual({
      width: 800,
      height: 450,
      wasResized: true,
      wasClampedToOriginal: false,
    });

    const clamped = computeEditorResizePlan(400, 400, {
      mode: "dimensions",
      width: 1080,
      height: 1080,
      percentage: 100,
      keepAspectRatio: true,
      allowEnlarging: false,
    });
    expect(clamped).toEqual({
      width: 400,
      height: 400,
      wasResized: false,
      wasClampedToOriginal: true,
    });

    const upscaled = computeEditorResizePlan(400, 400, {
      mode: "dimensions",
      width: 1080,
      height: 1080,
      percentage: 100,
      keepAspectRatio: true,
      allowEnlarging: true,
    });
    expect(upscaled).toEqual({
      width: 1080,
      height: 1080,
      wasResized: true,
      wasClampedToOriginal: false,
    });
  });

  it("supports percentage scaling, unlocked stretch, and Bengali digits", () => {
    const pct = computeEditorResizePlan(1200, 800, {
      mode: "percentage",
      width: null,
      height: null,
      percentage: 50,
      keepAspectRatio: true,
      allowEnlarging: false,
    });
    expect(pct).toEqual({
      width: 600,
      height: 400,
      wasResized: true,
      wasClampedToOriginal: false,
    });

    const stretched = computeEditorResizePlan(1000, 1000, {
      mode: "dimensions",
      width: 300,
      height: 80,
      percentage: 100,
      keepAspectRatio: false,
      allowEnlarging: false,
    });
    expect(stretched.width).toBe(300);
    expect(stretched.height).toBe(80);

    expect(computeProportionalOutputDim("width", 640, 1280, 720)).toBe(360);
    expect(normalizeAsciiDigits("৩০০")).toBe("300");
    expect(parsePositiveDimension("৩০০")).toEqual({ value: 300, error: null });
    expect(parseScalePercent("৭৫", false)).toEqual({ value: 75, error: null });
    expect(parseTargetKbInput("১০০")).toEqual({ value: 100, error: null });
    expect(EDITOR_PRESETS.some((p) => p.id === "bd-job-photo" && p.width === 300)).toBe(
      true
    );
  });
});
