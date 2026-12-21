"use client";

import { Star } from "lucide-react";

export function LiveBadge({ setNumber }: { setNumber?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#DC2626]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626] animate-pulse" />
      {setNumber ? `LIVE · SET ${setNumber}` : "LIVE"}
    </span>
  );
}

export function StatusBadge({
  status,
  isWo,
}: {
  status: "scheduled" | "live" | "finished" | "pending" | "verified" | "rejected";
  isWo?: boolean;
}) {
  if (isWo) {
    return (
      <span className="inline-flex items-center rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#B45309]">
        WO
      </span>
    );
  }
  switch (status) {
    case "live":
      return <LiveBadge />;
    case "finished":
    case "verified":
      return (
        <span className="inline-flex items-center rounded-full bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#15803D]">
          {status === "verified" ? "Terverifikasi" : "Selesai"}
        </span>
      );
    case "pending":
      return (
        <span className="inline-flex items-center rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#B45309]">
          Menunggu
        </span>
      );
    case "rejected":
      return (
        <span className="inline-flex items-center rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#DC2626]">
          Ditolak
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#475569]">
          Terjadwal
        </span>
      );
  }
}

export function PotmBadge({ label = "POTM" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
      <Star className="h-3 w-3" strokeWidth={1.75} />
      {label}
    </span>
  );
}

export function JerseyBadge({ number, active = false }: { number: number; active?: boolean }) {
  return (
    <span
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-xs font-bold tabular-nums ${
        active ? "bg-[#1D4ED8] text-white" : "bg-[#F1F5F9] text-[#0F172A]"
      }`}
    >
      #{String(number).padStart(2, "0")}
    </span>
  );
}
