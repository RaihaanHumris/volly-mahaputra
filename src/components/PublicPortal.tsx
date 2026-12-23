"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  Calendar,
  Clock,
  FileDown,
  Info,
  Mail,
  MapPin,
  Phone,
  Radio,
  Search,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type { MatchSummary, PublicPortalData } from "@/lib/queries";
import { BrandLogo } from "./BrandLogo";
import { KnockoutBracket } from "./KnockoutBracket";
import { JerseyBadge, LiveBadge, PotmBadge, StatusBadge } from "./StatusBadges";

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDateHeading(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

function formatDateKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function formatSyncTime(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

const GALLERY_FALLBACK_STYLES = [
  { bg: "bg-[#EFF6FF]", border: "border-[#DBEAFE]", iconColor: "text-[#1D4ED8]", Icon: Award },
  { bg: "bg-[#F0FDF4]", border: "border-[#BBF7D0]", iconColor: "text-[#15803D]", Icon: Trophy },
  { bg: "bg-[#FFFBEB]", border: "border-[#FDE68A]", iconColor: "text-[#B45309]", Icon: Users },
] as const;

const INITIAL_SCHEDULE_LIMIT = 8;

export function PublicPortal({ initialData }: { initialData: PublicPortalData }) {
  const [data, setData] = useState<PublicPortalData>(initialData);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | undefined>(
    initialData.tournament?.id
  );
  const [activePool, setActivePool] = useState<string>(initialData.pools[0]?.name ?? "Pool A");
  const [scheduleFilter, setScheduleFilter] = useState<string>("all");
  const [scheduleSearch, setScheduleSearch] = useState<string>("");
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [mvpTab, setMvpTab] = useState<"mvp" | "scorer">("mvp");
  const [showAllPlayers, setShowAllPlayers] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const hasLiveMatch = useMemo(
    () => data.matches.some((m) => m.status === "live"),
    [data.matches]
  );

  const fetchLatest = useCallback(async (tournamentId?: string) => {
    try {
      const qs = tournamentId ? `?tournamentId=${encodeURIComponent(tournamentId)}` : "";
      const res = await fetch(`/api/public/overview${qs}`, { cache: "no-store" });
      if (res.ok) {
        const fresh: PublicPortalData = await res.json();
        setData(fresh);
        setLastUpdated(formatSyncTime(new Date()));
      }
    } catch {
      // ignore transient network blip
    }
  }, []);

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      setLastUpdated(formatSyncTime(new Date()));
    }
  }, []);

  // Smart polling: 1.5s when a match is live, 20s when idle, paused when tab is hidden
  useEffect(() => {
    if (!data.dbConfigured) return;

    const intervalMs = hasLiveMatch ? 1500 : 20000;
    let timer: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (timer) clearInterval(timer);
      if (document.visibilityState !== "visible") return;
      timer = setInterval(() => {
        void fetchLatest(selectedTournamentId);
      }, intervalMs);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchLatest(selectedTournamentId);
        startPolling();
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [data.dbConfigured, selectedTournamentId, hasLiveMatch, fetchLatest]);

  async function switchTournament(tournamentId: string) {
    setSelectedTournamentId(tournamentId);
    setScheduleFilter("all");
    setScheduleSearch("");
    setShowAllMatches(false);
    setShowAllPlayers(false);

    const url = new URL(window.location.href);
    url.searchParams.set("t", tournamentId);
    window.history.replaceState({}, "", url.toString());

    try {
      const res = await fetch(
        `/api/public/overview?tournamentId=${encodeURIComponent(tournamentId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const fresh: PublicPortalData = await res.json();
        setData(fresh);
        setActivePool(fresh.pools[0]?.name ?? "Pool A");
        setLastUpdated(formatSyncTime(new Date()));
      }
    } catch {
      // ignore transient network blip
    }
  }

  const liveMatches = useMemo(
    () => data.matches.filter((m) => m.status === "live"),
    [data.matches]
  );

  const upcomingMatches = useMemo(
    () =>
      data.matches
        .filter((m) => m.status === "scheduled")
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()),
    [data.matches]
  );

  const recentFinishedMatches = useMemo(
    () =>
      data.matches
        .filter((m) => m.status === "finished")
        .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime()),
    [data.matches]
  );

  const featuredMatch = liveMatches[0] ?? upcomingMatches[0] ?? recentFinishedMatches[0] ?? null;

  const poolMatches = useMemo(
    () => data.matches.filter((m) => m.phase === "pool"),
    [data.matches]
  );

  const knockoutMatches = useMemo(
    () => data.matches.filter((m) => m.phase !== "pool"),
    [data.matches]
  );

  const finishedCount = recentFinishedMatches.length;
  const selectedPool = data.pools.find((p) => p.name === activePool) ?? data.pools[0];

  const normalizedSearch = scheduleSearch.trim().toLowerCase();
  const filteredSchedule = useMemo(() => {
    return poolMatches.filter((m) => {
      const matchesFilter =
        scheduleFilter === "all"
          ? true
          : scheduleFilter === "live" ||
            scheduleFilter === "scheduled" ||
            scheduleFilter === "finished"
          ? m.status === scheduleFilter
          : m.poolName === scheduleFilter;
      if (!matchesFilter) return false;
      if (!normalizedSearch) return true;
      return (
        m.homeTeamName.toLowerCase().includes(normalizedSearch) ||
        m.awayTeamName.toLowerCase().includes(normalizedSearch) ||
        m.homeShortName.toLowerCase().includes(normalizedSearch) ||
        m.awayShortName.toLowerCase().includes(normalizedSearch) ||
        m.court.toLowerCase().includes(normalizedSearch) ||
        (m.poolName ?? "").toLowerCase().includes(normalizedSearch) ||
        (m.matchLabel ?? "").toLowerCase().includes(normalizedSearch)
      );
    });
  }, [poolMatches, scheduleFilter, normalizedSearch]);

  const visibleSchedule = showAllMatches
    ? filteredSchedule
    : filteredSchedule.slice(0, INITIAL_SCHEDULE_LIMIT);

  const groupedSchedule = useMemo(() => {
    const groups: Array<{ dateKey: string; label: string; matches: MatchSummary[] }> = [];
    const byKey = new Map<string, MatchSummary[]>();
    for (const m of visibleSchedule) {
      const key = formatDateKey(m.scheduledAt);
      const bucket = byKey.get(key);
      if (bucket) {
        bucket.push(m);
      } else {
        const list = [m];
        byKey.set(key, list);
        groups.push({ dateKey: key, label: formatDateHeading(m.scheduledAt), matches: list });
      }
    }
    return groups;
  }, [visibleSchedule]);

  const activeRanking = mvpTab === "mvp" ? data.mvpLeaderboard : data.topScorers;
  const visibleRanking = showAllPlayers ? activeRanking : activeRanking.slice(0, 10);

  const galleryHasImages = data.content.gallery.some((item) => Boolean(item.imageUrl));
  const tournamentStatus = data.tournament?.status ?? "active";
  const isRegistration = tournamentStatus === "registration" || tournamentStatus === "draft";
  const isFinished = tournamentStatus === "finished";

  return (
    <main className="bg-white">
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

      {/* Hero Section (grid background faded to white, exclusively in hero) */}
      <section className="bg-mahaputra-hero border-b border-[#E2E8F0]">
        <div className="relative z-10 mx-auto max-w-[1200px] px-4 pt-12 pb-12 sm:px-6 sm:pt-16 sm:pb-14">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#475569] shadow-2xs">
                  <Radio className="h-3.5 w-3.5 text-[#1D4ED8]" strokeWidth={1.85} />
                  {data.tournament
                    ? `${data.tournament.name} · Musim ${data.tournament.season}`
                    : "Musim Kompetisi 2026"}
                  <span className="h-1 w-1 rounded-full bg-[#CBD5E1]" />
                  <span
                    className={`font-bold uppercase ${
                      isFinished ? "text-[#475569]" : "text-[#15803D]"
                    }`}
                  >
                    {tournamentStatus === "finished"
                      ? "Selesai"
                      : tournamentStatus === "registration"
                      ? "Pendaftaran"
                      : tournamentStatus === "draft"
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

              <h1 className="font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#0F172A] sm:text-[46px]">
                {data.content.heroTitle}
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#475569]">
                {data.content.heroSubtitle}
              </p>

              {/* Contextual CTAs based on tournament status */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                {isRegistration ? (
                  <>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-[#1D4ED8]/20 hover:bg-[#1E40AF]"
                    >
                      Daftar Tim
                      <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
                    </Link>
                    <Link
                      href="#jadwal"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      Lihat Jadwal
                    </Link>
                  </>
                ) : isFinished ? (
                  <>
                    <Link
                      href="#klasemen"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-[#1D4ED8]/20 hover:bg-[#1E40AF]"
                    >
                      Lihat Klasemen Akhir
                      <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
                    </Link>
                    <Link
                      href="#mvp"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      Peringkat MVP
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="#live"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-[#1D4ED8]/20 hover:bg-[#1E40AF]"
                    >
                      {liveMatches.length > 0 ? "Pantau Skor Live" : "Lihat Pertandingan"}
                      <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
                    </Link>
                    <Link
                      href="#klasemen"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      Cek Klasemen
                    </Link>
                  </>
                )}
                <Link
                  href="#jadwal"
                  className="inline-flex items-center gap-1 rounded-xl border border-transparent px-3 py-3 text-sm font-semibold text-[#475569] hover:text-[#1D4ED8]"
                >
                  Bagan Knockout →
                </Link>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-5">
              {featuredMatch && <HeroFeaturedMatchCard match={featuredMatch} />}
              <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
                <StatTile label="Tim" value={data.teamCount || 0} />
                <StatTile label="Pool" value={data.pools.length || 4} />
                <StatTile label="Selesai" value={finishedCount} />
                <StatTile
                  label="Live"
                  value={liveMatches.length}
                  highlight={liveMatches.length > 0}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Match Strip (white) */}
      <section id="live" className="scroll-mt-20 bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
                {liveMatches.length > 0
                  ? "Live Score"
                  : upcomingMatches.length > 0
                  ? "Pertandingan Berikutnya"
                  : recentFinishedMatches.length > 0
                  ? "Hasil Terakhir"
                  : "Live Score"}
              </h2>
              {liveMatches.length > 0 && <LiveBadge />}
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#475569]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    hasLiveMatch ? "bg-[#DC2626] animate-pulse" : "bg-[#15803D]"
                  }`}
                />
                {lastUpdated ? `Diperbarui ${lastUpdated}` : hasLiveMatch ? "Sinkron live" : "Siaga"}
                <span className="hidden text-[#64748B] sm:inline">
                  · {hasLiveMatch ? "tiap 1,5 dtk" : "tiap 20 dtk"}
                </span>
              </span>
            </div>
          </div>

          {liveMatches.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {liveMatches.map((match) => (
                <LiveMatchCard key={match.id} match={match} />
              ))}
            </div>
          ) : upcomingMatches.length > 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-[#64748B]">
                Belum ada laga yang sedang berlangsung saat ini. Berikut jadwal terdekat yang akan dimulai:
              </p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {upcomingMatches.slice(0, 3).map((match) => (
                  <MatchRowCard key={match.id} match={match} />
                ))}
              </div>
            </div>
          ) : recentFinishedMatches.length > 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-[#64748B]">
                Semua pertandingan terjadwal telah selesai. Berikut hasil laga terbaru:
              </p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {recentFinishedMatches.slice(0, 3).map((match) => (
                  <MatchRowCard key={match.id} match={match} />
                ))}
              </div>
            </div>
          ) : (
            <div className="card-mahaputra flex flex-col items-center justify-center bg-[#F8FAFC] p-10 text-center">
              <Radio className="h-7 w-7 text-[#64748B]" strokeWidth={1.75} />
              <p className="mt-2.5 text-sm font-semibold text-[#0F172A]">
                Belum ada pertandingan pada turnamen ini
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Jadwal dan skor langsung akan muncul otomatis setelah panitia menerbitkan jadwal.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Klasemen 4 Pool (surface tint) */}
      <section id="klasemen" className="scroll-mt-20 border-y border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-16">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
                Klasemen 4 Pool
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                2 tim teratas setiap pool (garis biru) otomatis lolos ke fase gugur.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Pilih pool klasemen"
              className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1"
            >
              {(data.pools.length
                ? data.pools.map((p) => p.name)
                : ["Pool A", "Pool B", "Pool C", "Pool D"]
              ).map((name) => {
                const isSelected = activePool === name;
                return (
                  <button
                    key={name}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    onClick={() => setActivePool(name)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                      isSelected
                        ? "bg-[#1D4ED8] text-white shadow-xs"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card-mahaputra overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold uppercase tracking-[0.05em] text-[#475569]">
                    <th className="sticky left-0 z-10 w-14 bg-[#F8FAFC] px-4 py-3 text-center">Pos</th>
                    <th className="sticky left-14 z-10 min-w-[200px] bg-[#F8FAFC] px-4 py-3 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                      Tim
                    </th>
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
                            <TeamAvatar shortName={row.shortName} logoUrl={row.logoUrl} />
                            <span className="truncate font-semibold text-[#0F172A]">{row.teamName}</span>
                            {row.qualified && (
                              <span className="hidden rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] sm:inline">
                                LOLOS
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-center tabular-nums text-[#475569]">{row.played}</td>
                        <td className="px-3 py-3.5 text-center font-semibold tabular-nums text-[#15803D]">
                          {row.wins}
                        </td>
                        <td className="px-3 py-3.5 text-center tabular-nums text-[#475569]">{row.losses}</td>
                        <td className="px-3 py-3.5 text-center font-extrabold tabular-nums text-[#0F172A]">
                          {row.points}
                        </td>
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
                <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5">
                  3-0 / 3-1 = <b>3 pt</b>
                </span>
                <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5">
                  3-2 = <b>2 pt</b>
                </span>
                <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5">
                  2-3 = <b>1 pt</b>
                </span>
                <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5">
                  0-3 / 1-3 / WO = <b>0 pt</b>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Schedule & Knockout Bracket (white) */}
      <section id="jadwal" className="scroll-mt-20 bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-16">
          <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
                Jadwal &amp; Hasil Pertandingan
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Klik kartu pertandingan untuk melihat rincian set dan starting line-up.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={1.85}
                />
                <input
                  type="search"
                  value={scheduleSearch}
                  onChange={(e) => {
                    setScheduleSearch(e.target.value);
                    setShowAllMatches(false);
                  }}
                  placeholder="Cari tim atau lapangan..."
                  aria-label="Cari jadwal berdasarkan nama tim atau lapangan"
                  className="w-full rounded-full border border-[#CBD5E1] bg-white py-1.5 pl-8 pr-8 text-xs text-[#0F172A] placeholder:text-[#64748B] outline-none focus:border-[#1D4ED8] sm:w-52"
                />
                {scheduleSearch && (
                  <button
                    type="button"
                    onClick={() => setScheduleSearch("")}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter jadwal">
                {[
                  { id: "all", label: "Semua" },
                  { id: "live", label: "Live" },
                  { id: "scheduled", label: "Terjadwal" },
                  { id: "finished", label: "Selesai" },
                  ...data.pools.map((p) => ({ id: p.name, label: p.name })),
                ].map((f) => {
                  const active = scheduleFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setScheduleFilter(f.id);
                        setShowAllMatches(false);
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {groupedSchedule.length > 0 ? (
            <div className="space-y-6">
              {groupedSchedule.map((group) => (
                <div key={group.dateKey}>
                  <div className="mb-2.5 flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                    <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[#475569]">
                      {group.label}
                    </h3>
                    <span className="h-px flex-1 bg-[#E2E8F0]" />
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {group.matches.map((m) => (
                      <MatchRowCard key={m.id} match={m} />
                    ))}
                  </div>
                </div>
              ))}

              {filteredSchedule.length > INITIAL_SCHEDULE_LIMIT && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAllMatches((v) => !v)}
                    className="rounded-xl border border-[#CBD5E1] bg-white px-5 py-2.5 text-xs font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC] sm:text-sm"
                  >
                    {showAllMatches
                      ? "Ringkas tampilan jadwal"
                      : `Tampilkan semua (${filteredSchedule.length} laga)`}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="card-mahaputra bg-[#F8FAFC] p-8 text-center text-sm text-[#64748B]">
              Belum ada jadwal yang cocok dengan filter atau pencarian ini.
            </div>
          )}

          {/* Bagan Fase Gugur */}
          <div className="mt-12">
            <div className="mb-4 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-[#1D4ED8]" strokeWidth={1.8} />
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Bagan Fase Gugur (Knockout)
              </h3>
            </div>
            <div className="card-mahaputra p-5">
              <KnockoutBracket matches={knockoutMatches} />
            </div>
          </div>
        </div>
      </section>

      {/* MVP & Top Scorer (surface tint) */}
      <section id="mvp" className="scroll-mt-20 border-y border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-16">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]">
                Pemain Terbaik (MVP &amp; Top Scorer)
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                {mvpTab === "mvp"
                  ? "Indeks MVP = (POTM × 15) + (Total Poin × 1) + (Set Starter × 2)."
                  : "Diurutkan berdasarkan total poin tertinggi yang dicetak pemain."}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Pilih peringkat pemain"
              className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mvpTab === "mvp"}
                onClick={() => {
                  setMvpTab("mvp");
                  setShowAllPlayers(false);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  mvpTab === "mvp" ? "bg-[#1D4ED8] text-white shadow-xs" : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                Kandidat MVP
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mvpTab === "scorer"}
                onClick={() => {
                  setMvpTab("scorer");
                  setShowAllPlayers(false);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  mvpTab === "scorer" ? "bg-[#1D4ED8] text-white shadow-xs" : "text-[#475569] hover:text-[#0F172A]"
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
                    <th className="px-3 py-3 text-center">Set Starter</th>
                    {mvpTab === "scorer" ? (
                      <>
                        <th className="px-3 py-3 text-center">Indeks MVP</th>
                        <th className="px-4 py-3 text-right text-[#1D4ED8]">Total Poin</th>
                      </>
                    ) : (
                      <>
                        <th className="px-3 py-3 text-center">Poin</th>
                        <th className="px-4 py-3 text-right text-[#1D4ED8]">Indeks MVP</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {visibleRanking.length > 0 ? (
                    visibleRanking.map((row, idx) => (
                      <tr key={row.playerId} className="bg-white hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 text-center font-bold tabular-nums text-[#475569]">
                          {idx === 0 ? (
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]">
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
                        <td className="px-3 py-3 text-center tabular-nums text-[#475569]">
                          {row.starterSets}
                        </td>
                        {mvpTab === "scorer" ? (
                          <>
                            <td className="px-3 py-3 text-center tabular-nums text-[#475569]">
                              {row.mvpScore}
                            </td>
                            <td className="px-4 py-3 text-right font-extrabold tabular-nums text-[#1D4ED8]">
                              {row.points}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-3 py-3 text-center font-semibold tabular-nums text-[#0F172A]">
                              {row.points}
                            </td>
                            <td className="px-4 py-3 text-right font-extrabold tabular-nums text-[#1D4ED8]">
                              {row.mvpScore}
                            </td>
                          </>
                        )}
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

            {activeRanking.length > 10 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569]">
                <span>
                  {showAllPlayers
                    ? `Menampilkan seluruh ${activeRanking.length} pemain`
                    : `Menampilkan 10 teratas dari ${activeRanking.length} pemain`}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllPlayers((v) => !v)}
                  className="font-semibold text-[#1D4ED8] hover:underline"
                >
                  {showAllPlayers ? "Ringkas ke 10 teratas" : `Lihat semua (${activeRanking.length})`}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Profil Volly Mahaputra (white) */}
      <section id="profil" className="scroll-mt-20 bg-white">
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

          {/* Gallery: card grid if real photos exist, compact highlight strip otherwise */}
          {data.content.gallery.length > 0 && (
            <div className="mt-12">
              <h3 className="font-display mb-4 text-lg font-bold text-[#0F172A]">
                {galleryHasImages ? "Dokumentasi & Galeri" : "Sorotan & Jejak Prestasi"}
              </h3>

              {galleryHasImages ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.content.gallery.map((item, idx) => {
                    const style = GALLERY_FALLBACK_STYLES[idx % GALLERY_FALLBACK_STYLES.length];
                    const FallbackIcon = style.Icon;
                    return (
                      <div key={idx} className="card-mahaputra overflow-hidden">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.imageUrl} alt={item.title} className="h-44 w-full object-cover" />
                        ) : (
                          <div className={`flex h-44 items-center justify-center border-b border-[#E2E8F0] ${style.bg}`}>
                            <span
                              className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border bg-white shadow-xs ${style.border}`}
                            >
                              <FallbackIcon className={`h-6 w-6 ${style.iconColor}`} strokeWidth={1.65} />
                            </span>
                          </div>
                        )}
                        <div className="p-4">
                          <p className="font-semibold text-[#0F172A]">{item.title}</p>
                          {item.caption && (
                            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{item.caption}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.content.gallery.map((item, idx) => {
                    const style = GALLERY_FALLBACK_STYLES[idx % GALLERY_FALLBACK_STYLES.length];
                    const ItemIcon = style.Icon;
                    return (
                      <div
                        key={idx}
                        className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                      >
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-white ${style.border}`}
                        >
                          <ItemIcon className={`h-4 w-4 ${style.iconColor}`} strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                          {item.caption && (
                            <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">{item.caption}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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
                  <SponsorCard key={idx} name={s.name} tier={s.tier} logoUrl={s.logoUrl} />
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
            <Link href="/login" className="hover:text-[#0F172A]">
              Login Official / Wasit / Admin
            </Link>
            <Link href="/register" className="hover:text-[#0F172A]">
              Pendaftaran Tim
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

function TeamAvatar({
  shortName,
  logoUrl,
  size = "sm",
}: {
  shortName: string;
  logoUrl?: string | null;
  size?: "sm" | "md";
}) {
  const [imgError, setImgError] = useState(false);
  const box = size === "md" ? "h-8 w-8 rounded-lg text-[10px]" : "h-7 w-7 rounded-md text-[10px]";

  if (logoUrl && !imgError) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        onError={() => setImgError(true)}
        className={`shrink-0 border border-[#E2E8F0] bg-white object-cover ${box}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-[#F1F5F9] font-bold text-[#0F172A] ${box}`}
    >
      {shortName.slice(0, 3)}
    </span>
  );
}

function SponsorCard({
  name,
  tier,
  logoUrl,
}: {
  name: string;
  tier?: string;
  logoUrl?: string;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-4 text-center">
      {logoUrl && !imgError ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="h-9 max-w-[140px] object-contain"
        />
      ) : (
        <p className="text-sm font-bold text-[#0F172A]">{name}</p>
      )}
      {logoUrl && !imgError && <p className="text-xs font-semibold text-[#334155]">{name}</p>}
      {tier && <p className="text-[11px] font-medium text-[#64748B]">Sponsor {tier}</p>}
    </div>
  );
}

function StatTile({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div className="card-mahaputra px-3 py-3.5 text-center">
      <p
        className={`font-display text-xl font-extrabold tabular-nums sm:text-2xl ${
          highlight ? "text-[#DC2626]" : "text-[#0F172A]"
        }`}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#64748B]">
        {label}
      </p>
    </div>
  );
}

function HeroFeaturedMatchCard({ match }: { match: MatchSummary }) {
  const isLive = match.status === "live";
  const isFinished = match.status === "finished";
  const homeScore = isLive ? match.currentHomePoints : match.homeSets;
  const awayScore = isLive ? match.currentAwayPoints : match.awaySets;
  const homeLeading = (isLive || isFinished) && homeScore > awayScore;
  const awayLeading = (isLive || isFinished) && awayScore > homeScore;

  return (
    <Link
      href={`/matches/${match.id}`}
      className="card-mahaputra block border-[#CBD5E1]/90 bg-white/95 p-4 shadow-sm backdrop-blur-xs transition hover:border-[#1D4ED8]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#1D4ED8]">
          {isLive ? (
            <LiveBadge setNumber={match.currentSetNumber} />
          ) : isFinished ? (
            "Hasil Terbaru"
          ) : (
            <>
              <Clock className="h-3.5 w-3.5" strokeWidth={1.85} />
              Laga Berikutnya
            </>
          )}
        </span>
        <span className="truncate rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
          {match.poolName ?? match.matchLabel ?? match.phase} · {match.court}
        </span>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamAvatar shortName={match.homeShortName} logoUrl={match.homeLogoUrl} size="md" />
            <span
              className={`truncate text-sm ${
                homeLeading ? "font-bold text-[#0F172A]" : "font-semibold text-[#334155]"
              }`}
            >
              {match.homeTeamName}
            </span>
          </div>
          <span
            className={`font-display text-2xl font-extrabold tabular-nums ${
              homeLeading ? "text-[#1D4ED8]" : awayLeading ? "text-[#64748B]" : "text-[#0F172A]"
            }`}
          >
            {match.status === "scheduled" ? "-" : homeScore}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamAvatar shortName={match.awayShortName} logoUrl={match.awayLogoUrl} size="md" />
            <span
              className={`truncate text-sm ${
                awayLeading ? "font-bold text-[#0F172A]" : "font-semibold text-[#334155]"
              }`}
            >
              {match.awayTeamName}
            </span>
          </div>
          <span
            className={`font-display text-2xl font-extrabold tabular-nums ${
              awayLeading ? "text-[#1D4ED8]" : homeLeading ? "text-[#64748B]" : "text-[#0F172A]"
            }`}
          >
            {match.status === "scheduled" ? "-" : awayScore}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5 text-xs">
        <span className="tabular-nums text-[#64748B]">
          {isLive
            ? `Skor set: ${match.homeSets}-${match.awaySets}`
            : formatTime(match.scheduledAt)}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8]">
          Detail <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}

function LiveMatchCard({ match }: { match: MatchSummary }) {
  const homeLeading = match.currentHomePoints > match.currentAwayPoints;
  const awayLeading = match.currentAwayPoints > match.currentHomePoints;

  return (
    <Link href={`/matches/${match.id}`} className="card-mahaputra block p-5 hover:border-[#1D4ED8]">
      <div className="flex items-center justify-between gap-2">
        <LiveBadge setNumber={match.currentSetNumber} />
        <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
          {match.poolName ?? match.matchLabel} · {match.court}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamAvatar shortName={match.homeShortName} logoUrl={match.homeLogoUrl} size="md" />
            <div className="min-w-0">
              <p
                className={`truncate ${
                  homeLeading ? "font-bold text-[#0F172A]" : "font-semibold text-[#334155]"
                }`}
              >
                {match.homeTeamName}
              </p>
              <p className="text-xs text-[#64748B]">Set menang: {match.homeSets}</p>
            </div>
          </div>
          <span
            className={`font-display text-3xl font-extrabold tabular-nums ${
              homeLeading ? "text-[#1D4ED8]" : awayLeading ? "text-[#64748B]" : "text-[#0F172A]"
            }`}
          >
            {match.currentHomePoints}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamAvatar shortName={match.awayShortName} logoUrl={match.awayLogoUrl} size="md" />
            <div className="min-w-0">
              <p
                className={`truncate ${
                  awayLeading ? "font-bold text-[#0F172A]" : "font-semibold text-[#334155]"
                }`}
              >
                {match.awayTeamName}
              </p>
              <p className="text-xs text-[#64748B]">Set menang: {match.awaySets}</p>
            </div>
          </div>
          <span
            className={`font-display text-3xl font-extrabold tabular-nums ${
              awayLeading ? "text-[#1D4ED8]" : homeLeading ? "text-[#64748B]" : "text-[#0F172A]"
            }`}
          >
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
  const homeWon = match.status === "finished" && match.homeSets > match.awaySets;
  const awayWon = match.status === "finished" && match.awaySets > match.homeSets;

  return (
    <Link href={`/matches/${match.id}`} className="card-mahaputra block p-4 hover:border-[#1D4ED8]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
          <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
          {match.matchLabel ?? match.poolName ?? match.phase} · {match.court}
        </span>
        <StatusBadge status={match.status} isWo={match.isWo} />
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <TeamAvatar shortName={match.homeShortName} logoUrl={match.homeLogoUrl} />
            <p
              className={`truncate text-sm ${
                homeWon ? "font-bold text-[#0F172A]" : "font-medium text-[#334155]"
              }`}
            >
              {match.homeTeamName}
            </p>
          </div>
          <span
            className={`font-display text-base font-extrabold tabular-nums ${
              homeWon ? "text-[#1D4ED8]" : awayWon ? "text-[#64748B]" : "text-[#0F172A]"
            }`}
          >
            {match.status === "scheduled" ? "-" : match.homeSets}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <TeamAvatar shortName={match.awayShortName} logoUrl={match.awayLogoUrl} />
            <p
              className={`truncate text-sm ${
                awayWon ? "font-bold text-[#0F172A]" : "font-medium text-[#334155]"
              }`}
            >
              {match.awayTeamName}
            </p>
          </div>
          <span
            className={`font-display text-base font-extrabold tabular-nums ${
              awayWon ? "text-[#1D4ED8]" : homeWon ? "text-[#64748B]" : "text-[#0F172A]"
            }`}
          >
            {match.status === "scheduled" ? "-" : match.awaySets}
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5 text-xs text-[#64748B]">
        <span className="tabular-nums">{setString || formatTime(match.scheduledAt)}</span>
        {match.potmPlayerName && <PotmBadge label={`POTM: ${match.potmPlayerName}`} />}
      </div>
    </Link>
  );
}
