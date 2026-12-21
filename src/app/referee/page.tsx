"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, CheckCircle2, ClipboardCheck, Radio, Shield } from "lucide-react";
import { DashboardShell, KpiCard, type NavItem } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadges";

interface RefMatch {
  id: string;
  tournamentName: string;
  tournamentSeason: string;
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
  const [filter, setFilter] = useState<"all" | "live" | "scheduled" | "finished">("all");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/referee/matches", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Gagal memuat daftar tugas wasit.");
      else {
        setMatches(json.matches ?? []);
        setError(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const liveCount = matches.filter((m) => m.status === "live").length;
  const scheduledCount = matches.filter((m) => m.status === "scheduled").length;
  const finishedCount = matches.filter((m) => m.status === "finished").length;

  const filtered = useMemo(
    () => matches.filter((m) => (filter === "all" ? true : m.status === filter)),
    [matches, filter]
  );

  const navItems: NavItem[] = [
    { id: "all", label: "Semua Tugas", icon: ClipboardCheck, badge: matches.length },
    { id: "live", label: "Sedang Live", icon: Radio, badge: liveCount || undefined },
    { id: "scheduled", label: "Terjadwal", icon: Calendar, badge: scheduledCount || undefined },
    { id: "finished", label: "Selesai", icon: CheckCircle2, badge: finishedCount || undefined },
  ];

  return (
    <DashboardShell
      roleLabel="Wasit / Scorer"
      title="Dashboard Tugas Wasit"
      subtitle="Hanya menampilkan pertandingan yang ditugaskan kepada akun Anda"
      navItems={navItems}
      activeId={filter}
      onSelect={(id) => setFilter(id as typeof filter)}
      onRefresh={load}
      refreshing={loading}
    >
      {error && (
        <div className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
          {error}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Tugas" value={matches.length} icon={ClipboardCheck} tone="brand" />
        <KpiCard label="Sedang Live" value={liveCount} icon={Radio} tone={liveCount > 0 ? "live" : "default"} />
        <KpiCard label="Menunggu Mulai" value={scheduledCount} icon={Calendar} tone="amber" />
        <KpiCard label="Selesai" value={finishedCount} icon={CheckCircle2} tone="win" />
      </div>

      {loading && matches.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-[#E2E8F0]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          <Shield className="mx-auto h-7 w-7 text-[#94A3B8]" strokeWidth={1.5} />
          <p className="mt-2 font-semibold text-[#0F172A]">Tidak ada pertandingan pada filter ini</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((m) => (
            <Link
              key={m.id}
              href={`/referee/match/${m.id}`}
              className="block rounded-xl border border-[#E2E8F0] bg-white p-5 transition hover:border-[#1D4ED8] hover:shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {m.tournamentName} · {m.matchLabel ?? m.poolName} · {m.court}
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

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3 text-xs">
                <div className="flex items-center gap-3 text-[#475569]">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <CheckCircle2 className={`h-3.5 w-3.5 ${m.homeStarters >= 6 ? "text-[#15803D]" : "text-[#94A3B8]"}`} />
                    Home {m.homeStarters}/6
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <CheckCircle2 className={`h-3.5 w-3.5 ${m.awayStarters >= 6 ? "text-[#15803D]" : "text-[#94A3B8]"}`} />
                    Away {m.awayStarters}/6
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
    </DashboardShell>
  );
}
