"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Calendar, CheckCircle2, ClipboardCheck, Shield } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadges";

interface RefMatch {
  id: string;
  matchLabel: string | null;
  poolName: string | null;
  court: string;
  scheduledAt: string;
  status: "scheduled" | "live" | "finished";
  homeName: string;
  awayName: string;
  homeSets: number;
  awaySets: number;
  isWo: boolean;
  potmSet: boolean;
  homeStarters: number;
  awayStarters: number;
}

export default function RefereeDashboardPage() {
  const [matches, setMatches] = useState<RefMatch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/referee/matches", { cache: "no-store" });
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const json = await res.json();
        if (!res.ok) setError(json.error ?? "Gagal memuat daftar tugas wasit.");
        else setMatches(json.matches ?? []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <main className="bg-mahaputra-grid min-h-screen pb-16">
      <div className="mx-auto max-w-[960px] px-4 pt-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
              <ClipboardCheck className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">Panel Wasit / Scorer</h1>
              <p className="text-xs text-[#64748B]">Menampilkan khusus laga yang ditugaskan kepada akun Anda</p>
            </div>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A]"
          >
            Beranda Publik
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-[#E2E8F0]" />
            ))}
          </div>
        ) : matches.length === 0 ? (
          <div className="card-mahaputra p-10 text-center text-sm text-[#64748B]">
            <Shield className="mx-auto h-7 w-7 text-[#94A3B8]" strokeWidth={1.5} />
            <p className="mt-2 font-semibold text-[#0F172A]">Belum ada tugas pertandingan</p>
            <p className="mt-1">Admin panitia akan menugaskan laga kepada akun wasit Anda.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {matches.map((m) => (
              <Link key={m.id} href={`/referee/match/${m.id}`} className="card-mahaputra block p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                    <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {m.matchLabel ?? m.poolName} · {m.court}
                  </span>
                  <StatusBadge status={m.status} isWo={m.isWo} />
                </div>

                <div className="mt-3 flex items-center justify-between gap-4">
                  <p className="font-display text-base font-bold text-[#0F172A]">
                    {m.homeName} <span className="text-[#94A3B8]">vs</span> {m.awayName}
                  </p>
                  <p className="font-display text-xl font-extrabold tabular-nums text-[#0F172A]">
                    {m.homeSets} - {m.awaySets}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5 text-xs">
                  <div className="flex items-center gap-3 text-[#475569]">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${m.homeStarters >= 6 ? "text-[#15803D]" : "text-[#94A3B8]"}`}
                      />
                      Starter Home: {m.homeStarters}/6
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${m.awayStarters >= 6 ? "text-[#15803D]" : "text-[#94A3B8]"}`}
                      />
                      Starter Away: {m.awayStarters}/6
                    </span>
                  </div>
                  <span className="font-semibold text-[#1D4ED8]">
                    {m.status === "live"
                      ? "Lanjutkan Scoring →"
                      : m.status === "finished"
                      ? "Lihat Ringkasan →"
                      : "Buka Panel Scoring →"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
