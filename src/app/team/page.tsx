"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Calendar, Lock, Plus, Trash2, Users } from "lucide-react";
import { POSITIONS } from "@/lib/tournament";
import { JerseyBadge, StatusBadge } from "@/components/StatusBadges";

interface TeamData {
  tournament: { id: string; name: string; season: string; rosterLocked: boolean } | null;
  team: {
    id: string;
    name: string;
    shortName: string;
    logoUrl: string | null;
    contactPhone: string;
    paymentProofUrl: string | null;
    status: "pending" | "verified" | "rejected";
    poolName: string | null;
    rosterLocked: boolean;
  } | null;
  players: Array<{
    id: string;
    fullName: string;
    jerseyNumber: number;
    position: string;
    isCaptain: boolean;
  }>;
  matches: Array<{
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
    lineupLocked: boolean;
    starterCount: number;
  }>;
}

export default function TeamDashboardPage() {
  const [data, setData] = useState<TeamData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Registration form
  const [teamName, setTeamName] = useState("");
  const [shortName, setShortName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [paymentProofUrl, setPaymentProofUrl] = useState("");

  // Player form
  const [fullName, setFullName] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [position, setPosition] = useState<string>(POSITIONS[0]);
  const [isCaptain, setIsCaptain] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/team/me", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Gagal memuat data tim.");
      else {
        setData(json);
        setError(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function registerTeam(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/team/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: teamName, shortName, contactPhone, logoUrl, paymentProofUrl }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error ?? "Gagal mendaftarkan tim.");
    else await load();
  }

  async function addPlayer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/team/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        jerseyNumber: Number(jerseyNumber),
        position,
        isCaptain,
      }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error ?? "Gagal menambah pemain.");
    else {
      setFullName("");
      setJerseyNumber("");
      setIsCaptain(false);
      await load();
    }
  }

  async function removePlayer(id: string) {
    if (!confirm("Hapus pemain ini dari roster?")) return;
    const res = await fetch(`/api/team/players/${id}`, { method: "DELETE" });
    if (res.ok) await load();
    else {
      const json = await res.json();
      setError(json.error ?? "Gagal menghapus pemain.");
    }
  }

  if (loading && !data) {
    return (
      <main className="bg-mahaputra-grid min-h-screen px-4 py-12">
        <div className="mx-auto max-w-[1100px] space-y-4">
          <div className="h-24 animate-pulse rounded-xl bg-[#E2E8F0]" />
          <div className="h-64 animate-pulse rounded-xl bg-[#E2E8F0]" />
        </div>
      </main>
    );
  }

  return (
    <main className="bg-mahaputra-grid min-h-screen pb-16">
      <div className="mx-auto max-w-[1100px] px-4 pt-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">Portal Manajer Tim</h1>
            <p className="text-sm text-[#475569]">
              {data?.tournament ? `${data.tournament.name} · ${data.tournament.season}` : "Volly Mahaputra"}
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Lihat Live Score
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
            {error}
          </div>
        )}

        {!data?.team ? (
          <div className="card-mahaputra max-w-2xl p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Registrasi Tim Baru</h2>
            <p className="mt-1 text-sm text-[#475569]">
              Lengkapi data tim dan tautan bukti pembayaran. Admin akan memverifikasi tim sebelum undian 4 Pool.
            </p>

            <form onSubmit={registerTeam} className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Nama Tim *</label>
                <input
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Contoh: Garuda Muda VC"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Singkatan (2-5 huruf)</label>
                <input
                  maxLength={5}
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value.toUpperCase())}
                  placeholder="GRM"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">No. WhatsApp Manajer *</label>
                <input
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">URL Logo Tim (Opsional)</label>
                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">URL Bukti Pembayaran (Opsional)</label>
                <input
                  type="url"
                  value={paymentProofUrl}
                  onChange={(e) => setPaymentProofUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Kirim Pendaftaran Tim
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Team Summary */}
            <div className="card-mahaputra flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-xl font-extrabold text-[#0F172A]">{data.team.name}</h2>
                  <StatusBadge status={data.team.status} />
                </div>
                <p className="mt-1 text-sm text-[#475569]">
                  {data.team.poolName ?? "Belum masuk pool"} · Kontak: {data.team.contactPhone} · Roster:{" "}
                  <span className="font-semibold tabular-nums">{data.players.length}/14</span> pemain
                </p>
              </div>
              {data.team.rosterLocked && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#B45309]">
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Roster Terkunci
                </span>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Roster Management */}
              <div className="card-mahaputra overflow-hidden lg:col-span-7">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
                  <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-[#0F172A]">
                    <Users className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.75} />
                    Roster Pemain ({data.players.length}/14)
                  </h3>
                </div>

                {!data.team.rosterLocked && (
                  <form onSubmit={addPlayer} className="grid gap-3 border-b border-[#E2E8F0] p-4 sm:grid-cols-12">
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nama lengkap pemain"
                      className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm sm:col-span-4"
                    />
                    <input
                      required
                      type="number"
                      min={1}
                      max={99}
                      value={jerseyNumber}
                      onChange={(e) => setJerseyNumber(e.target.value)}
                      placeholder="No (1-99)"
                      className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums sm:col-span-2"
                    />
                    <select
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      className="rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm sm:col-span-3"
                    >
                      {POSITIONS.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-[#475569] sm:col-span-1">
                      <input
                        type="checkbox"
                        checked={isCaptain}
                        onChange={(e) => setIsCaptain(e.target.checked)}
                      />
                      Kapt
                    </label>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] sm:col-span-2"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah
                    </button>
                  </form>
                )}

                <ul className="divide-y divide-[#E2E8F0]">
                  {data.players.length === 0 ? (
                    <li className="p-6 text-center text-sm text-[#64748B]">Belum ada pemain di roster.</li>
                  ) : (
                    data.players.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div className="flex items-center gap-3">
                          <JerseyBadge number={p.jerseyNumber} />
                          <div>
                            <p className="text-sm font-semibold text-[#0F172A]">
                              {p.fullName}{" "}
                              {p.isCaptain && (
                                <span className="ml-1 rounded bg-[#0F172A] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  C
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#64748B]">{p.position}</p>
                          </div>
                        </div>
                        {!data.team?.rosterLocked && (
                          <button
                            onClick={() => removePlayer(p.id)}
                            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                            aria-label="Hapus pemain"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              </div>

              {/* Match Schedule & Lineup Entry */}
              <div className="card-mahaputra overflow-hidden lg:col-span-5">
                <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
                  <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-[#0F172A]">
                    <Calendar className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.75} />
                    Jadwal &amp; Starting Line-up
                  </h3>
                </div>
                <ul className="divide-y divide-[#E2E8F0]">
                  {data.matches.length === 0 ? (
                    <li className="p-6 text-center text-sm text-[#64748B]">
                      Jadwal pertandingan tim Anda belum dirilis.
                    </li>
                  ) : (
                    data.matches.map((m) => (
                      <li key={m.id} className="space-y-2 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#64748B]">
                            {m.matchLabel ?? m.poolName} · {m.court}
                          </span>
                          <StatusBadge status={m.status} />
                        </div>
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {m.homeName} vs {m.awayName}
                        </p>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-xs font-semibold tabular-nums text-[#475569]">
                            Starter: {m.starterCount}/6 {m.lineupLocked ? "· Terkunci" : ""}
                          </span>
                          <Link
                            href={`/team/lineup/${m.id}`}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                              m.status === "scheduled" && !m.lineupLocked
                                ? "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                                : "border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]"
                            }`}
                          >
                            {m.status === "scheduled" && !m.lineupLocked ? "Pilih Starter" : "Lihat Line-up"}
                          </Link>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
