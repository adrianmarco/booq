"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Crop,
  Loader2,
  Move,
  RotateCcw,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export interface ServiceImageCrop {
  /** Normalized pan offset relative to frame width */
  x: number;
  /** Normalized pan offset relative to frame height */
  y: number;
  /** Zoom multiplier (1 = cover fit, up to 3) */
  zoom: number;
  /** Original uploaded image URL so reopening restores the full image */
  originalUrl?: string;
}

const ASPECT = 16 / 9;
const EXPORT_WIDTH = 1280;
const EXPORT_HEIGHT = 720;

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val));
}

function computeImageLayout(
  natW: number,
  natH: number,
  frameW: number,
  frameH: number,
  zoom: number,
  normX: number,
  normY: number
) {
  if (!natW || !natH || !frameW || !frameH) {
    return { dispW: frameW, dispH: frameH, drawX: 0, drawY: 0, maxPanX: 0, maxPanY: 0 };
  }
  const baseScale = Math.max(frameW / natW, frameH / natH);
  const dispW = natW * baseScale * zoom;
  const dispH = natH * baseScale * zoom;
  const maxPanX = Math.max(0, (dispW - frameW) / 2);
  const maxPanY = Math.max(0, (dispH - frameH) / 2);
  const panX = clamp(normX * frameW, -maxPanX, maxPanX);
  const panY = clamp(normY * frameH, -maxPanY, maxPanY);
  const drawX = (frameW - dispW) / 2 + panX;
  const drawY = (frameH - dispH) / 2 + panY;
  return { dispW, dispH, drawX, drawY, maxPanX, maxPanY };
}

interface ImageCropModalProps {
  open: boolean;
  onClose: () => void;
  sourceUrl: string;
  initialCrop?: ServiceImageCrop | null;
  serviceTitle?: string;
  businessId: string;
  onApply: (result: { croppedUrl: string; crop: ServiceImageCrop }) => void;
}

