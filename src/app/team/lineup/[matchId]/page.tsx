"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Lock } from "lucide-react";
import { JerseyBadge } from "@/components/StatusBadges";

interface RosterPlayer {
  id: string;
  fullName: string;
  jerseyNumber: number;
  position: string;
  isCaptain: boolean;
}

export default function TeamLineupPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const router = useRouter();
  const [roster, setRoster] = useState<RosterPlayer[]>([]);
  const [matchInfo, setMatchInfo] = useState<{ label: string; homeName: string; awayName: string; locked: boolean } | null>(null);
  const [starterIds, setStarterIds] = useState<string[]>([]);
  const [liberoIds, setLiberoIds] = useState<string[]>([]);
  const [mobileTab, setMobileTab] = useState<"roster" | "court">("roster");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const [meRes, mRes] = await Promise.all([
        fetch("/api/team/me", { cache: "no-store" }),
        fetch(`/api/matches/${matchId}`, { cache: "no-store" }),
      ]);
      if (meRes.status === 401) {
        window.location.href = "/login";
        return;
      }
      const me = await meRes.json();
      const detail = await mRes.json();
      if (!me.team || !detail.match) {
        setError("Data pertandingan atau tim tidak ditemukan.");
        return;
      }
      setRoster(me.players ?? []);
      const isHome = detail.match.homeTeamId === me.team.id;
      const existingLineup = isHome ? detail.homeLineup : detail.awayLineup;
      setStarterIds(
        (existingLineup ?? [])
          .filter((l: { roleInMatch: string }) => l.roleInMatch === "starter")
          .map((l: { playerId: string }) => l.playerId)
      );
      setLiberoIds(
        (existingLineup ?? [])
          .filter((l: { roleInMatch: string }) => l.roleInMatch === "libero")
          .map((l: { playerId: string }) => l.playerId)
      );
      setMatchInfo({
        label: `${detail.match.matchLabel ?? detail.match.poolName} · ${detail.match.court}`,
        homeName: detail.match.homeTeamName,
        awayName: detail.match.awayTeamName,
        locked:
          detail.match.status !== "scheduled" ||
          (isHome ? detail.match.lineupLockedHome : detail.match.lineupLockedAway),
      });
    }
    load();
  }, [matchId]);

  function toggleStarter(id: string) {
    if (matchInfo?.locked) return;
    if (starterIds.includes(id)) {
      setStarterIds((prev) => prev.filter((x) => x !== id));
    } else {
      if (starterIds.length >= 6) {
        setError("Maksimal tepat 6 pemain starter. Lepas salah satu starter terlebih dahulu.");
        return;
      }
      setError(null);
      setLiberoIds((prev) => prev.filter((x) => x !== id));
      setStarterIds((prev) => [...prev, id]);
    }
  }

  function toggleLibero(id: string) {
    if (matchInfo?.locked) return;
    if (liberoIds.includes(id)) {
      setLiberoIds((prev) => prev.filter((x) => x !== id));
    } else {
      if (liberoIds.length >= 2) {
        setError("Maksimal 2 Libero.");
        return;
      }
      setError(null);
      setStarterIds((prev) => prev.filter((x) => x !== id));
      setLiberoIds((prev) => [...prev, id]);
    }
  }

  async function saveLineup() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/team/lineup/${matchId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ starterIds, liberoIds }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Gagal mengunci line-up.");
      else {
        router.push("/team");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const starters = starterIds.map((id) => roster.find((p) => p.id === id)).filter(Boolean) as RosterPlayer[];
  const liberos = liberoIds.map((id) => roster.find((p) => p.id === id)).filter(Boolean) as RosterPlayer[];

  return (
    <main className="bg-mahaputra-grid min-h-screen pb-28">
      <div className="mx-auto max-w-[1100px] px-4 pt-6 sm:px-6">
        <Link
          href="/team"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Kembali ke Portal Tim
        </Link>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">Pilih Starting Line-up</h1>
            {matchInfo && (
              <p className="text-sm text-[#475569]">
                {matchInfo.homeName} vs {matchInfo.awayName} · {matchInfo.label}
              </p>
            )}
          </div>
          {matchInfo?.locked && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#B45309]">
              <Lock className="h-3.5 w-3.5" />
              Line-up Terkunci
            </span>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
            {error}
          </div>
        )}

        {/* Mobile tab switcher */}
        <div className="mt-5 grid grid-cols-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1 lg:hidden">
          <button
            onClick={() => setMobileTab("roster")}
            className={`rounded-md py-2 text-xs font-semibold ${mobileTab === "roster" ? "bg-[#1D4ED8] text-white" : "text-[#475569]"}`}
          >
            Daftar Roster
          </button>
          <button
            onClick={() => setMobileTab("court")}
            className={`rounded-md py-2 text-xs font-semibold ${mobileTab === "court" ? "bg-[#1D4ED8] text-white" : "text-[#475569]"}`}
          >
            Formasi ({starterIds.length}/6)
          </button>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Left Panel: Roster */}
          <div className={`card-mahaputra overflow-hidden lg:col-span-6 ${mobileTab !== "roster" ? "hidden lg:block" : ""}`}>
            <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">Daftar Roster ({roster.length})</h2>
            </div>
            <ul className="divide-y divide-[#E2E8F0]">
              {roster.map((p) => {
                const isStarter = starterIds.includes(p.id);
                const isLibero = liberoIds.includes(p.id);
                return (
                  <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <JerseyBadge number={p.jerseyNumber} active={isStarter} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F172A]">{p.fullName}</p>
                        <p className="text-xs text-[#64748B]">{p.position}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        disabled={matchInfo?.locked}
                        onClick={() => toggleStarter(p.id)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                          isStarter
                            ? "bg-[#1D4ED8] text-white"
                            : "border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F8FAFC]"
                        } disabled:opacity-50`}
                      >
                        {isStarter ? "Starter" : "Jadikan Starter"}
                      </button>
                      <button
                        disabled={matchInfo?.locked}
                        onClick={() => toggleLibero(p.id)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                          isLibero
                            ? "bg-[#0F172A] text-white"
                            : "border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]"
                        } disabled:opacity-50`}
                      >
                        Libero
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right Panel: Half-court Grid Formation */}
          <div className={`card-mahaputra p-5 lg:col-span-6 ${mobileTab !== "court" ? "hidden lg:block" : ""}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Formasi Starting Line-up
              </h2>
              <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#1D4ED8]">
                STARTER {starterIds.length}/6
              </span>
            </div>

            <div className="rounded-xl border-2 border-[#1D4ED8]/30 bg-mahaputra-grid p-4">
              <div className="mb-3 border-b-2 border-dashed border-[#1D4ED8]/40 pb-2 text-center text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
                NET / GARIS SERANG
              </div>
              <div className="grid grid-cols-3 gap-3">
                {Array.from({ length: 6 }, (_, idx) => {
                  const p = starters[idx];
                  return (
                    <div
                      key={idx}
                      className={`flex min-h-[88px] flex-col items-center justify-center rounded-xl border p-3 text-center ${
                        p
                          ? "border-[#1D4ED8] bg-white shadow-xs"
                          : "border-dashed border-[#CBD5E1] bg-white/70 text-[#94A3B8]"
                      }`}
                    >
                      {p ? (
                        <>
                          <JerseyBadge number={p.jerseyNumber} active />
                          <p className="mt-1.5 line-clamp-1 text-xs font-bold text-[#0F172A]">
                            {p.fullName.split(" ")[0]}
                          </p>
                          <p className="text-[10px] text-[#64748B]">{p.position.split(" ")[0]}</p>
                        </>
                      ) : (
                        <span className="text-xs font-semibold">Slot {idx + 1}</span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-[#E2E8F0] pt-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                  Libero ({liberos.length}/2 opsional)
                </p>
                <div className="flex flex-wrap gap-2">
                  {liberos.length === 0 ? (
                    <span className="text-xs text-[#94A3B8]">Belum ada libero dipilih</span>
                  ) : (
                    liberos.map((p) => (
                      <div key={p.id} className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5">
                        <JerseyBadge number={p.jerseyNumber} />
                        <span className="text-xs font-semibold text-[#0F172A]">{p.fullName}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Footer Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 text-sm font-semibold tabular-nums text-[#0F172A]">
            <CheckCircle2
              className={`h-5 w-5 ${starterIds.length === 6 ? "text-[#15803D]" : "text-[#94A3B8]"}`}
              strokeWidth={1.75}
            />
            {starterIds.length}/6 Starter Terpilih
          </div>
          <button
            disabled={starterIds.length !== 6 || Boolean(matchInfo?.locked) || saving}
            onClick={saveLineup}
            className="rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-[#94A3B8]"
          >
            {saving ? "Mengunci..." : matchInfo?.locked ? "Line-up Terkunci" : "Kunci Line-up Pertandingan"}
          </button>
        </div>
      </div>
    </main>
  );
}
