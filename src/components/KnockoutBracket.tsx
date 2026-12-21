"use client";

import Link from "next/link";
import type { MatchSummary } from "@/lib/queries";
import { StatusBadge } from "./StatusBadges";

function BracketMatchCard({ match, fallbackLabel }: { match?: MatchSummary; fallbackLabel: string }) {
  if (!match) {
    return (
      <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-center">
        <p className="text-xs font-bold text-[#475569]">{fallbackLabel}</p>
        <p className="mt-1 text-[11px] text-[#94A3B8]">Menunggu hasil babak sebelumnya</p>
      </div>
    );
  }

  const homeWon = match.status === "finished" && match.homeSets > match.awaySets;
  const awayWon = match.status === "finished" && match.awaySets > match.homeSets;

  return (
    <Link
      href={`/matches/${match.id}`}
      className="block rounded-xl border border-[#E2E8F0] bg-white p-3 transition hover:border-[#1D4ED8] hover:shadow-xs"
    >
      <div className="mb-2 flex items-center justify-between gap-1.5">
        <span className="truncate text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
          {match.matchLabel ?? match.phase}
        </span>
        <StatusBadge status={match.status} isWo={match.isWo} />
      </div>
      <div className="space-y-1.5 text-xs">
        <div
          className={`flex items-center justify-between gap-2 rounded-md px-2 py-1 ${
            homeWon ? "bg-[#EFF6FF] font-bold text-[#1D4ED8]" : "text-[#0F172A]"
          }`}
        >
          <span className="truncate">{match.homeTeamName}</span>
          <span className="font-display font-extrabold tabular-nums">
            {match.status === "scheduled" ? "-" : match.homeSets}
          </span>
        </div>
        <div
          className={`flex items-center justify-between gap-2 rounded-md px-2 py-1 ${
            awayWon ? "bg-[#EFF6FF] font-bold text-[#1D4ED8]" : "text-[#0F172A]"
          }`}
        >
          <span className="truncate">{match.awayTeamName}</span>
          <span className="font-display font-extrabold tabular-nums">
            {match.status === "scheduled" ? "-" : match.awaySets}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function KnockoutBracket({ matches }: { matches: MatchSummary[] }) {
  const qfs = matches
    .filter((m) => m.phase === "quarterfinal")
    .sort((a, b) => (a.matchLabel ?? "").localeCompare(b.matchLabel ?? ""));
  const sfs = matches
    .filter((m) => m.phase === "semifinal")
    .sort((a, b) => (a.matchLabel ?? "").localeCompare(b.matchLabel ?? ""));
  const finalMatch = matches.find((m) => m.phase === "final");
  const thirdPlaceMatch = matches.find((m) => m.phase === "third_place");

  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-[760px] grid-cols-3 items-center gap-8">
        {/* Column 1: Quarterfinals */}
        <div className="space-y-3">
          <p className="text-center text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
            Perempat Final
          </p>
          <div className="space-y-3">
            <BracketMatchCard match={qfs[0]} fallbackLabel="QF 1 · 1A vs 2B" />
            <BracketMatchCard match={qfs[2]} fallbackLabel="QF 3 · 1C vs 2D" />
          </div>
          <div className="h-3" />
          <div className="space-y-3">
            <BracketMatchCard match={qfs[1]} fallbackLabel="QF 2 · 1B vs 2A" />
            <BracketMatchCard match={qfs[3]} fallbackLabel="QF 4 · 1D vs 2C" />
          </div>
        </div>

        {/* Column 2: Semifinals with connector rails */}
        <div className="relative space-y-10">
          <p className="text-center text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
            Semifinal
          </p>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-8 top-1/2 hidden h-px w-8 bg-[#CBD5E1] md:block"
            />
            <BracketMatchCard match={sfs[0]} fallbackLabel="Semifinal 1 (W-QF1 vs W-QF3)" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 top-1/2 hidden h-px w-8 bg-[#CBD5E1] md:block"
            />
          </div>
          <div className="relative pt-10">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-8 top-[calc(50%+20px)] hidden h-px w-8 bg-[#CBD5E1] md:block"
            />
            <BracketMatchCard match={sfs[1]} fallbackLabel="Semifinal 2 (W-QF2 vs W-QF4)" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 top-[calc(50%+20px)] hidden h-px w-8 bg-[#CBD5E1] md:block"
            />
          </div>
        </div>

        {/* Column 3: Final & Third Place */}
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-center text-[11px] font-bold uppercase tracking-[0.08em] text-[#B45309]">
              Final Perebutan Juara 1
            </p>
            <BracketMatchCard match={finalMatch} fallbackLabel="Final (W-SF1 vs W-SF2)" />
          </div>
          <div>
            <p className="mb-3 text-center text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
              Perebutan Juara 3
            </p>
            <BracketMatchCard match={thirdPlaceMatch} fallbackLabel="Juara 3 (L-SF1 vs L-SF2)" />
          </div>
        </div>
      </div>
    </div>
  );
}
