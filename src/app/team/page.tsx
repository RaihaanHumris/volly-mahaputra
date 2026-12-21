"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Lock,
  Plus,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { POSITIONS } from "@/lib/tournament";
import { DashboardShell, KpiCard, type NavItem } from "@/components/DashboardShell";
import { FileUploadField } from "@/components/FileUploadField";
import { JerseyBadge, StatusBadge } from "@/components/StatusBadges";

interface TeamData {
  tournaments: Array<{ id: string; name: string; season: string; status: string; rosterLocked: boolean }>;
  tournament: { id: string; name: string; season: string; status: string; rosterLocked: boolean } | null;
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
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [tab, setTab] = useState<"roster" | "schedule">("roster");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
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
  const [photoUrl, setPhotoUrl] = useState("");
  const [isCaptain, setIsCaptain] = useState(false);

  const load = useCallback(async (overrideTid?: string) => {
    setLoading(true);
    try {
      const tid = overrideTid ?? selectedTournamentId;
      const qs = tid ? `?tournamentId=${encodeURIComponent(tid)}` : "";
      const res = await fetch(`/api/team/me${qs}`, { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Gagal memuat data tim.");
      else {
        setData(json);
        if (!tid && json.tournament?.id) setSelectedTournamentId(json.tournament.id);
        setError(null);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTournamentId]);

  useEffect(() => {
    void load("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(msg: string) {
    setMessage(msg);
    setTimeout(() => setMessage(null), 3500);
  }

  async function registerTeam(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/team/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tournamentId: selectedTournamentId || data?.tournament?.id,
        name: teamName,
        shortName,
        contactPhone,
        logoUrl,
        paymentProofUrl,
      }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error ?? "Gagal mendaftarkan tim.");
    else {
      flash("Tim berhasil didaftarkan! Menunggu verifikasi panitia.");
      await load();
    }
  }

  async function addPlayer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/team/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tournamentId: selectedTournamentId || data?.tournament?.id,
        fullName,
        jerseyNumber: Number(jerseyNumber),
        position,
        isCaptain,
        photoUrl,
      }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error ?? "Gagal menambah pemain.");
    else {
      setFullName("");
      setJerseyNumber("");
      setPhotoUrl("");
      setIsCaptain(false);
      flash("Pemain ditambahkan ke roster.");
      await load();
    }
  }

  async function removePlayer(id: string) {
    if (!confirm("Hapus pemain ini dari roster?")) return;
    const res = await fetch(`/api/team/players/${id}`, { method: "DELETE" });
    if (res.ok) {
      flash("Pemain dihapus dari roster.");
      await load();
    } else setError((await res.json()).error ?? "Gagal menghapus pemain.");
  }

  const navItems: NavItem[] = [
    { id: "roster", label: "Roster Pemain", icon: Users, badge: data?.team ? `${data.players.length}/14` : undefined },
    { id: "schedule", label: "Jadwal & Line-up", icon: Calendar, badge: data?.matches.length },
  ];

  return (
    <DashboardShell
      roleLabel="Manajer Tim"
      title={data?.team ? data.team.name : "Portal Manajer Tim"}
      subtitle={data?.tournament ? `${data.tournament.name} · Musim ${data.tournament.season}` : "Volly Mahaputra"}
      navItems={navItems}
      activeId={tab}
      onSelect={(id) => setTab(id as "roster" | "schedule")}
      onRefresh={() => load()}
      refreshing={loading}
      headerAction={
        data?.tournaments && data.tournaments.length > 1 ? (
          <select
            aria-label="Pilih turnamen"
            value={selectedTournamentId || data.tournament?.id || ""}
            onChange={(e) => {
              setSelectedTournamentId(e.target.value);
              load(e.target.value);
            }}
            className="h-9 max-w-[180px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F172A] sm:max-w-[240px]"
          >
            {data.tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.season})
              </option>
            ))}
          </select>
        ) : undefined
      }
    >
      {error && (
        <div className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
          {error}
        </div>
      )}
      {message && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl bg-[#0F172A] px-4 py-3 text-sm font-semibold text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
          {message}
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-xl bg-[#E2E8F0]" />
          <div className="h-64 animate-pulse rounded-xl bg-[#E2E8F0]" />
        </div>
      ) : !data?.team ? (
        <div className="max-w-2xl rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <h2 className="font-display text-lg font-bold text-[#0F172A]">Registrasi Tim Baru</h2>
          <p className="mt-1 text-sm text-[#475569]">
            Lengkapi data tim dan tautan bukti pembayaran. Admin akan memverifikasi tim sebelum pembagian 4 Pool.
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
              <FileUploadField
                label="Logo Tim (Opsional)"
                value={logoUrl}
                onChange={setLogoUrl}
                accept="image/png,image/jpeg,image/webp"
              />
            </div>
            <div>
              <FileUploadField
                label="Bukti Pembayaran (JPG/PNG/PDF)"
                value={paymentProofUrl}
                onChange={setPaymentProofUrl}
                accept="image/png,image/jpeg,image/webp,application/pdf"
                isPdf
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Status Tim"
              value={data.team.status === "verified" ? "Aktif" : data.team.status === "pending" ? "Pending" : "Ditolak"}
              hint={`Kontak: ${data.team.contactPhone}`}
              icon={Shield}
              tone={data.team.status === "verified" ? "win" : "amber"}
            />
            <KpiCard
              label="Pool"
              value={data.team.poolName ?? "-"}
              hint={data.team.shortName}
              icon={CheckCircle2}
              tone="brand"
            />
            <KpiCard
              label="Roster Pemain"
              value={`${data.players.length}/14`}
              hint={data.team.rosterLocked ? "Roster terkunci" : "Masih bisa ditambah"}
              icon={Users}
            />
            <KpiCard
              label="Jadwal Laga"
              value={data.matches.length}
              hint={`${data.matches.filter((m) => m.status === "scheduled").length} laga mendatang`}
              icon={Calendar}
            />
          </div>

          {tab === "roster" && (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
                <h2 className="font-display text-sm font-bold text-[#0F172A]">Daftar Roster ({data.players.length}/14)</h2>
                {data.team.rosterLocked && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
                    <Lock className="h-3.5 w-3.5" />
                    Roster Terkunci
                  </span>
                )}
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
                    <input type="checkbox" checked={isCaptain} onChange={(e) => setIsCaptain(e.target.checked)} />
                    Kapt
                  </label>
                  <div className="sm:col-span-10">
                    <FileUploadField
                      label="Foto Pemain (Opsional)"
                      value={photoUrl}
                      onChange={setPhotoUrl}
                      accept="image/png,image/jpeg,image/webp"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center justify-center gap-1 self-end rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] sm:col-span-2"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah
                  </button>
                </form>
              )}

              <ul className="divide-y divide-[#E2E8F0]">
                {data.players.length === 0 ? (
                  <li className="p-8 text-center text-sm text-[#64748B]">Belum ada pemain di roster.</li>
                ) : (
                  data.players.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#F8FAFC]">
                      <div className="flex items-center gap-3">
                        <JerseyBadge number={p.jerseyNumber} />
                        <div>
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {p.fullName}{" "}
                            {p.isCaptain && (
                              <span className="ml-1 rounded bg-[#0F172A] px-1.5 py-0.5 text-[10px] font-bold text-white">C</span>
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
          )}

          {tab === "schedule" && (
            <div className="grid gap-4 md:grid-cols-2">
              {data.matches.length === 0 ? (
                <div className="col-span-full rounded-xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
                  Jadwal pertandingan tim Anda belum dirilis.
                </div>
              ) : (
                data.matches.map((m) => (
                  <div key={m.id} className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#64748B]">
                        {m.matchLabel ?? m.poolName} · {m.court}
                      </span>
                      <StatusBadge status={m.status} />
                    </div>
                    <p className="mt-2 font-display text-base font-bold text-[#0F172A]">
                      {m.homeName} <span className="text-[#94A3B8]">vs</span> {m.awayName}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {new Intl.DateTimeFormat("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(m.scheduledAt))}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
                      <span className="text-xs font-semibold tabular-nums text-[#475569]">
                        Starter: {m.starterCount}/6 {m.lineupLocked ? "· Terkunci" : ""}
                      </span>
                      <Link
                        href={`/team/lineup/${m.id}`}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                          m.status === "scheduled" && !m.lineupLocked
                            ? "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                            : "border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]"
                        }`}
                      >
                        {m.status === "scheduled" && !m.lineupLocked ? "Pilih 6 Starter" : "Lihat Line-up"}
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
