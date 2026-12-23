"use client";

import Link from "next/link";
import { useState } from "react";
import type { MatchSummary } from "@/lib/queries";
import { StatusBadge } from "./StatusBadges";

function MiniTeamMark({ shortName, logoUrl }: { shortName: string; logoUrl?: string | null }) {
  const [imgError, setImgError] = useState(false);
  if (logoUrl && !imgError) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        onError={() => setImgError(true)}
        className="h-4 w-4 shrink-0 rounded-[4px] border border-[#E2E8F0] bg-white object-cover"
      />
    );
  }
  return (
    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] bg-[#F1F5F9] text-[8px] font-bold text-[#475569]">
      {shortName.slice(0, 2)}
    </span>
  );
}

function BracketMatchCard({
  match,
  fallbackLabel,
  accent = false,
}: {
  match?: MatchSummary;
  fallbackLabel: string;
  accent?: boolean;
}) {
  if (!match) {
    return (
      <div
        className={`rounded-xl border border-dashed px-3.5 py-4 text-center ${
          accent
            ? "border-[#FCD34D] bg-[#FFFBEB]/60"
            : "border-[#CBD5E1] bg-[#F8FAFC]"
        }`}
      >
        <p className="text-xs font-bold text-[#334155]">{fallbackLabel}</p>
        <p className="mt-1 text-[11px] text-[#64748B]">Menunggu hasil babak sebelumnya</p>
      </div>
    );
  }

  const homeWon = match.status === "finished" && match.homeSets > match.awaySets;
  const awayWon = match.status === "finished" && match.awaySets > match.homeSets;

  return (
    <Link
      href={`/matches/${match.id}`}
      className={`block rounded-xl border bg-white p-3 transition hover:shadow-xs ${
        accent
          ? "border-[#FDE68A] hover:border-[#D97706]"
          : "border-[#E2E8F0] hover:border-[#1D4ED8]"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-1.5">
        <span className="truncate text-[10px] font-bold uppercase tracking-wide text-[#475569]">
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
          <span className="flex min-w-0 items-center gap-1.5">
            <MiniTeamMark shortName={match.homeShortName} logoUrl={match.homeLogoUrl} />
            <span className="truncate">{match.homeTeamName}</span>
          </span>
          <span className="font-display font-extrabold tabular-nums">
            {match.status === "scheduled" ? "-" : match.homeSets}
          </span>
        </div>
        <div
          className={`flex items-center justify-between gap-2 rounded-md px-2 py-1 ${
            awayWon ? "bg-[#EFF6FF] font-bold text-[#1D4ED8]" : "text-[#0F172A]"
          }`}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <MiniTeamMark shortName={match.awayShortName} logoUrl={match.awayLogoUrl} />
            <span className="truncate">{match.awayTeamName}</span>
          </span>
          <span className="font-display font-extrabold tabular-nums">
            {match.status === "scheduled" ? "-" : match.awaySets}
          </span>
        </div>
      </div>
    </Link>
  );
}

function QfToSfBranch({
  topMatch,
  topFallback,
  bottomMatch,
  bottomFallback,
  sfMatch,
  sfFallback,
  edge,
}: {
  topMatch?: MatchSummary;
  topFallback: string;
  bottomMatch?: MatchSummary;
  bottomFallback: string;
  sfMatch?: MatchSummary;
  sfFallback: string;
  edge: "top" | "bottom";
}) {
  return (
    <div className={`relative flex items-center ${edge === "top" ? "pb-3" : "pt-3"}`}>
      <div className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-x-8">
        {/* Pair of Quarterfinals with exact vertical-center connector rail */}
        <div className="flex flex-col">
          <div className="relative flex flex-1 items-center pb-1.5 pr-4">
            <div className="w-full">
              <BracketMatchCard match={topMatch} fallbackLabel={topFallback} />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-1/2 h-px w-4 -translate-y-1/2 bg-[#CBD5E1]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 right-0 top-1/2 w-px bg-[#CBD5E1]"
            />
          </div>
          <div className="relative flex flex-1 items-center pt-1.5 pr-4">
            <div className="w-full">
              <BracketMatchCard match={bottomMatch} fallbackLabel={bottomFallback} />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-1/2 h-px w-4 -translate-y-1/2 bg-[#CBD5E1]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1/2 right-0 top-0 w-px bg-[#CBD5E1]"
            />
          </div>
        </div>

        {/* Semifinal centered on the exact seam of QF pair */}
        <div className="relative flex items-center">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-8 top-1/2 h-px w-8 -translate-y-1/2 bg-[#CBD5E1]"
          />
          <div className="w-full">
            <BracketMatchCard match={sfMatch} fallbackLabel={sfFallback} />
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 top-1/2 h-px w-4 -translate-y-1/2 bg-[#CBD5E1]"
          />
        </div>
      </div>

      {/* Outer rail connecting SF1 & SF2 into Final (exact center offset for pb-3/pt-3 = 12px) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-4 w-px bg-[#CBD5E1] ${
          edge === "top"
            ? "bottom-0 top-[calc(50%-6px)]"
            : "bottom-[calc(50%-6px)] top-0"
        }`}
      />
    </div>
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
    <div className="space-y-6">
      <div className="overflow-x-auto pb-2">
        <div className="min-w-[780px]">
          <div className="mb-3 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-x-8 text-center text-[11px] font-bold uppercase tracking-[0.08em]">
            <div className="grid grid-cols-2 gap-x-8 text-[#475569]">
              <p>Perempat Final</p>
              <p>Semifinal</p>
            </div>
            <p className="text-[#B45309]">Final · Perebutan Juara 1</p>
          </div>

          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-stretch gap-x-8">
            <div className="flex flex-col justify-center">
              <QfToSfBranch
                topMatch={qfs[0]}
                topFallback="QF 1 · 1A vs 2B"
                bottomMatch={qfs[2]}
                bottomFallback="QF 3 · 1C vs 2D"
                sfMatch={sfs[0]}
                sfFallback="Semifinal 1 (W-QF1 vs W-QF3)"
                edge="top"
              />
              <QfToSfBranch
                topMatch={qfs[1]}
                topFallback="QF 2 · 1B vs 2A"
                bottomMatch={qfs[3]}
                bottomFallback="QF 4 · 1D vs 2C"
                sfMatch={sfs[1]}
                sfFallback="Semifinal 2 (W-QF2 vs W-QF4)"
                edge="bottom"
              />
            </div>

            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-4 top-1/2 h-px w-4 -translate-y-1/2 bg-[#CBD5E1]"
              />
              <div className="w-full">
                <BracketMatchCard
                  match={finalMatch}
                  fallbackLabel="Final (W-SF1 vs W-SF2)"
                  accent
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Perebutan Juara 3 separated clearly from championship winner rail */}
      <div className="border-t border-dashed border-[#CBD5E1] pt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#475569]">
              Perebutan Juara 3
            </p>
            <p className="text-xs text-[#64748B]">
              Dipertandingkan antara tim yang kalah di Semifinal 1 dan Semifinal 2.
            </p>
          </div>
          <div className="w-full sm:w-[290px]">
            <BracketMatchCard
              match={thirdPlaceMatch}
              fallbackLabel="Juara 3 (L-SF1 vs L-SF2)"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
