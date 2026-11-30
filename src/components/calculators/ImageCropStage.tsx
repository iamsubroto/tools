"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Move } from "lucide-react";
import {
  applyCropDrag,
  cropRectToPixels,
  getTransformedDimensions,
  type CropHandle,
  type ImageTransform,
  type NormalizedCropRect,
} from "@/lib/image-editor";

interface ImageCropStageProps {
  imageUrl: string;
  alt: string;
  originalWidth: number;
  originalHeight: number;
  transform: ImageTransform;
  crop: NormalizedCropRect;
  aspectRatio: number | null;
  outputWidth: number;
  outputHeight: number;
  isBn: boolean;
  onChange: (next: NormalizedCropRect) => void;
  onCommit: (next: NormalizedCropRect) => void;
}

interface DragSession {
  pointerId: number;
  handle: CropHandle;
  startClientX: number;
  startClientY: number;
  startRect: NormalizedCropRect;
  latestRect: NormalizedCropRect;
  stageW: number;
  stageH: number;
}

const CHECKER_STYLE = {
  backgroundImage:
    "linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
} as const;

const HANDLE_SPECS: ReadonlyArray<{
  handle: Exclude<CropHandle, "move">;
  posClass: string;
  cursorClass: string;
  markerClass: string;
  ariaLabelEn: string;
  ariaLabelBn: string;
}> = [
  {
    handle: "nw",
    posClass: "left-0 top-0",
    cursorClass: "cursor-nwse-resize",
    markerClass: "h-4 w-4 rounded-sm border-l-[3px] border-t-[3px] border-white bg-emerald-600/90 shadow-sm",
    ariaLabelEn: "Resize top-left corner",
    ariaLabelBn: "উপর-বাম কোণা রিসাইজ করুন",
  },
  {
    handle: "n",
    posClass: "left-1/2 top-0",
    cursorClass: "cursor-ns-resize",
    markerClass: "h-2 w-7 rounded-full border border-slate-900/40 bg-white shadow-sm",
    ariaLabelEn: "Resize top edge",
    ariaLabelBn: "উপরের প্রান্ত রিসাইজ করুন",
  },
  {
    handle: "ne",
    posClass: "left-full top-0",
    cursorClass: "cursor-nesw-resize",
    markerClass: "h-4 w-4 rounded-sm border-r-[3px] border-t-[3px] border-white bg-emerald-600/90 shadow-sm",
    ariaLabelEn: "Resize top-right corner",
    ariaLabelBn: "উপর-ডান কোণা রিসাইজ করুন",
  },
  {
    handle: "e",
    posClass: "left-full top-1/2",
    cursorClass: "cursor-ew-resize",
    markerClass: "h-7 w-2 rounded-full border border-slate-900/40 bg-white shadow-sm",
    ariaLabelEn: "Resize right edge",
    ariaLabelBn: "ডান প্রান্ত রিসাইজ করুন",
  },
  {
    handle: "se",
    posClass: "left-full top-full",
    cursorClass: "cursor-nwse-resize",
    markerClass: "h-4 w-4 rounded-sm border-r-[3px] border-b-[3px] border-white bg-emerald-600/90 shadow-sm",
    ariaLabelEn: "Resize bottom-right corner",
    ariaLabelBn: "নিচ-ডান কোণা রিসাইজ করুন",
  },
  {
    handle: "s",
    posClass: "left-1/2 top-full",
    cursorClass: "cursor-ns-resize",
    markerClass: "h-2 w-7 rounded-full border border-slate-900/40 bg-white shadow-sm",
    ariaLabelEn: "Resize bottom edge",
    ariaLabelBn: "নিচের প্রান্ত রিসাইজ করুন",
  },
  {
    handle: "sw",
    posClass: "left-0 top-full",
    cursorClass: "cursor-nesw-resize",
    markerClass: "h-4 w-4 rounded-sm border-l-[3px] border-b-[3px] border-white bg-emerald-600/90 shadow-sm",
    ariaLabelEn: "Resize bottom-left corner",
    ariaLabelBn: "নিচ-বাম কোণা রিসাইজ করুন",
  },
  {
    handle: "w",
    posClass: "left-0 top-1/2",
    cursorClass: "cursor-ew-resize",
    markerClass: "h-7 w-2 rounded-full border border-slate-900/40 bg-white shadow-sm",
    ariaLabelEn: "Resize left edge",
    ariaLabelBn: "বাম প্রান্ত রিসাইজ করুন",
  },
];

