"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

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
  const [preview, setPreview] = useState<{ file: File; url: string }>();

  useEffect(() => {
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") {
        setPreview({ file, url: reader.result });
      }
    });
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);

  const previewUrl = file && preview?.file === file ? preview.url : undefined;
  const imageUrl = previewUrl ?? currentImageUrl;

  return (
    <div className="grid gap-2 text-sm font-semibold text-slate-700">
      <label htmlFor={id}>Product image (optional)</label>
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={file ? `Preview of ${file.name}` : "Current product image"}
          width={640}
          height={360}
          unoptimized
          className="h-36 w-full rounded-xl border border-emerald-100 bg-white object-cover"
        />
      ) : (
        <div
          className="flex h-36 items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/60 text-sm font-medium text-slate-500"
          aria-label="No product image selected"
        >
          No image selected
        </div>
      )}
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        disabled={disabled}
        onChange={(event) => {
          onFileChange(event.currentTarget.files?.[0] ?? null);
        }}
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-2 file:font-semibold file:text-emerald-900 hover:file:bg-emerald-200"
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
      {file && (
        <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
          <span className="truncate">{file.name}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onFileChange(null)}
            className="shrink-0 rounded font-semibold text-emerald-800 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Remove image
          </button>
        </div>
      )}
      <p className="text-xs font-normal text-slate-500">
        JPEG, PNG, or WebP; maximum 2 MB.
      </p>
    </div>
  );
}
