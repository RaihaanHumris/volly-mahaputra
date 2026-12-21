"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Upload, X } from "lucide-react";

export function FileUploadField({
  label,
  value,
  onChange,
  accept = "image/png,image/jpeg,image/webp",
  placeholder = "https://... atau upload file",
  isPdf = false,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  accept?: string;
  placeholder?: string;
  isPdf?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Gagal mengunggah file.");
        return;
      }
      onChange(json.url as string);
    } catch {
      setError("Gagal mengunggah file. Periksa koneksi internet.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold uppercase text-[#475569]">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#1D4ED8]"
        />
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={(e) => handleFile(e.target.files?.[0])}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#1D4ED8] bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] disabled:opacity-60"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {uploading ? "Upload..." : "Upload"}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] px-2 text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
            aria-label="Hapus file"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

      {value && !error && (
        <div className="flex items-center gap-2 pt-0.5 text-xs text-[#475569]">
          {isPdf || value.toLowerCase().includes(".pdf") ? (
            <a
              href={value}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
            >
              <FileText className="h-3.5 w-3.5" />
              Lihat file PDF terunggah
            </a>
          ) : (
            <a href={value} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:underline">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt={label} className="h-9 w-9 rounded-md border border-[#E2E8F0] object-cover" />
              <span className="text-[#15803D] font-semibold">Terunggah · Klik untuk pratinjau</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
