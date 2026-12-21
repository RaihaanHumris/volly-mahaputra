"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  Calendar,
  FileDown,
  Info,
  Mail,
  MapPin,
  Phone,
  Radio,
  Trophy,
  Users,
} from "lucide-react";
import type { MatchSummary, PublicPortalData } from "@/lib/queries";
import { BrandLogo } from "./BrandLogo";
import { JerseyBadge, LiveBadge, PotmBadge, StatusBadge } from "./StatusBadges";

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function PublicPortal({ initialData }: { initialData: PublicPortalData }) {
  const [data, setData] = useState<PublicPortalData>(initialData);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | undefined>(
    initialData.tournament?.id
  );
  const [activePool, setActivePool] = useState<string>(initialData.pools[0]?.name ?? "Pool A");
  const [scheduleFilter, setScheduleFilter] = useState<string>("all");
  const [mvpTab, setMvpTab] = useState<"mvp" | "scorer">("mvp");

  useEffect(() => {
    if (!data.dbConfigured) return;
    const timer = setInterval(async () => {
      try {
        const qs = selectedTournamentId ? `?tournamentId=${encodeURIComponent(selectedTournamentId)}` : "";
        const res = await fetch(`/api/public/overview${qs}`, { cache: "no-store" });
        if (res.ok) {
          const fresh: PublicPortalData = await res.json();
          setData(fresh);
        }
      } catch {
        // ignore transient network blip
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [data.dbConfigured, selectedTournamentId]);

  async function switchTournament(tournamentId: string) {
    setSelectedTournamentId(tournamentId);
    const url = new URL(window.location.href);
    url.searchParams.set("t", tournamentId);
    window.history.replaceState({}, "", url.toString());
    const res = await fetch(`/api/public/overview?tournamentId=${encodeURIComponent(tournamentId)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const fresh: PublicPortalData = await res.json();
      setData(fresh);
      setActivePool(fresh.pools[0]?.name ?? "Pool A");
    }
  }

  const liveMatches = data.matches.filter((m) => m.status === "live");
  const poolMatches = data.matches.filter((m) => m.phase === "pool");
  const knockoutMatches = data.matches.filter((m) => m.phase !== "pool");
  const finishedCount = data.matches.filter((m) => m.status === "finished").length;
  const selectedPool = data.pools.find((p) => p.name === activePool) ?? data.pools[0];

  const filteredSchedule = poolMatches.filter((m) => {
    if (scheduleFilter === "all") return true;
    if (scheduleFilter === "live" || scheduleFilter === "scheduled" || scheduleFilter === "finished") {
      return m.status === scheduleFilter;
    }
    return m.poolName === scheduleFilter;
  });

  const activeRanking = mvpTab === "mvp" ? data.mvpLeaderboard : data.topScorers;

  return (
    <main className="bg-mahaputra-grid">
      {/* Announcement */}
      {data.content.announcement && (
        <div className="border-b border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-center text-xs font-semibold text-[#1D4ED8] sm:text-sm">
          {data.content.announcement}
        </div>
      )}

      {/* Database setup banner if DATABASE_URL is not configured yet */}
      {!data.dbConfigured && (
        <div className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6">
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#B45309]">
            <p className="font-semibold">Database Neon PostgreSQL belum terhubung</p>
            <p className="mt-1">
              Salin <code className="rounded bg-white/80 px-1.5 py-0.5">.env.example</code> menjadi{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5">.env.local</code>, isi{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5">DATABASE_URL</code> dari Neon, lalu jalankan{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5">npm run db:schema &amp;&amp; npm run db:seed</code>.
            </p>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="mx-auto max-w-[1200px] px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-12">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#475569] shadow-2xs">
                <Radio className="h-3.5 w-3.5 text-[#1D4ED8]" strokeWidth={1.85} />
                {data.tournament
                  ? `${data.tournament.name} · Musim ${data.tournament.season}`
                  : "Musim Kompetisi 2026"}
                <span className="h-1 w-1 rounded-full bg-[#CBD5E1]" />
                <span className="font-bold text-[#15803D] uppercase">
                  {data.tournament?.status === "finished"
                    ? "Selesai"
                    : data.tournament?.status === "registration"
                    ? "Pendaftaran"
                    : data.tournament?.status === "draft"
                    ? "Draft"
                    : "Aktif"}
                </span>
              </div>

              {data.tournaments.length > 1 && (
                <select
                  aria-label="Pilih turnamen"
                  value={selectedTournamentId ?? data.tournament?.id ?? ""}
                  onChange={(e) => switchTournament(e.target.value)}
                  className="rounded-full border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-2xs outline-none focus:border-[#1D4ED8]"
                >
                  {data.tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.season})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <h1 className="font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#0F172A] sm:text-[48px]">
              {data.content.heroTitle}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#475569]">
              {data.content.heroSubtitle}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-[#1D4ED8]/20 hover:bg-[#1E40AF]"
              >
                Daftar Tim
                <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
              </Link>
              <Link
                href="#live"
                className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                Lihat Skor Live
              </Link>
              <Link
                href="#klasemen"
                className="inline-flex items-center gap-2 rounded-xl border border-transparent px-3 py-3 text-sm font-semibold text-[#475569] hover:text-[#1D4ED8]"
              >
                Cek Klasemen →
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-4 lg:grid-cols-2">
            <StatTile label="Tim Peserta" value={data.teamCount || 0} />
            <StatTile label="Pool" value={data.pools.length || 4} />
            <StatTile label="Laga Selesai" value={finishedCount} />
            <StatTile label="Sedang Live" value={liveMatches.length} highlight={liveMatches.length > 0} />
          </div>
        </div>
      </section>

      {/* Live Match Strip */}
      <section id="live" className="scroll-mt-20 mx-auto max-w-[1200px] px-4 pb-14 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
              Live Score
            </h2>
            {liveMatches.length > 0 && <LiveBadge />}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#64748B]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
            Sinkron otomatis tiap 1,5 detik
          </span>
        </div>

        {liveMatches.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {liveMatches.map((match) => (
              <LiveMatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : (
          <div className="card-mahaputra flex flex-col items-center justify-center p-10 text-center">
            <Radio className="h-7 w-7 text-[#94A3B8]" strokeWidth={1.75} />
            <p className="mt-2.5 text-sm font-semibold text-[#0F172A]">
              Belum ada pertandingan yang sedang berlangsung
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Cek jadwal pertandingan berikutnya atau tinjau hasil laga sebelumnya di bawah.
            </p>
          </div>
        )}
      </section>

      {/* Klasemen 4 Pool */}
      <section id="klasemen" className="scroll-mt-20 mx-auto max-w-[1200px] px-4 pb-16 sm:px-6">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
              Klasemen 4 Pool
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              2 tim teratas setiap pool (garis biru) otomatis lolos ke fase gugur.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            {(data.pools.length ? data.pools.map((p) => p.name) : ["Pool A", "Pool B", "Pool C", "Pool D"]).map(
              (name) => (
                <button
                  key={name}
                  onClick={() => setActivePool(name)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    activePool === name
                      ? "bg-[#1D4ED8] text-white shadow-xs"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  {name}
                </button>
              )
            )}
          </div>
        </div>

        <div className="card-mahaputra overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold uppercase tracking-[0.05em] text-[#475569]">
                  <th className="sticky left-0 z-10 w-14 bg-[#F8FAFC] px-4 py-3 text-center">Pos</th>
                  <th className="sticky left-14 z-10 min-w-[190px] bg-[#F8FAFC] px-4 py-3 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]">Tim</th>
                  <th className="px-3 py-3 text-center">Main</th>
                  <th className="px-3 py-3 text-center">M</th>
                  <th className="px-3 py-3 text-center">K</th>
                  <th className="px-3 py-3 text-center text-[#0F172A]">Nilai</th>
                  <th className="px-3 py-3 text-center">Set (M-K)</th>
                  <th className="px-3 py-3 text-center">Rasio Set</th>
                  <th className="px-3 py-3 text-center">Poin (M-K)</th>
                  <th className="px-4 py-3 text-center">Rasio Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {selectedPool && selectedPool.standings.length > 0 ? (
                  selectedPool.standings.map((row) => (
                    <tr key={row.teamId} className="group bg-white hover:bg-[#F8FAFC]">
                      <td
                        className={`sticky left-0 z-10 bg-white px-4 py-3.5 text-center font-bold tabular-nums group-hover:bg-[#F8FAFC] ${
                          row.qualified
                            ? "border-l-[3px] border-l-[#1D4ED8] text-[#1D4ED8]"
                            : "border-l-[3px] border-l-transparent text-[#475569]"
                        }`}
                      >
                        {row.rank}
                      </td>
                      <td className="sticky left-14 z-10 bg-white px-4 py-3.5 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)] group-hover:bg-[#F8FAFC]">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#F1F5F9] text-[10px] font-bold text-[#0F172A]">
                            {row.shortName}
                          </span>
                          <span className="truncate font-semibold text-[#0F172A]">{row.teamName}</span>
                          {row.qualified && (
                            <span className="hidden rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] sm:inline">
                              LOLOS
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-center tabular-nums text-[#475569]">{row.played}</td>
                      <td className="px-3 py-3.5 text-center font-semibold tabular-nums text-[#15803D]">{row.wins}</td>
                      <td className="px-3 py-3.5 text-center tabular-nums text-[#475569]">{row.losses}</td>
                      <td className="px-3 py-3.5 text-center font-extrabold tabular-nums text-[#0F172A]">{row.points}</td>
                      <td className="px-3 py-3.5 text-center tabular-nums text-[#475569]">
                        {row.setsWon}-{row.setsLost}
                      </td>
                      <td className="px-3 py-3.5 text-center font-semibold tabular-nums text-[#0F172A]">
                        {row.setRatioLabel}
                      </td>
                      <td className="px-3 py-3.5 text-center tabular-nums text-[#475569]">
                        {row.pointsWon}-{row.pointsLost}
                      </td>
                      <td className="px-4 py-3.5 text-center font-semibold tabular-nums text-[#0F172A]">
                        {row.pointRatioLabel}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-sm text-[#64748B]">
                      Klasemen {activePool} belum tersedia.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5 text-xs text-[#475569] md:flex md:flex-wrap md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <Info className="h-3.5 w-3.5 text-[#1D4ED8]" strokeWidth={1.75} />
                Tie-Breaker:
              </span>
              <span>1. Menang</span>
              <span>2. Nilai</span>
              <span>3. Rasio Set</span>
              <span>4. Rasio Poin</span>
              <span>5. Head-to-Head</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
              <span className="rounded bg-white px-2 py-0.5 border border-[#E2E8F0]">3-0 / 3-1 = <b>3 pt</b></span>
              <span className="rounded bg-white px-2 py-0.5 border border-[#E2E8F0]">3-2 = <b>2 pt</b></span>
              <span className="rounded bg-white px-2 py-0.5 border border-[#E2E8F0]">2-3 = <b>1 pt</b></span>
              <span className="rounded bg-white px-2 py-0.5 border border-[#E2E8F0]">0-3 / 1-3 / WO = <b>0 pt</b></span>
            </div>
          </div>
        </div>
      </section>

      {/* Schedule & Knockout Bracket */}
      <section id="jadwal" className="scroll-mt-20 mx-auto max-w-[1200px] px-4 pb-16 sm:px-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
              Jadwal &amp; Hasil Pertandingan
            </h2>
            <p className="mt-1 text-sm text-[#475569]">Klik kartu pertandingan untuk melihat rincian set dan starting line-up.</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: "Semua" },
              { id: "live", label: "Live" },
              { id: "scheduled", label: "Terjadwal" },
              { id: "finished", label: "Selesai" },
              ...data.pools.map((p) => ({ id: p.name, label: p.name })),
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setScheduleFilter(f.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  scheduleFilter === f.id
                    ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {filteredSchedule.length > 0 ? (
            filteredSchedule.map((m) => <MatchRowCard key={m.id} match={m} />)
          ) : (
            <div className="card-mahaputra col-span-full p-8 text-center text-sm text-[#64748B]">
              Belum ada jadwal pada filter ini.
            </div>
          )}
        </div>

        {/* Bagan Fase Gugur */}
        <div className="mt-10">
          <div className="mb-4 flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#1D4ED8]" strokeWidth={1.8} />
            <h3 className="font-display text-lg font-bold text-[#0F172A]">Bagan Fase Gugur (Knockout)</h3>
          </div>
          {knockoutMatches.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {knockoutMatches.map((m) => (
                <MatchRowCard key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <div className="card-mahaputra grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {["QF 1 · 1A vs 2B", "QF 2 · 1B vs 2A", "QF 3 · 1C vs 2D", "QF 4 · 1D vs 2C"].map((label) => (
                <div key={label} className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-center">
                  <p className="text-xs font-bold text-[#0F172A]">{label}</p>
                  <p className="mt-1 text-[11px] text-[#64748B]">Menunggu hasil akhir penyisihan</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* MVP & Top Scorer */}
      <section id="mvp" className="scroll-mt-20 mx-auto max-w-[1200px] px-4 pb-16 sm:px-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
              Pemain Terbaik (MVP &amp; Top Scorer)
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Indeks MVP = (POTM × 15) + (Total Poin × 1) + (Set Starter × 2).
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            <button
              onClick={() => setMvpTab("mvp")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold sm:text-sm ${
                mvpTab === "mvp" ? "bg-[#1D4ED8] text-white" : "text-[#475569]"
              }`}
            >
              Kandidat MVP
            </button>
            <button
              onClick={() => setMvpTab("scorer")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold sm:text-sm ${
                mvpTab === "scorer" ? "bg-[#1D4ED8] text-white" : "text-[#475569]"
              }`}
            >
              Top Scorer
            </button>
          </div>
        </div>

        <div className="card-mahaputra overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold uppercase tracking-[0.05em] text-[#475569]">
                  <th className="w-14 px-4 py-3 text-center">Rank</th>
                  <th className="px-4 py-3">Pemain</th>
                  <th className="px-3 py-3">Tim</th>
                  <th className="px-3 py-3 text-center">POTM</th>
                  <th className="px-3 py-3 text-center">Poin</th>
                  <th className="px-3 py-3 text-center">Set Starter</th>
                  <th className="px-4 py-3 text-right">Indeks MVP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {activeRanking.length > 0 ? (
                  activeRanking.slice(0, 10).map((row, idx) => (
                    <tr key={row.playerId} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 text-center font-bold tabular-nums text-[#475569]">
                        {idx === 0 ? (
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                            1
                          </span>
                        ) : (
                          idx + 1
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <JerseyBadge number={row.jerseyNumber} active={row.isOfficialMvp || idx === 0} />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#0F172A]">{row.playerName}</span>
                              {row.isOfficialMvp && <PotmBadge label="MVP RESMI" />}
                            </div>
                            <p className="text-xs text-[#64748B]">{row.position}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-medium text-[#475569]">{row.teamName}</td>
                      <td className="px-3 py-3 text-center font-semibold tabular-nums text-[#B45309]">
                        {row.potmCount}
                      </td>
                      <td className="px-3 py-3 text-center font-bold tabular-nums text-[#0F172A]">
                        {row.points}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-[#475569]">
                        {row.starterSets}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold tabular-nums text-[#1D4ED8]">
                        {row.mvpScore}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#64748B]">
                      Statistik pemain akan muncul setelah pertandingan dimulai.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Profil Volly Mahaputra */}
      <section id="profil" className="scroll-mt-20 border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
                {data.content.aboutTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#475569] sm:text-base">
                {data.content.aboutBody}
              </p>

              <div className="mt-6 space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#475569]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" strokeWidth={1.75} />
                  <div>
                    <p className="font-semibold text-[#0F172A]">{data.content.gorName}</p>
                    <p>{data.content.gorAddress}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#1D4ED8]" strokeWidth={1.75} />
                  <span>
                    {data.content.contactName} · {data.content.contactPhone}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#1D4ED8]" strokeWidth={1.75} />
                  <span>{data.content.contactEmail}</span>
                </div>
              </div>

              {data.tournament?.thbPdfUrl && (
                <a
                  href={data.tournament.thbPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <FileDown className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.75} />
                  Unduh THB Voli Indoor (PDF)
                </a>
              )}
            </div>

            <div className="lg:col-span-6">
              {data.content.mapsEmbedUrl ? (
                <div className="card-mahaputra relative z-0 isolate overflow-hidden">
                  <iframe
                    src={data.content.mapsEmbedUrl}
                    className="h-[280px] w-full border-0"
                    loading="lazy"
                    title="Lokasi GOR Volly Mahaputra"
                  />
                </div>
              ) : (
                <div className="card-mahaputra flex h-[280px] items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
                  Peta lokasi GOR belum diatur.
                </div>
              )}
            </div>
          </div>

          {/* Gallery */}
          {data.content.gallery.length > 0 && (
            <div className="mt-12">
              <h3 className="font-display mb-4 text-lg font-bold text-[#0F172A]">Dokumentasi &amp; Galeri</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.content.gallery.map((item, idx) => (
                  <div key={idx} className="card-mahaputra overflow-hidden">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt={item.title} className="h-44 w-full object-cover" />
                    ) : (
                      <div className="flex h-32 items-center justify-center border-b border-[#E2E8F0] bg-[#EFF6FF]/60 bg-mahaputra-grid">
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-xs border border-[#DBEAFE]">
                          <Award className="h-6 w-6 text-[#1D4ED8]" strokeWidth={1.65} />
                        </span>
                      </div>
                    )}
                    <div className="p-4">
                      <p className="font-semibold text-[#0F172A]">{item.title}</p>
                      {item.caption && <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{item.caption}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sponsors */}
          {data.content.sponsors.length > 0 && (
            <div className="mt-12 border-t border-[#E2E8F0] pt-8">
              <p className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                Didukung Oleh Sponsor Resmi
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {data.content.sponsors.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-4 text-center"
                  >
                    <p className="text-sm font-bold text-[#0F172A]">{s.name}</p>
                    {s.tier && <p className="mt-0.5 text-[11px] font-medium text-[#64748B]">Sponsor {s.tier}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#64748B] sm:flex-row sm:px-6">
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-4">
            <BrandLogo size="sm" showSubtitle={false} />
            <span>© 2026 Maha Putra Ende · Flores, NTT · Regulasi THB Voli Indoor Revisi</span>
          </div>
          <div className="flex items-center gap-4 font-medium">
            <Link href="/login" className="hover:text-[#0F172A]">Login Official / Wasit / Admin</Link>
            <Link href="/register" className="hover:text-[#0F172A]">Pendaftaran Tim</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

function StatTile({ label, value, highlight = false }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="card-mahaputra p-4 text-center">
      <p
        className={`font-display text-2xl font-extrabold tabular-nums sm:text-3xl ${
          highlight ? "text-[#DC2626]" : "text-[#0F172A]"
        }`}
      >
        {value}
      </p>
      <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#64748B]">{label}</p>
    </div>
  );
}

function LiveMatchCard({ match }: { match: MatchSummary }) {
  return (
    <Link href={`/matches/${match.id}`} className="card-mahaputra block p-5">
      <div className="flex items-center justify-between gap-2">
        <LiveBadge setNumber={match.currentSetNumber} />
        <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
          {match.poolName ?? match.matchLabel} · {match.court}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#0F172A]">{match.homeTeamName}</p>
            <p className="text-xs text-[#64748B]">Set menang: {match.homeSets}</p>
          </div>
          <span className="font-display text-3xl font-extrabold tabular-nums text-[#0F172A]">
            {match.currentHomePoints}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#0F172A]">{match.awayTeamName}</p>
            <p className="text-xs text-[#64748B]">Set menang: {match.awaySets}</p>
          </div>
          <span className="font-display text-3xl font-extrabold tabular-nums text-[#0F172A]">
            {match.currentAwayPoints}
          </span>
        </div>
      </div>

      {match.sets.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {match.sets.map((s) => (
            <span
              key={s.setNumber}
              className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#475569]"
            >
              S{s.setNumber}: {s.homePoints}-{s.awayPoints}
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs font-semibold text-[#1D4ED8]">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
          Lihat Line-up &amp; Detail Skor
        </span>
        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
      </div>
    </Link>
  );
}

function MatchRowCard({ match }: { match: MatchSummary }) {
  const setString = match.sets.map((s) => `${s.homePoints}-${s.awayPoints}`).join(", ");
  return (
    <Link href={`/matches/${match.id}`} className="card-mahaputra block p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
          <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
          {match.matchLabel ?? match.poolName ?? match.phase} · {match.court}
        </span>
        <StatusBadge status={match.status} isWo={match.isWo} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p
            className={`truncate text-sm ${
              match.homeSets > match.awaySets && match.status === "finished"
                ? "font-bold text-[#0F172A]"
                : "font-medium text-[#334155]"
            }`}
          >
            {match.homeTeamName}
          </p>
          <p
            className={`truncate text-sm ${
              match.awaySets > match.homeSets && match.status === "finished"
                ? "font-bold text-[#0F172A]"
                : "font-medium text-[#334155]"
            }`}
          >
            {match.awayTeamName}
          </p>
        </div>

        <div className="space-y-1 text-right font-display text-base font-extrabold tabular-nums text-[#0F172A]">
          <p>{match.status === "scheduled" ? "-" : match.homeSets}</p>
          <p>{match.status === "scheduled" ? "-" : match.awaySets}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5 text-xs text-[#64748B]">
        <span className="tabular-nums">{setString || formatTime(match.scheduledAt)}</span>
        {match.potmPlayerName && <PotmBadge label={`POTM: ${match.potmPlayerName}`} />}
      </div>
    </Link>
  );
}
