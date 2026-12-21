"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Calendar, MapPin, Printer, ShieldCheck } from "lucide-react";
import type { MatchDetailData } from "@/lib/queries";
import { JerseyBadge, LiveBadge, PotmBadge, StatusBadge } from "./StatusBadges";

export function MatchDetailClient({ initial }: { initial: MatchDetailData }) {
  const [data, setData] = useState<MatchDetailData>(initial);

  useEffect(() => {
    if (data.match.status === "finished") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/matches/${data.match.id}`, { cache: "no-store" });
        if (res.ok) setData(await res.json());
      } catch {
        // ignore transient error
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [data.match.id, data.match.status]);

  const { match } = data;

  return (
    <main className="bg-mahaputra-grid min-h-screen pb-16">
      <div className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/#jadwal"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Kembali ke Beranda
          </Link>
          <Link
            href={`/matches/${match.id}/scoresheet`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <Printer className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.75} />
            Cetak Berita Acara (PDF)
          </Link>
        </div>

        {/* Scoreboard Card */}
        <div className="card-mahaputra mt-4 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {match.status === "live" ? (
                <LiveBadge setNumber={match.currentSetNumber} />
              ) : (
                <StatusBadge status={match.status} isWo={match.isWo} />
              )}
              <span className="text-xs font-semibold text-[#475569]">
                {match.poolName ?? match.phase} · {match.matchLabel}
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                {match.court}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                {new Intl.DateTimeFormat("id-ID", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                }).format(new Date(match.scheduledAt))}
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 items-center gap-4 text-center">
            <div>
              <p className="font-display text-lg font-extrabold text-[#0F172A] sm:text-2xl">
                {match.homeTeamName}
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Set Menang: {match.homeSets}
              </p>
              <div className="mt-2 flex justify-center gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`h-2.5 w-2.5 rounded-full ${
                      i < match.homeSets ? "bg-[#1D4ED8]" : "bg-[#E2E8F0]"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="font-display text-[40px] leading-none font-extrabold tabular-nums text-[#0F172A] sm:text-[56px]">
                {match.status === "scheduled"
                  ? "VS"
                  : match.status === "live"
                  ? `${match.currentHomePoints} - ${match.currentAwayPoints}`
                  : `${match.homeSets} - ${match.awaySets}`}
              </div>
              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                {match.status === "live"
                  ? `Set ${match.currentSetNumber} Berjalan`
                  : match.isWo
                  ? "Menang WO (25-0, 25-0, 25-0)"
                  : match.status === "finished"
                  ? "Skor Akhir Set"
                  : "Menunggu Kick-off"}
              </p>
            </div>

            <div>
              <p className="font-display text-lg font-extrabold text-[#0F172A] sm:text-2xl">
                {match.awayTeamName}
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Set Menang: {match.awaySets}
              </p>
              <div className="mt-2 flex justify-center gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`h-2.5 w-2.5 rounded-full ${
                      i < match.awaySets ? "bg-[#1D4ED8]" : "bg-[#E2E8F0]"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Set history */}
          {match.sets.length > 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-2 border-t border-[#E2E8F0] pt-5">
              {match.sets.map((s) => (
                <div
                  key={s.setNumber}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-center"
                >
                  <p className="text-[10px] font-semibold uppercase text-[#64748B]">Set {s.setNumber}</p>
                  <p className="font-display text-sm font-bold tabular-nums text-[#0F172A]">
                    {s.homePoints} - {s.awayPoints}
                  </p>
                </div>
              ))}
            </div>
          )}

          {match.potmPlayerName && (
            <div className="mt-5 flex items-center justify-center gap-2 border-t border-[#E2E8F0] pt-4">
              <PotmBadge label={`Player of the Match: ${match.potmPlayerName} (${match.potmTeamShort})`} />
            </div>
          )}
        </div>

        {/* Starting Line-ups */}
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <LineupCard
            title={`Starting Line-up · ${match.homeTeamName}`}
            players={data.homeLineup}
            locked={match.lineupLockedHome}
            potmId={match.potmPlayerId}
          />
          <LineupCard
            title={`Starting Line-up · ${match.awayTeamName}`}
            players={data.awayLineup}
            locked={match.lineupLockedAway}
            potmId={match.potmPlayerId}
          />
        </div>
      </div>
    </main>
  );
}

function LineupCard({
  title,
  players,
  locked,
  potmId,
}: {
  title: string;
  players: MatchDetailData["homeLineup"];
  locked: boolean;
  potmId: string | null;
}) {
  return (
    <div className="card-mahaputra overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
        <h2 className="font-display text-sm font-bold text-[#0F172A]">{title}</h2>
        {locked && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
            Terkunci
          </span>
        )}
      </div>
      {players.length === 0 ? (
        <div className="p-6 text-center text-sm text-[#64748B]">
          Starting line-up belum dikirim oleh manajer tim.
        </div>
      ) : (
        <ul className="divide-y divide-[#E2E8F0]">
          {players.map((p) => (
            <li key={p.playerId} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="flex items-center gap-3">
                <JerseyBadge number={p.jerseyNumber} active={p.isOnCourt && p.roleInMatch === "starter"} />
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-[#0F172A]">{p.fullName}</span>
                    {p.isCaptain && (
                      <span className="rounded bg-[#0F172A] px-1.5 py-0.5 text-[10px] font-bold text-white">C</span>
                    )}
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        p.roleInMatch === "libero"
                          ? "bg-[#EFF6FF] text-[#1D4ED8]"
                          : p.roleInMatch === "sub"
                          ? "bg-[#FFFBEB] text-[#B45309]"
                          : "bg-[#F1F5F9] text-[#475569]"
                      }`}
                    >
                      {p.roleInMatch}
                    </span>
                    {potmId === p.playerId && <PotmBadge />}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {p.position} {!p.isOnCourt && "· Keluar (Sub)"}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-display text-base font-extrabold tabular-nums text-[#0F172A]">{p.points}</p>
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Poin</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