export function ImageCropModal({
  open,
  onClose,
  sourceUrl,
  initialCrop,
  serviceTitle,
  businessId,
  onApply,
}: ImageCropModalProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 480, h: 270 });
  const [previewSize, setPreviewSize] = useState<{ w: number; h: number }>({ w: 240, h: 135 });

  const [zoom, setZoom] = useState<number>(initialCrop?.zoom ?? 1);
  const [pan, setPan] = useState<{ x: number; y: number }>({
    x: initialCrop?.x ?? 0,
    y: initialCrop?.y ?? 0,
  });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);
  const [applying, setApplying] = useState(false);

  // Restore saved crop whenever modal opens or source changes
  useEffect(() => {
    if (!open) return;
    setZoom(initialCrop?.zoom && initialCrop.zoom >= 1 ? initialCrop.zoom : 1);
    setPan({
      x: typeof initialCrop?.x === "number" ? initialCrop.x : 0,
      y: typeof initialCrop?.y === "number" ? initialCrop.y : 0,
    });
  }, [open, sourceUrl, initialCrop]);

  const measureFrames = useCallback(() => {
    if (frameRef.current) {
      const rect = frameRef.current.getBoundingClientRect();
      if (rect.width > 0) {
        setFrameSize({ w: rect.width, h: rect.width / ASPECT });
      }
    }
    if (previewRef.current) {
      const rect = previewRef.current.getBoundingClientRect();
      if (rect.width > 0) {
        setPreviewSize({ w: rect.width, h: rect.width / ASPECT });
      }
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(measureFrames);
    window.addEventListener("resize", measureFrames);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measureFrames);
    };
  }, [open, measureFrames]);

  const clampPan = useCallback(
    (nextX: number, nextY: number, nextZoom: number) => {
      if (!natSize.w || !natSize.h || !frameSize.w || !frameSize.h) {
        return { x: nextX, y: nextY };
      }
      const { maxPanX, maxPanY } = computeImageLayout(
        natSize.w,
        natSize.h,
        frameSize.w,
        frameSize.h,
        nextZoom,
        nextX,
        nextY
      );
      const maxNormX = maxPanX / frameSize.w;
      const maxNormY = maxPanY / frameSize.h;
      return {
        x: clamp(nextX, -maxNormX, maxNormX),
        y: clamp(nextY, -maxNormY, maxNormY),
      };
    },
    [natSize, frameSize]
  );

  function handleZoomChange(nextZoom: number) {
    const z = clamp(Number(nextZoom.toFixed(2)), 1, 3);
    setZoom(z);
    setPan((prev) => clampPan(prev.x, prev.y, z));
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: pan.x,
      startY: pan.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || !dragStartRef.current || !frameSize.w || !frameSize.h) return;
    const dx = (e.clientX - dragStartRef.current.clientX) / frameSize.w;
    const dy = (e.clientY - dragStartRef.current.clientY) / frameSize.h;
    setPan(
      clampPan(
        dragStartRef.current.startX + dx,
        dragStartRef.current.startY + dy,
        zoom
      )
    );
  }

  function handlePointerUp() {
    setDragging(false);
    dragStartRef.current = null;
  }

  async function handleApplyCrop() {
    setApplying(true);
    try {
      const clamped = clampPan(pan.x, pan.y, zoom);
      const cropMeta: ServiceImageCrop = {
        x: Number(clamped.x.toFixed(4)),
        y: Number(clamped.y.toFixed(4)),
        zoom: Number(zoom.toFixed(2)),
        originalUrl: sourceUrl,
      };

      // Load image cleanly for high-res 1280x720 WebP export
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("CORS_OR_LOAD_ERROR"));
        el.src = sourceUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = EXPORT_WIDTH;
      canvas.height = EXPORT_HEIGHT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      const layout = computeImageLayout(
        img.naturalWidth,
        img.naturalHeight,
        EXPORT_WIDTH,
        EXPORT_HEIGHT,
        cropMeta.zoom,
        cropMeta.x,
        cropMeta.y
      );
      ctx.drawImage(img, layout.drawX, layout.drawY, layout.dispW, layout.dispH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/webp", 0.94)
      );

      let finalUrl: string | null = null;
      if (blob) {
        try {
          const supabase = createClient();
          const path = `${businessId}/services/cropped-${crypto.randomUUID()}.webp`;
          const { error: uploadErr } = await supabase.storage
            .from("business-assets")
            .upload(path, blob, {
              contentType: "image/webp",
              upsert: true,
            });
          if (!uploadErr) {
            const { data } = supabase.storage
              .from("business-assets")
              .getPublicUrl(path);
            if (data?.publicUrl) {
              finalUrl = data.publicUrl;
            }
          }
        } catch {
          // fall through to data URL
        }
      }

      if (!finalUrl) {
        finalUrl = canvas.toDataURL("image/webp", 0.92);
      }

      onApply({ croppedUrl: finalUrl, crop: cropMeta });
      toast.success("16:9 image crop applied");
      onClose();
    } catch {
      // Fallback if external URL blocks canvas export via CORS: still save crop metadata
      const clamped = clampPan(pan.x, pan.y, zoom);
      onApply({
        croppedUrl: sourceUrl,
        crop: {
          x: Number(clamped.x.toFixed(4)),
          y: Number(clamped.y.toFixed(4)),
          zoom: Number(zoom.toFixed(2)),
          originalUrl: sourceUrl,
        },
      });
      toast.success("Crop positioning saved");
      onClose();
    } finally {
      setApplying(false);
    }
  }

  const mainLayout = computeImageLayout(
    natSize.w,
    natSize.h,
    frameSize.w,
    frameSize.h,
    zoom,
    pan.x,
    pan.y
  );

  const previewLayout = computeImageLayout(
    natSize.w,
    natSize.h,
    previewSize.w,
    previewSize.h,
    zoom,
    pan.x,
    pan.y
  );

  return (
    <Modal
      open={open}
      onClose={() => !applying && onClose()}
      title="Crop Service Image (16:9)"
      description="Drag to reposition and zoom to frame exactly how your service image appears in the booking carousel."
      maxWidth="lg"
    >
      <div className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          {/* Interactive 16:9 Crop Frame */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#69766B]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#17251B]">
                <Move className="h-3.5 w-3.5 text-[#245C35]" />
                Drag image to reposition
              </span>
              <span className="rounded-full bg-[#EAF2E6] px-2.5 py-0.5 font-semibold text-[#245C35]">
                16:9 Frame
              </span>
            </div>

            <div
              ref={frameRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`relative aspect-video w-full overflow-hidden rounded-[12px] border-2 border-[#245C35] bg-[#17251B] select-none touch-none ${
                dragging ? "cursor-grabbing" : "cursor-grab"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={sourceUrl}
                alt="Crop source"
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  setNatSize({ w: el.naturalWidth, h: el.naturalHeight });
                  measureFrames();
                }}
                style={{
                  position: "absolute",
                  left: `${mainLayout.drawX}px`,
                  top: `${mainLayout.drawY}px`,
                  width: `${mainLayout.dispW}px`,
                  height: `${mainLayout.dispH}px`,
                  maxWidth: "none",
                }}
                className="pointer-events-none select-none"
              />

              {/* Rule of thirds guide overlay */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="border border-white/20" />
                ))}
              </div>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.15)}
                disabled={zoom <= 1}
                aria-label="Zoom out"
                className="rounded-md p-1 text-[#17251B] hover:bg-[#EAF2E6] disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.02}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                className="flex-1 accent-[#245C35] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.15)}
                disabled={zoom >= 3}
                aria-label="Zoom in"
                className="rounded-md p-1 text-[#17251B] hover:bg-[#EAF2E6] disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <span className="w-11 text-right text-xs font-semibold text-[#17251B]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                title="Reset crop"
                className="inline-flex items-center gap-1 rounded-md border border-[#E3E9E1] bg-white px-2 py-1 text-[11px] font-medium text-[#69766B] hover:text-[#17251B] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
          </div>

          {/* Live 16:9 Service Card Preview */}
          <div className="lg:col-span-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#17251B]">Live Card Preview</p>
            <div className="overflow-hidden rounded-[12px] border border-[#E3E9E1] bg-white shadow-xs">
              <div
                ref={previewRef}
                className="relative aspect-video w-full overflow-hidden bg-[#F7F9F6] border-b border-[#E3E9E1]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sourceUrl}
                  alt="Live crop preview"
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: `${previewLayout.drawX}px`,
                    top: `${previewLayout.drawY}px`,
                    width: `${previewLayout.dispW}px`,
                    height: `${previewLayout.dispH}px`,
                    maxWidth: "none",
                  }}
                  className="pointer-events-none select-none"
                />
              </div>
              <div className="p-3 space-y-1.5">
                <p className="truncate font-heading text-xs font-bold text-[#17251B]">
                  {serviceTitle?.trim() || "Service Preview"}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-[#E3E9E1]">
                  <span className="text-[11px] font-bold text-[#245C35]">16:9 Fit</span>
                  <span className="rounded bg-[#78B957] px-2 py-0.5 text-[10px] font-semibold text-white">
                    Select →
                  </span>
                </div>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-[#69766B]">
              Exported at high-resolution 1280×720 WebP while preserving your original photo for future adjustments.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#E3E9E1] pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={applying}>
            Cancel
          </Button>
          <Button type="button" onClick={handleApplyCrop} disabled={applying}>
            {applying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Applying Crop...
              </>
            ) : (
              <>
                <Crop className="h-4 w-4" /> Apply Crop
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface ServiceImageCropFieldProps {
  label?: string;
  value: string;
  crop: ServiceImageCrop | null;
  onChange: (nextUrl: string, nextCrop: ServiceImageCrop | null) => void;
  businessId: string;
  serviceTitle?: string;
}

export function ServiceImageCropField({
  label = "Service Photo (16:9)",
  value,
  crop,
  onChange,
  businessId,
  serviceTitle,
}: ServiceImageCropFieldProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadingOriginal, setUploadingOriginal] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropSourceUrl, setCropSourceUrl] = useState("");
  const [draftCrop, setDraftCrop] = useState<ServiceImageCrop | null>(null);

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image must be smaller than 8MB.");
      return;
    }

    setUploadingOriginal(true);
    try {
      let originalUrl = "";
      try {
        const supabase = createClient();
        const ext = file.name.split(".").pop()?.toLowerCase() || "png";
        const path = `${businessId}/services/orig-${crypto.randomUUID()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("business-assets")
          .upload(path, file, { upsert: true });
        if (!uploadErr) {
          const { data } = supabase.storage
            .from("business-assets")
            .getPublicUrl(path);
          if (data?.publicUrl) originalUrl = data.publicUrl;
        }
      } catch {
        // fallback below
      }

      if (!originalUrl) {
        originalUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      setCropSourceUrl(originalUrl);
      setDraftCrop({ x: 0, y: 0, zoom: 1, originalUrl });
      setCropModalOpen(true);
    } catch {
      toast.error("Unable to load selected image.");
    } finally {
      setUploadingOriginal(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleReopenCrop() {
    const src = crop?.originalUrl || value;
    if (!src) return;
    setCropSourceUrl(src);
    setDraftCrop(crop || { x: 0, y: 0, zoom: 1, originalUrl: src });
    setCropModalOpen(true);
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {value && (
          <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt={label}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => onChange("", null)}
              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#17251B]/80 text-white hover:bg-rose-600 cursor-pointer"
              aria-label="Remove service image"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <div className="flex flex-1 flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingOriginal}
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] px-3.5 text-xs font-semibold text-[#245C35] transition-colors hover:bg-[#EAF2E6] disabled:opacity-50 cursor-pointer"
          >
            {uploadingOriginal ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {value ? "Change Photo" : "Upload & Crop"}
          </button>

          {value && (
            <button
              type="button"
              onClick={handleReopenCrop}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[9px] border border-[#A9D48F] bg-[#EAF2E6]/70 px-3 text-xs font-semibold text-[#245C35] transition-colors hover:bg-[#EAF2E6] cursor-pointer"
            >
              <Crop className="h-3.5 w-3.5" />
              Adjust Crop
            </button>
          )}

          <Input
            placeholder="Or paste image URL..."
            value={value.startsWith("data:") ? "" : value}
            onChange={(e) => {
              const next = e.target.value;
              onChange(next, next ? { x: 0, y: 0, zoom: 1, originalUrl: next } : null);
            }}
            className="h-10 min-w-[160px] flex-1 text-xs"
          />
        </div>
      </div>
      <p className="text-[11px] text-[#69766B]">
        All service photos use a consistent 16:9 frame. Upload an image to position and crop it before saving.
      </p>

      {cropSourceUrl && (
        <ImageCropModal
          open={cropModalOpen}
          onClose={() => setCropModalOpen(false)}
          sourceUrl={cropSourceUrl}
          initialCrop={draftCrop}
          serviceTitle={serviceTitle}
          businessId={businessId}
          onApply={({ croppedUrl, crop: savedCrop }) => {
            onChange(croppedUrl, savedCrop);
          }}
        />
      )}
    </div>
  );
}
