"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  DEFAULT_GALLERY_LAYOUT,
  ensureReadableColor,
  resolveElementTextStyle,
  type BookingPageTheme,
} from "@/lib/booking-theme";

export interface GalleryPhotoItem {
  url: string;
  title?: string;
  caption?: string;
}

interface BookingGallerySectionProps {
  items: GalleryPhotoItem[];
  businessName: string;
  theme: BookingPageTheme;
  compactPreview?: boolean;
}

export function BookingGallerySection({
  items,
  businessName,
  theme,
  compactPreview = false,
}: BookingGallerySectionProps) {
  const validItems = items.filter((g) => g?.url?.trim());
  const layout = theme.galleryLayout || DEFAULT_GALLERY_LAYOUT;

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [touchPaused, setTouchPaused] = useState(false);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (lightboxIdx === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setLightboxIdx(null);
      else if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + validItems.length) % validItems.length
        );
      } else if (e.key === "ArrowRight") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % validItems.length
        );
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx, validItems.length]);

  if (validItems.length === 0) return null;

  const effectiveSurfaceText = ensureReadableColor(
    theme.textColor,
    theme.surfaceColor
  );
  const effectiveSurfaceMuted = ensureReadableColor(
    theme.mutedTextColor,
    theme.surfaceColor,
    effectiveSurfaceText,
    3.5
  );
  const headingStyle = resolveElementTextStyle(
    theme,
    "headings",
    effectiveSurfaceText
  );
  const titleStyle = resolveElementTextStyle(
    theme,
    "serviceNames",
    effectiveSurfaceText
  );
  const captionStyle = resolveElementTextStyle(
    theme,
    "descriptions",
    effectiveSurfaceMuted
  );

  const spacingPx = compactPreview
    ? Math.max(6, Math.round(layout.spacing * 0.6))
    : layout.spacing;
  const radiusPx = compactPreview
    ? Math.min(layout.cornerRadius, 12)
    : layout.cornerRadius;

  const carouselHeightPx = compactPreview
    ? layout.height === "compact"
      ? 86
      : layout.height === "tall"
      ? 130
      : 108
    : layout.height === "compact"
    ? 175
    : layout.height === "tall"
    ? 280
    : 225;

  const collageRowPx = compactPreview
    ? layout.height === "compact"
      ? 64
      : layout.height === "tall"
      ? 96
      : 80
    : layout.height === "compact"
    ? 145
    : layout.height === "tall"
    ? 220
    : 180;

  const baseDuration =
    layout.speed === "slow" ? 44 : layout.speed === "fast" ? 15 : 26;
  const durationSeconds = Math.max(
    10,
    Math.round((baseDuration * Math.max(validItems.length, 3)) / 4)
  );

  // Build enough repeats in each half so even 1–2 photos fill the marquee seamlessly
  const repeatFactor = validItems.length <= 2 ? 3 : validItems.length <= 4 ? 2 : 1;
  const halfTrack: Array<{ item: GalleryPhotoItem; originalIdx: number }> = [];
  for (let r = 0; r < repeatFactor; r++) {
    validItems.forEach((item, originalIdx) => {
      halfTrack.push({ item, originalIdx });
    });
  }
  const fullTrack = [...halfTrack, ...halfTrack];

  const activeLightbox =
    lightboxIdx !== null ? validItems[lightboxIdx] || null : null;

  return (
    <section className={compactPreview ? "space-y-2" : "mt-8 space-y-4"}>
      <h2
        className={
          compactPreview
            ? "font-heading text-xs font-bold"
            : "font-heading text-xl font-bold"
        }
        style={headingStyle}
      >
        Gallery
      </h2>

      {layout.mode === "carousel" ? (
        <div
          className={`relative overflow-hidden ${
            layout.pauseOnHover ? "booq-gallery-pause-hover" : ""
          }`}
          onTouchStart={() => layout.pauseOnHover && setTouchPaused(true)}
          onTouchEnd={() => setTouchPaused(false)}
          onTouchCancel={() => setTouchPaused(false)}
        >
          <div
            className="booq-gallery-track"
            style={
              {
                "--booq-marquee-duration": `${durationSeconds}s`,
                animationPlayState: touchPaused ? "paused" : undefined,
              } as CSSProperties
            }
          >
            {fullTrack.map((entry, idx) => (
              <div
                key={`${entry.originalIdx}-${idx}`}
                style={{ paddingRight: `${spacingPx}px` }}
                className="shrink-0"
              >
                <button
                  type="button"
                  onClick={() => !compactPreview && setLightboxIdx(entry.originalIdx)}
                  style={{
                    backgroundColor: theme.surfaceColor,
                    borderColor: theme.borderColor,
                    borderRadius: `${radiusPx}px`,
                  }}
                  className="group block overflow-hidden border text-left shadow-xs transition-shadow duration-200 hover:shadow-md cursor-pointer"
                >
                  <div
                    className="relative overflow-hidden"
                    style={{
                      height: `${carouselHeightPx}px`,
                      backgroundColor: theme.pageBgColor,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={entry.item.url}
                      alt={
                        entry.item.title ||
                        `${businessName} gallery ${entry.originalIdx + 1}`
                      }
                      className="block h-full w-auto max-w-[78vw] sm:max-w-[440px] object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  {layout.showCaptions &&
                    !compactPreview &&
                    (entry.item.title || entry.item.caption) && (
                      <div className="max-w-[260px] px-3 py-2.5 space-y-0.5">
                        {entry.item.title && (
                          <p
                            className="truncate font-heading text-xs font-bold"
                            style={titleStyle}
                          >
                            {entry.item.title}
                          </p>
                        )}
                        {entry.item.caption && (
                          <p className="truncate text-[11px]" style={captionStyle}>
                            {entry.item.caption}
                          </p>
                        )}
                      </div>
                    )}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Interactive Grid Collage */
        <div
          className={`grid ${
            validItems.length === 1
              ? "grid-cols-1"
              : validItems.length === 2
              ? "grid-cols-2"
              : compactPreview
              ? "grid-cols-4"
              : "grid-cols-2 sm:grid-cols-4"
          }`}
          style={{
            gap: `${spacingPx}px`,
            gridAutoRows: `${collageRowPx}px`,
          }}
        >
          {validItems.map((item, idx) => {
            const total = validItems.length;
            let spanClass = "";
            if (total >= 3) {
              if (idx === 0 || idx % 6 === 0) {
                spanClass = "col-span-2 row-span-2";
              } else if (idx % 6 === 3 && total > 4) {
                spanClass = "col-span-2 row-span-1";
              } else {
                spanClass = "col-span-1 row-span-1";
              }
            }

            return (
              <button
                key={idx}
                type="button"
                onClick={() => !compactPreview && setLightboxIdx(idx)}
                style={{
                  backgroundColor: theme.surfaceColor,
                  borderColor: theme.borderColor,
                  borderRadius: `${radiusPx}px`,
                }}
                className={`group relative overflow-hidden border text-left shadow-xs transition-all duration-200 hover:shadow-md cursor-pointer ${spanClass}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.title || `${businessName} gallery ${idx + 1}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
                {layout.showCaptions &&
                  !compactPreview &&
                  (item.title || item.caption) && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3 pt-8 text-white">
                      {item.title && (
                        <p className="truncate font-heading text-xs sm:text-sm font-bold">
                          {item.title}
                        </p>
                      )}
                      {item.caption && (
                        <p className="truncate text-[11px] text-white/85">
                          {item.caption}
                        </p>
                      )}
                    </div>
                  )}
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive Lightbox with Prev / Next Navigation */}
      {activeLightbox &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-sm"
            onClick={() => setLightboxIdx(null)}
          >
            <div
              className="relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[14px] shadow-2xl"
              style={{
                backgroundColor: theme.surfaceColor,
                borderColor: theme.borderColor,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top Controls */}
              <div className="absolute right-3 top-3 z-20 flex items-center gap-2">
                {validItems.length > 1 && (
                  <span className="rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold text-white">
                    {(lightboxIdx ?? 0) + 1} / {validItems.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Close image preview"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/85 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Image Stage with Prev/Next */}
              <div className="relative flex items-center justify-center bg-black">
                {validItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((prev) =>
                        prev === null
                          ? 0
                          : (prev - 1 + validItems.length) % validItems.length
                      )
                    }
                    aria-label="Previous image"
                    className="absolute left-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/85 cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeLightbox.url}
                  alt={activeLightbox.title || businessName}
                  className="max-h-[76dvh] w-full object-contain"
                />

                {validItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((prev) =>
                        prev === null ? 0 : (prev + 1) % validItems.length
                      )
                    }
                    aria-label="Next image"
                    className="absolute right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/85 cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}
              </div>

              {(activeLightbox.title || activeLightbox.caption) && (
                <div className="p-4 space-y-1">
                  {activeLightbox.title && (
                    <p className="font-heading text-base font-bold" style={titleStyle}>
                      {activeLightbox.title}
                    </p>
                  )}
                  {activeLightbox.caption && (
                    <p className="text-xs leading-relaxed" style={captionStyle}>
                      {activeLightbox.caption}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
