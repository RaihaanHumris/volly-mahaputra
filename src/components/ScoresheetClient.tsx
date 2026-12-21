"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import type { MatchDetailData } from "@/lib/queries";
import { BrandLogo } from "./BrandLogo";

export function ScoresheetClient({ data }: { data: MatchDetailData }) {
  const { match } = data;
  const totalHomePts = match.sets.reduce((acc, s) => acc + s.homePoints, 0);
  const totalAwayPts = match.sets.reduce((acc, s) => acc + s.awayPoints, 0);

  return (
    <div className="min-h-screen bg-[#F1F5F9] py-6 print:bg-white print:py-0">
      {/* Toolbar (hidden on print) */}
      <div className="mx-auto mb-4 flex max-w-[820px] items-center justify-between px-4 print:hidden">
        <Link
          href={`/matches/${match.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Detail Laga
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
        >
          <Printer className="h-4 w-4" />
          Cetak / Simpan PDF
        </button>
      </div>

      {/* Printable A4 Sheet */}
      <article className="mx-auto max-w-[820px] rounded-xl border border-[#CBD5E1] bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-4 print:shadow-none">
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b-2 border-[#0F172A] pb-4">
          <BrandLogo size="md" subtitle="Kabupaten Ende · Flores, NTT" />
          <div className="text-right">
            <h1 className="font-display text-lg font-extrabold uppercase tracking-tight text-[#0F172A]">
              Berita Acara Pertandingan
            </h1>
            <p className="text-xs font-semibold text-[#475569]">
              {data.tournamentName} · Musim {data.tournamentSeason}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">Arsip Resmi Skor / PBVSI Kabupaten Ende</p>
          </div>
        </header>

        {/* Match Metadata */}
        <section className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs sm:grid-cols-4">
          <div>
            <p className="font-semibold uppercase text-[#64748B]">Babak / Pool</p>
            <p className="mt-0.5 font-bold text-[#0F172A]">{match.poolName ?? match.phase}</p>
          </div>
          <div>
            <p className="font-semibold uppercase text-[#64748B]">Label Laga</p>
            <p className="mt-0.5 font-bold text-[#0F172A]">{match.matchLabel ?? "-"}</p>
          </div>
          <div>
            <p className="font-semibold uppercase text-[#64748B]">Lapangan &amp; Waktu</p>
            <p className="mt-0.5 font-bold text-[#0F172A]">
              {match.court} ·{" "}
              {new Intl.DateTimeFormat("id-ID", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }).format(new Date(match.scheduledAt))}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase text-[#64748B]">Wasit / Scorer</p>
            <p className="mt-0.5 font-bold text-[#0F172A]">{match.refereeName ?? "Belum tercatat"}</p>
          </div>
        </section>

        {/* Final Score Box */}
        <section className="mt-4 grid grid-cols-3 items-center rounded-lg border border-[#0F172A] p-4 text-center">
          <div>
            <p className="text-[10px] font-bold uppercase text-[#64748B]">Tim A (Home)</p>
            <p className="mt-1 font-display text-base font-extrabold text-[#0F172A]">{match.homeTeamName}</p>
            <p className="text-xs text-[#475569]">Total Poin: <b className="tabular-nums">{totalHomePts}</b></p>
          </div>
          <div>
            <p className="font-display text-3xl font-extrabold tabular-nums text-[#0F172A]">
              {match.homeSets} - {match.awaySets}
            </p>
            <p className="mt-0.5 text-[11px] font-bold uppercase text-[#1D4ED8]">
              {match.isWo ? "KEPUTUSAN WO" : match.status === "finished" ? "SKOR AKHIR (SET)" : match.status.toUpperCase()}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-[#64748B]">Tim B (Away)</p>
            <p className="mt-1 font-display text-base font-extrabold text-[#0F172A]">{match.awayTeamName}</p>
            <p className="text-xs text-[#475569]">Total Poin: <b className="tabular-nums">{totalAwayPts}</b></p>
          </div>
        </section>

        {/* Set-by-set table */}
        <section className="mt-4">
          <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#0F172A]">
            Rincian Skor Per Set
          </h2>
          <table className="w-full border-collapse border border-[#CBD5E1] text-center text-xs">
            <thead>
              <tr className="bg-[#F8FAFC]">
                <th className="border border-[#CBD5E1] px-2 py-1.5 text-left">Tim</th>
                {[1, 2, 3, 4, 5].map((n) => (
                  <th key={n} className="w-16 border border-[#CBD5E1] px-2 py-1.5">Set {n}</th>
                ))}
                <th className="w-20 border border-[#CBD5E1] px-2 py-1.5">Total Poin</th>
                <th className="w-16 border border-[#CBD5E1] px-2 py-1.5">Set</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-[#CBD5E1] px-2 py-1.5 text-left font-bold">{match.homeTeamName}</td>
                {[1, 2, 3, 4, 5].map((n) => {
                  const s = match.sets.find((x) => x.setNumber === n);
                  return (
                    <td key={n} className="border border-[#CBD5E1] px-2 py-1.5 tabular-nums">
                      {s ? s.homePoints : "-"}
                    </td>
                  );
                })}
                <td className="border border-[#CBD5E1] px-2 py-1.5 font-bold tabular-nums">{totalHomePts}</td>
                <td className="border border-[#CBD5E1] px-2 py-1.5 font-extrabold tabular-nums">{match.homeSets}</td>
              </tr>
              <tr>
                <td className="border border-[#CBD5E1] px-2 py-1.5 text-left font-bold">{match.awayTeamName}</td>
                {[1, 2, 3, 4, 5].map((n) => {
                  const s = match.sets.find((x) => x.setNumber === n);
                  return (
                    <td key={n} className="border border-[#CBD5E1] px-2 py-1.5 tabular-nums">
                      {s ? s.awayPoints : "-"}
                    </td>
                  );
                })}
                <td className="border border-[#CBD5E1] px-2 py-1.5 font-bold tabular-nums">{totalAwayPts}</td>
                <td className="border border-[#CBD5E1] px-2 py-1.5 font-extrabold tabular-nums">{match.awaySets}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* Line-up Tables */}
        <section className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TeamLineupTable title={`Daftar Pemain — ${match.homeTeamName}`} players={data.homeLineup} />
          <TeamLineupTable title={`Daftar Pemain — ${match.awayTeamName}`} players={data.awayLineup} />
        </section>

        {/* POTM & Catatan */}
        <section className="mt-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs">
          <p className="font-bold text-[#B45309]">
            Player of the Match (POTM):{" "}
            <span className="text-[#0F172A]">
              {match.potmPlayerName ? `${match.potmPlayerName} (${match.potmTeamShort})` : "Belum ditetapkan"}
            </span>
          </p>
        </section>

        {/* Signatures */}
        <section className="mt-8 grid grid-cols-2 gap-6 text-center text-xs sm:grid-cols-4">
          {[
            { role: "Kapten Tim A", name: match.homeTeamName },
            { role: "Kapten Tim B", name: match.awayTeamName },
            { role: "Wasit / Scorer", name: match.refereeName ?? "..................." },
            { role: "Panitia Pengawas", name: "Maha Putra Ende" },
          ].map((sig) => (
            <div key={sig.role}>
              <p className="font-semibold text-[#475569]">{sig.role}</p>
              <div className="h-14 border-b border-[#0F172A]" />
              <p className="mt-1 truncate font-bold text-[#0F172A]">{sig.name}</p>
            </div>
          ))}
        </section>

        <footer className="mt-6 border-t border-[#E2E8F0] pt-2 text-center text-[10px] text-[#64748B]">
          Dicetak otomatis dari Sistem Manajemen Turnamen Volly Mahaputra Ende ·{" "}
          {new Intl.DateTimeFormat("id-ID", {
            dateStyle: "long",
            timeStyle: "short",
          }).format(new Date())}
        </footer>
      </article>
    </div>
  );
}

function TeamLineupTable({
  title,
  players,
}: {
  title: string;
  players: MatchDetailData["homeLineup"];
}) {
  return (
    <div>
      <h3 className="mb-1 text-[11px] font-bold uppercase text-[#0F172A]">{title}</h3>
      <table className="w-full border-collapse border border-[#CBD5E1] text-[11px]">
        <thead>
          <tr className="bg-[#F8FAFC]">
            <th className="w-9 border border-[#CBD5E1] px-1.5 py-1">No</th>
            <th className="border border-[#CBD5E1] px-2 py-1 text-left">Nama Pemain</th>
            <th className="border border-[#CBD5E1] px-1.5 py-1">Peran</th>
            <th className="w-10 border border-[#CBD5E1] px-1.5 py-1">Poin</th>
          </tr>
        </thead>
        <tbody>
          {players.length === 0 ? (
            <tr>
              <td colSpan={4} className="border border-[#CBD5E1] px-2 py-3 text-center text-[#94A3B8]">
                Belum ada line-up tercatat
              </td>
            </tr>
          ) : (
            players.map((p) => (
              <tr key={p.playerId}>
                <td className="border border-[#CBD5E1] px-1.5 py-1 text-center font-bold tabular-nums">
                  {p.jerseyNumber}
                </td>
                <td className="border border-[#CBD5E1] px-2 py-1">
                  {p.fullName} {p.isCaptain ? "(C)" : ""}
                </td>
                <td className="border border-[#CBD5E1] px-1.5 py-1 text-center uppercase text-[10px]">
                  {p.roleInMatch}
                </td>
                <td className="border border-[#CBD5E1] px-1.5 py-1 text-center font-bold tabular-nums">
                  {p.points}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