export function ImageCropStage({
  imageUrl,
  alt,
  originalWidth,
  originalHeight,
  transform,
  crop,
  aspectRatio,
  outputWidth,
  outputHeight,
  isBn,
  onChange,
  onCommit,
}: ImageCropStageProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 640,
    height: 400,
  });
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);

  // Measure the available studio area responsively
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      // Keep generous breathing room (28px each side) so corner touch handles remain easy to grab
      const pad = 44;
      const w = Math.max(180, Math.floor(rect.width - pad));
      const h = Math.max(180, Math.floor(rect.height - pad));
      setViewportSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    };

    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const transformedDims = useMemo(
    () => getTransformedDimensions(originalWidth, originalHeight, transform.rotation),
    [originalWidth, originalHeight, transform.rotation]
  );

  const stageDims = useMemo(() => {
    const scale = Math.min(
      viewportSize.width / transformedDims.width,
      viewportSize.height / transformedDims.height
    );
    const stageW = Math.max(60, Math.round(transformedDims.width * scale));
    const stageH = Math.max(60, Math.round(transformedDims.height * scale));
    return { stageW, stageH };
  }, [viewportSize.width, viewportSize.height, transformedDims.width, transformedDims.height]);

  const cropPx = useMemo(
    () => cropRectToPixels(crop, transformedDims.width, transformedDims.height),
    [crop, transformedDims.width, transformedDims.height]
  );

  const isSwapped = transform.rotation === 90 || transform.rotation === 270;
  const imgBoxW = isSwapped ? stageDims.stageH : stageDims.stageW;
  const imgBoxH = isSwapped ? stageDims.stageW : stageDims.stageH;

  const startDrag = useCallback(
    (handle: CropHandle, e: React.PointerEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable on synthetic events
      }
      dragRef.current = {
        pointerId: e.pointerId,
        handle,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startRect: crop,
        latestRect: crop,
        stageW: stageDims.stageW,
        stageH: stageDims.stageH,
      };
      setIsDraggingCrop(true);
    },
    [crop, stageDims.stageW, stageDims.stageH]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const session = dragRef.current;
      if (!session || session.pointerId !== e.pointerId) return;
      e.preventDefault();

      const deltaXNorm = (e.clientX - session.startClientX) / session.stageW;
      const deltaYNorm = (e.clientY - session.startClientY) / session.stageH;

      const next = applyCropDrag(
        session.startRect,
        session.handle,
        deltaXNorm,
        deltaYNorm,
        aspectRatio,
        transformedDims.width,
        transformedDims.height
      );
      session.latestRect = next;
      onChange(next);
    },
    [aspectRatio, transformedDims.width, transformedDims.height, onChange]
  );

  const endDrag = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const session = dragRef.current;
      if (!session || session.pointerId !== e.pointerId) return;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      dragRef.current = null;
      setIsDraggingCrop(false);
      onCommit(session.latestRect);
    },
    [onCommit]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const stepPx = e.shiftKey ? 10 : 1;
      let dxNorm = 0;
      let dyNorm = 0;
      if (e.key === "ArrowLeft") dxNorm = -stepPx / transformedDims.width;
      else if (e.key === "ArrowRight") dxNorm = stepPx / transformedDims.width;
      else if (e.key === "ArrowUp") dyNorm = -stepPx / transformedDims.height;
      else if (e.key === "ArrowDown") dyNorm = stepPx / transformedDims.height;
      else return;

      e.preventDefault();
      const next = applyCropDrag(
        crop,
        "move",
        dxNorm,
        dyNorm,
        aspectRatio,
        transformedDims.width,
        transformedDims.height
      );
      onChange(next);
      onCommit(next);
    },
    [crop, aspectRatio, transformedDims.width, transformedDims.height, onChange, onCommit]
  );

  const leftPct = `${(crop.x * 100).toFixed(4)}%`;
  const topPct = `${(crop.y * 100).toFixed(4)}%`;
  const widthPct = `${(crop.width * 100).toFixed(4)}%`;
  const heightPct = `${(crop.height * 100).toFixed(4)}%`;
  const rightStartPct = `${((crop.x + crop.width) * 100).toFixed(4)}%`;
  const bottomStartPct = `${((crop.y + crop.height) * 100).toFixed(4)}%`;

  return (
    <div className="space-y-2.5">
      {/* Live Kept Area & Output Dimension Pill Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Move className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            {isBn ? "নির্বাচিত অংশ:" : "Kept area:"}{" "}
            <strong className="text-slate-900 dark:text-white">
              {cropPx.width} × {cropPx.height} px
            </strong>
          </span>
          {(outputWidth !== cropPx.width || outputHeight !== cropPx.height) && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold tabular-nums text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
              → {isBn ? "আউটপুট:" : "Output:"} {outputWidth} × {outputHeight} px
            </span>
          )}
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {isBn
            ? "কোণা বা বক্স টেনে যে অংশ রাখতে চান তা বাছাই করুন"
            : "Drag corners or box to select the area to keep"}
        </span>
      </div>

      {/* Studio Viewport */}
      <div
        ref={viewportRef}
        className="relative flex h-[320px] w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-900/95 select-none sm:h-[420px] lg:h-[480px] dark:border-slate-800"
      >
        {/* Fitted Image Surface */}
        <div
          style={{
            width: `${stageDims.stageW}px`,
            height: `${stageDims.stageH}px`,
            ...CHECKER_STYLE,
          }}
          className="relative shrink-0 shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
        >
          {/* Clipped transformed image layer */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <Image
              src={imageUrl}
              alt={alt}
              width={originalWidth}
              height={originalHeight}
              unoptimized
              draggable={false}
              priority
              style={{
                width: `${imgBoxW}px`,
                height: `${imgBoxH}px`,
                maxWidth: "none",
                transform: `translate(-50%, -50%) scale(${transform.flipH ? -1 : 1}, ${transform.flipV ? -1 : 1}) rotate(${transform.rotation}deg)`,
              }}
              className="pointer-events-none absolute left-1/2 top-1/2 select-none object-fill"
            />
          </div>

          {/* 4-Pane Translucent Scrim Outside Kept Area */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-0 bg-slate-950/60"
            style={{ height: topPct }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 bg-slate-950/60"
            style={{ top: bottomStartPct }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 bg-slate-950/60"
            style={{ top: topPct, height: heightPct, width: leftPct }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bg-slate-950/60"
            style={{ top: topPct, height: heightPct, left: rightStartPct }}
          />

          {/* Interactive Draggable Crop Box */}
          <div
            role="application"
            tabIndex={0}
            aria-label={
              isBn
                ? `ক্রপ এলাকা ${cropPx.width} বাই ${cropPx.height} পিক্সেল। সরাতে অ্যারো কী বা টেনে আনুন।`
                : `Crop selection ${cropPx.width} by ${cropPx.height} pixels. Drag or use arrow keys to move.`
            }
            onPointerDown={(e) => startDrag("move", e)}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={handleKeyDown}
            style={{
              left: leftPct,
              top: topPct,
              width: widthPct,
              height: heightPct,
              touchAction: "none",
            }}
            className="absolute cursor-move border-2 border-white shadow-[0_0_0_1px_rgba(15,23,42,0.55)] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {/* Rule-of-Thirds Grid Lines */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-opacity ${
                isDraggingCrop ? "opacity-85" : "opacity-45"
              }`}
            >
              <span className="absolute bottom-0 left-1/3 top-0 w-px bg-white/75" />
              <span className="absolute bottom-0 left-2/3 top-0 w-px bg-white/75" />
              <span className="absolute left-0 right-0 top-1/3 h-px bg-white/75" />
              <span className="absolute left-0 right-0 top-2/3 h-px bg-white/75" />
            </div>

            {/* 8 Touch-Friendly Resize Handles (44x44px hit area each) */}
            {HANDLE_SPECS.map((spec) => (
              <button
                key={spec.handle}
                type="button"
                tabIndex={-1}
                aria-label={isBn ? spec.ariaLabelBn : spec.ariaLabelEn}
                onPointerDown={(e) => startDrag(spec.handle, e)}
                onPointerMove={handlePointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{ touchAction: "none" }}
                className={`absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-transparent p-0 focus:outline-none ${spec.posClass} ${spec.cursorClass}`}
              >
                <span className={`pointer-events-none block ${spec.markerClass}`} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
