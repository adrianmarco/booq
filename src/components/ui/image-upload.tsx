"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Upload, X, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Input, Label } from "@/components/ui/input";

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  businessId: string;
  folder: "logos" | "favicons" | "heroes" | "services" | "staff" | "testimonials" | "gallery";
  accept?: string;
  maxWidthPx?: number;
  helperText?: string;
}

/**
 * Compresses an uploaded image client-side to keep payloads fast & lightweight
 * if Supabase Storage policies fall back to inline data URL.
 */
async function compressImageToDataUrl(
  file: File,
  maxWidthPx: number
): Promise<string> {
  if (file.type === "image/svg+xml" || file.type === "image/x-icon") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const scale = Math.min(1, maxWidthPx / Math.max(img.width, 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
      resolve(canvas.toDataURL(mime, 0.84));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objUrl);
      reject(err);
    };
    img.src = objUrl;
  });
}

export function ImageUploadField({
  label,
  value,
  onChange,
  businessId,
  folder,
  accept = "image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon",
  maxWidthPx = 1200,
  helperText,
}: ImageUploadFieldProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5MB.");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const path = `${businessId}/${folder}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("business-assets")
        .upload(path, file, { upsert: true });

      if (!uploadErr) {
        const { data } = supabase.storage
          .from("business-assets")
          .getPublicUrl(path);
        if (data?.publicUrl) {
          onChange(data.publicUrl);
          toast.success("Image uploaded!");
          return;
        }
      }

      // Seamless fallback to compressed data URL so upload never fails
      const dataUrl = await compressImageToDataUrl(file, maxWidthPx);
      onChange(dataUrl);
      toast.success("Image ready!");
    } catch {
      toast.error("Unable to process image. You can also paste an image URL.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap items-center gap-3">
        {value ? (
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt={label}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => onChange("")}
              className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#17251B]/80 text-white hover:bg-rose-600 cursor-pointer"
              aria-label={`Remove ${label}`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : null}

        <div className="flex flex-1 min-w-0 w-full sm:w-auto items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept={accept}
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] px-3 text-xs font-semibold text-[#245C35] transition-colors hover:bg-[#EAF2E6] disabled:opacity-50 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Upload
          </button>
          <Input
            placeholder="Or paste image URL..."
            value={value.startsWith("data:") ? "" : value}
            onChange={(e) => onChange(e.target.value)}
            className="h-10 text-xs"
          />
        </div>
      </div>
      {helperText && <p className="text-[11px] text-[#69766B]">{helperText}</p>}
    </div>
  );
}
