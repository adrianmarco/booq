import type { CSSProperties } from "react";

export type TextAlignOption = "left" | "center" | "right";

export interface TextStyleSpec {
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: TextAlignOption;
  letterSpacing?: string;
}

export type TypographyElementKey =
  | "headings"
  | "serviceNames"
  | "descriptions"
  | "prices"
  | "buttons"
  | "progressLabels"
  | "operatingHours"
  | "bookingInstructions"
  | "faqs"
  | "footerText";

export type GalleryLayoutMode = "carousel" | "collage";
export type GalleryScrollSpeed = "slow" | "medium" | "fast";
export type GalleryHeightPreset = "compact" | "medium" | "tall";

export interface GalleryLayoutSettings {
  mode: GalleryLayoutMode;
  speed: GalleryScrollSpeed;
  pauseOnHover: boolean;
  spacing: number;
  cornerRadius: number;
  height: GalleryHeightPreset;
  showCaptions: boolean;
}

export interface BookingPageTheme {
  enableHeaderAccent: boolean;
  primaryColor: string;
  accentColor: string;
  pageBgColor: string;
  surfaceColor: string;
  borderColor: string;
  textColor: string;
  mutedTextColor: string;
  typography: {
    global: TextStyleSpec;
    elements: Partial<Record<TypographyElementKey, TextStyleSpec>>;
  };
  galleryLayout: GalleryLayoutSettings;
}

export const TYPOGRAPHY_ELEMENT_META: Array<{
  key: TypographyElementKey;
  label: string;
  description: string;
}> = [
  { key: "headings", label: "Headings", description: "Hero headline and section titles" },
  { key: "serviceNames", label: "Service Names", description: "Titles on service cards" },
  { key: "descriptions", label: "Descriptions", description: "Hero subtitle and service details" },
  { key: "prices", label: "Prices", description: "Service prices and checkout totals" },
  { key: "buttons", label: "Buttons", description: "Select, Continue, and Confirm buttons" },
  { key: "progressLabels", label: "Progress Labels", description: "Step 1–5 progress labels" },
  { key: "operatingHours", label: "Operating Hours", description: "Hours card heading and rows" },
  { key: "bookingInstructions", label: "Booking Instructions", description: "Instructions card text" },
  { key: "faqs", label: "FAQs", description: "Frequently asked questions and answers" },
  { key: "footerText", label: "Footer Text", description: "Powered-by and footer captions" },
];

export const FONT_FAMILY_OPTIONS = [
  { value: "", label: "Default (booq)" },
  { value: "Inter", label: "Inter" },
  { value: "Manrope", label: "Manrope" },
  { value: "Plus Jakarta Sans", label: "Plus Jakarta Sans" },
  { value: "DM Sans", label: "DM Sans" },
  { value: "Poppins", label: "Poppins" },
  { value: "Montserrat", label: "Montserrat" },
  { value: "Space Grotesk", label: "Space Grotesk" },
  { value: "Playfair Display", label: "Playfair Display (Serif)" },
  { value: "Lora", label: "Lora (Serif)" },
];

const GOOGLE_FONT_LOADABLE = new Set([
  "Plus Jakarta Sans",
  "DM Sans",
  "Poppins",
  "Montserrat",
  "Space Grotesk",
  "Playfair Display",
  "Lora",
]);

export const FONT_SIZE_OPTIONS = [
  { value: "", label: "Default" },
  { value: "11px", label: "11px (XS)" },
  { value: "12px", label: "12px (Small)" },
  { value: "13px", label: "13px" },
  { value: "14px", label: "14px (Body)" },
  { value: "15px", label: "15px" },
  { value: "16px", label: "16px (Medium)" },
  { value: "18px", label: "18px (Large)" },
  { value: "20px", label: "20px (XL)" },
  { value: "24px", label: "24px (2XL)" },
  { value: "28px", label: "28px (3XL)" },
  { value: "34px", label: "34px (Display)" },
];

export const FONT_WEIGHT_OPTIONS = [
  { value: "", label: "Default" },
  { value: "400", label: "Regular (400)" },
  { value: "500", label: "Medium (500)" },
  { value: "600", label: "SemiBold (600)" },
  { value: "700", label: "Bold (700)" },
  { value: "800", label: "ExtraBold (800)" },
];

