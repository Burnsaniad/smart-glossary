"use client";

import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateProductImage(file: File): string | undefined {
  if (!allowedImageTypes.has(file.type)) {
    return "Choose a JPEG, PNG, or WebP image.";
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return "Image must be 2 MB or smaller.";
  }
  return undefined;
}

interface ProductImageInputProps {
  id: string;
  file: File | null;
  currentImageUrl?: string | null;
  error?: string;
  disabled?: boolean;
  onFileChange: (file: File | null) => void;
}

export function ProductImageInput({
  id,
  file,
  currentImageUrl,
  error,
  disabled = false,
  onFileChange,
}: ProductImageInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ file: File; url: string }>();

  useEffect(() => {
    if (!file) {
      return;
    }

    const reader = new FileReader();
    let isCurrent = true;
    reader.addEventListener("load", () => {
      if (isCurrent && typeof reader.result === "string") {
        setPreview({ file, url: reader.result });
      }
    });
    reader.readAsDataURL(file);
    return () => {
      isCurrent = false;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [file]);

  const previewUrl = file && preview?.file === file ? preview.url : undefined;
  const imageUrl = previewUrl ?? currentImageUrl;

  return (
    <div className="grid gap-2 text-sm font-semibold text-slate-700">
      <label htmlFor={id}>Product image (optional)</label>
      {imageUrl ? (
        <>
          <div className="relative aspect-[4/3] w-full max-w-md overflow-hidden rounded-2xl border border-emerald-100 bg-slate-50 shadow-sm">
            <Image
              src={imageUrl}
              alt={file ? `Preview of ${file.name}` : "Current product image"}
              width={640}
              height={480}
              unoptimized
              className="h-full w-full object-contain"
            />
            {file && (
              <button
                type="button"
                disabled={disabled}
                aria-label="Remove selected image"
                onClick={() => {
                  onFileChange(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-white/95 text-rose-700 shadow-md transition hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:opacity-50"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>
          <div className="flex min-w-0 max-w-md items-center justify-between gap-3">
            <p className="min-w-0 truncate text-xs font-normal text-slate-600">
              {file?.name ?? "Current product image"}
            </p>
            <Button
              type="button"
              variant="secondary"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="min-h-9 shrink-0 px-3 py-1.5 text-xs"
            >
              Change image
            </Button>
          </div>
        </>
      ) : (
        <div className="grid max-w-md justify-items-center gap-2 rounded-2xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/80 px-4 py-5 text-center shadow-sm">
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
            <ImagePlus aria-hidden="true" className="size-5" />
          </span>
          <span className="text-sm font-semibold text-slate-800">
            Upload Product Image
          </span>
          <span className="text-xs font-normal text-slate-500">
            PNG, JPG or WEBP · up to 2 MB
          </span>
          <Button
            type="button"
            variant="secondary"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="min-h-9 px-3 py-1.5 text-xs"
          >
            Browse Image
          </Button>
        </div>
      )}
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        disabled={disabled}
        onChange={(event) => {
          onFileChange(event.currentTarget.files?.[0] ?? null);
          event.currentTarget.value = "";
        }}
        className="sr-only"
      />
      {error && (
        <p
          id={`${id}-error`}
          className="text-sm font-medium text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