export const LETTER_SPACING_OPTIONS = [
  { value: "", label: "Default" },
  { value: "-0.03em", label: "Tight (-0.03em)" },
  { value: "-0.015em", label: "Slightly Tight (-0.015em)" },
  { value: "0em", label: "Normal (0)" },
  { value: "0.02em", label: "Wide (0.02em)" },
  { value: "0.05em", label: "Wider (0.05em)" },
  { value: "0.08em", label: "Uppercase Wide (0.08em)" },
];

export const DEFAULT_GALLERY_LAYOUT: GalleryLayoutSettings = {
  mode: "collage",
  speed: "medium",
  pauseOnHover: true,
  spacing: 14,
  cornerRadius: 14,
  height: "medium",
  showCaptions: true,
};

export const DEFAULT_BOOKING_THEME: BookingPageTheme = {
  enableHeaderAccent: true,
  primaryColor: "#78B957",
  accentColor: "#245C35",
  pageBgColor: "#F7F9F6",
  surfaceColor: "#FFFFFF",
  borderColor: "#E3E9E1",
  textColor: "#17251B",
  mutedTextColor: "#69766B",
  typography: {
    global: {},
    elements: {},
  },
  galleryLayout: DEFAULT_GALLERY_LAYOUT,
};

export function resolveBookingTheme(
  business: any,
  settings: any
): BookingPageTheme {
  const saved = (settings?.booking_theme || {}) as Partial<BookingPageTheme>;
  const savedGallery = (saved.galleryLayout ||
    {}) as Partial<GalleryLayoutSettings>;
  return {
    enableHeaderAccent:
      typeof saved.enableHeaderAccent === "boolean"
        ? saved.enableHeaderAccent
        : !Boolean(business?.cover_url),
    primaryColor:
      saved.primaryColor ||
      business?.brand_primary_color ||
      DEFAULT_BOOKING_THEME.primaryColor,
    accentColor:
      saved.accentColor ||
      business?.brand_accent_color ||
      DEFAULT_BOOKING_THEME.accentColor,
    pageBgColor: saved.pageBgColor || DEFAULT_BOOKING_THEME.pageBgColor,
    surfaceColor: saved.surfaceColor || DEFAULT_BOOKING_THEME.surfaceColor,
    borderColor: saved.borderColor || DEFAULT_BOOKING_THEME.borderColor,
    textColor: saved.textColor || DEFAULT_BOOKING_THEME.textColor,
    mutedTextColor: saved.mutedTextColor || DEFAULT_BOOKING_THEME.mutedTextColor,
    typography: {
      global: saved.typography?.global || {},
      elements: saved.typography?.elements || {},
    },
    galleryLayout: {
      mode: savedGallery.mode === "carousel" ? "carousel" : "collage",
      speed:
        savedGallery.speed === "slow" || savedGallery.speed === "fast"
          ? savedGallery.speed
          : "medium",
      pauseOnHover:
        typeof savedGallery.pauseOnHover === "boolean"
          ? savedGallery.pauseOnHover
          : true,
      spacing:
        typeof savedGallery.spacing === "number"
          ? savedGallery.spacing
          : DEFAULT_GALLERY_LAYOUT.spacing,
      cornerRadius:
        typeof savedGallery.cornerRadius === "number"
          ? savedGallery.cornerRadius
          : DEFAULT_GALLERY_LAYOUT.cornerRadius,
      height:
        savedGallery.height === "compact" || savedGallery.height === "tall"
          ? savedGallery.height
          : "medium",
      showCaptions:
        typeof savedGallery.showCaptions === "boolean"
          ? savedGallery.showCaptions
          : true,
    },
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || "").replace("#", "").trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(36, 92, 53, ${alpha})`;
  }
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = (hex || "").replace("#", "").trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function blendHexOnBg(
  fgHex: string,
  alpha: number,
  bgHex: string
): string {
  const fg = parseHexRgb(fgHex) || [120, 185, 87];
  const bg = parseHexRgb(bgHex) || [255, 255, 255];
  const r = Math.round(fg[0] * alpha + bg[0] * (1 - alpha));
  const g = Math.round(fg[1] * alpha + bg[1] * (1 - alpha));
  const b = Math.round(fg[2] * alpha + bg[2] * (1 - alpha));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function isLightHex(hex: string): boolean {
  return relativeLuminance(hex) > 0.36;
}

export function getContrastText(bgHex: string): string {
  const darkRatio = getContrastRatio("#17251B", bgHex);
  const lightRatio = getContrastRatio("#FFFFFF", bgHex);
  return darkRatio >= lightRatio ? "#17251B" : "#FFFFFF";
}

/**
 * Returns `preferredHex` if it meets the minimum contrast ratio against `bgHex`,
 * otherwise picks the highest-contrast readable fallback (`fallbackText`, dark, or white).
 */
export function ensureReadableColor(
  preferredHex: string,
  bgHex: string,
  fallbackText?: string,
  minRatio = 4.2
): string {
  if (preferredHex && getContrastRatio(preferredHex, bgHex) >= minRatio) {
    return preferredHex;
  }
  if (fallbackText && getContrastRatio(fallbackText, bgHex) >= minRatio) {
    return fallbackText;
  }
  return getContrastText(bgHex);
}

function mapFontFamilyCss(family?: string): string | undefined {
  if (!family) return undefined;
  if (family === "Inter") return "var(--font-inter), Inter, sans-serif";
  if (family === "Manrope") return "var(--font-manrope), Manrope, sans-serif";
  if (family === "Playfair Display" || family === "Lora") {
    return `"${family}", Georgia, serif`;
  }
  return `"${family}", Inter, sans-serif`;
}

/**
 * Merges global typography defaults with an optional element-specific override
 * and returns a clean React CSSProperties object.
 */
export function resolveElementTextStyle(
  theme: BookingPageTheme,
  elementKey: TypographyElementKey,
  fallbackColor?: string
): CSSProperties {
  const g = theme.typography?.global || {};
  const el = theme.typography?.elements?.[elementKey] || {};

  const fontFamily = mapFontFamilyCss(el.fontFamily || g.fontFamily);
  const fontSize = el.fontSize || g.fontSize || undefined;
  const bold =
    typeof el.bold === "boolean"
      ? el.bold
      : typeof g.bold === "boolean"
      ? g.bold
      : undefined;
  const fontWeight = el.fontWeight
    ? el.fontWeight
    : bold === true
    ? "700"
    : bold === false
    ? "400"
    : g.fontWeight || undefined;
  const italic =
    typeof el.italic === "boolean"
      ? el.italic
      : typeof g.italic === "boolean"
      ? g.italic
      : undefined;
  const color = el.color || g.color || fallbackColor || undefined;
  const textAlign = el.align || g.align || undefined;
  const letterSpacing = el.letterSpacing || g.letterSpacing || undefined;

  const style: CSSProperties = {};
  if (fontFamily) style.fontFamily = fontFamily;
  if (fontSize) style.fontSize = fontSize;
  if (fontWeight) style.fontWeight = fontWeight;
  if (italic !== undefined) style.fontStyle = italic ? "italic" : "normal";
  if (color) style.color = color;
  if (textAlign) style.textAlign = textAlign;
  if (letterSpacing) style.letterSpacing = letterSpacing;
  return style;
}

/**
 * Returns a Google Fonts stylesheet URL if the theme uses any extra fonts
 * beyond the built-in Inter and Manrope fonts.
 */
export function getBookingThemeGoogleFontsUrl(
  theme: BookingPageTheme
): string | null {
  const families = new Set<string>();
  const gFam = theme.typography?.global?.fontFamily;
  if (gFam && GOOGLE_FONT_LOADABLE.has(gFam)) families.add(gFam);

  const elements = theme.typography?.elements || {};
  for (const spec of Object.values(elements)) {
    if (spec?.fontFamily && GOOGLE_FONT_LOADABLE.has(spec.fontFamily)) {
      families.add(spec.fontFamily);
    }
  }

  if (families.size === 0) return null;
  const query = Array.from(families)
    .map(
      (f) =>
        `family=${encodeURIComponent(f).replace(/%20/g, "+")}:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,600`
    )
    .join("&");
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}
