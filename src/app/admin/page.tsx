"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  FileText,
  History,
  Shuffle,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import type { MatchSummary, MvpRow, PoolWithStandings, SiteContent } from "@/lib/queries";
import { JerseyBadge, PotmBadge, StatusBadge } from "@/components/StatusBadges";

interface AdminOverview {
  tournament: {
    id: string;
    name: string;
    season: string;
    status: "draft" | "registration" | "active" | "finished";
    thbPdfUrl: string | null;
    rosterLocked: boolean;
    officialMvpPlayerId: string | null;
  } | null;
  content: SiteContent;
  pools: PoolWithStandings[];
  matches: MatchSummary[];
  mvpLeaderboard: MvpRow[];
  teams: Array<{
    id: string;
    name: string;
    shortName: string;
    poolId: string | null;
    poolName: string | null;
    status: "pending" | "verified" | "rejected";
    rosterLocked: boolean;
    contactPhone: string;
    managerEmail: string | null;
    playerCount: number;
  }>;
  referees: Array<{ id: string; name: string; email: string }>;
  auditLogs: Array<{
    id: string;
    matchLabel: string | null;
    actorName: string;
    action: string;
    reason: string | null;
    createdAt: string;
  }>;
}

type Tab = "teams" | "matches" | "mvp" | "audit" | "cms";

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<Tab>("teams");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Override modal
  const [overrideMatch, setOverrideMatch] = useState<MatchSummary | null>(null);
  const [ovHomeSets, setOvHomeSets] = useState(0);
  const [ovAwaySets, setOvAwaySets] = useState(0);
  const [ovStatus, setOvStatus] = useState<"scheduled" | "live" | "finished">("finished");
  const [ovReason, setOvReason] = useState("");

  // CMS form
  const [cms, setCms] = useState<SiteContent | null>(null);
  const [tName, setTName] = useState("");
  const [tThb, setTThb] = useState("");
  const [tStatus, setTStatus] = useState<"draft" | "registration" | "active" | "finished">("active");
  const [tRosterLocked, setTRosterLocked] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Gagal memuat dashboard admin.");
        return;
      }
      setData(json);
      setCms(json.content);
      setTName(json.tournament?.name ?? "");
      setTThb(json.tournament?.thbPdfUrl ?? "");
      setTStatus(json.tournament?.status ?? "active");
      setTRosterLocked(Boolean(json.tournament?.rosterLocked));
      setError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function flash(msg: string) {
    setMessage(msg);
    setTimeout(() => setMessage(null), 4000);
  }

  async function updateTeam(id: string, payload: Record<string, unknown>) {
    const res = await fetch(`/api/admin/teams/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      flash("Data tim diperbarui.");
      await load();
    } else {
      setError((await res.json()).error ?? "Gagal memperbarui tim.");
    }
  }

  async function autoDraw() {
    if (!confirm("Acak ulang seluruh tim terverifikasi ke dalam 4 Pool?")) return;
    const res = await fetch("/api/admin/pools/auto-draw", { method: "POST" });
    const json = await res.json();
    if (res.ok) {
      flash(`Auto-draw selesai (${json.assigned} tim).`);
      await load();
    } else setError(json.error ?? "Gagal melakukan auto-draw.");
  }

  async function generateRoundRobin() {
    const res = await fetch("/api/admin/matches/generate-round-robin", { method: "POST" });
    const json = await res.json();
    if (res.ok) {
      flash(`Berhasil membuat ${json.created} jadwal penyisihan.`);
      await load();
    } else setError(json.error ?? "Gagal membuat jadwal.");
  }

  async function generateKnockout() {
    const res = await fetch("/api/admin/matches/generate-knockout", { method: "POST" });
    const json = await res.json();
    if (res.ok) {
      flash("Bagan Perempat Final otomatis dibuat dari klasemen 4 pool.");
      await load();
    } else setError(json.error ?? "Gagal membuat bagan gugur.");
  }

  async function assignReferee(matchId: string, refereeUserId: string) {
    const res = await fetch(`/api/admin/matches/${matchId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refereeUserId: refereeUserId || null }),
    });
    if (res.ok) {
      flash("Penugasan wasit diperbarui.");
      await load();
    }
  }

  async function submitOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!overrideMatch) return;
    const res = await fetch(`/api/admin/matches/${overrideMatch.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        override: {
          homeSets: ovHomeSets,
          awaySets: ovAwaySets,
          status: ovStatus,
          reason: ovReason,
        },
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setOverrideMatch(null);
      setOvReason("");
      flash("Override skor berhasil dicatat ke audit log.");
      await load();
    } else setError(json.error ?? "Gagal override skor.");
  }

  async function finalizeMvp(playerId: string) {
    const res = await fetch("/api/admin/mvp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId }),
    });
    if (res.ok) {
      flash("MVP Resmi Turnamen berhasil ditetapkan.");
      await load();
    }
  }

  async function saveCms(e: React.FormEvent) {
    e.preventDefault();
    if (!cms) return;
    const res = await fetch("/api/admin/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tournamentName: tName,
        status: tStatus,
        thbPdfUrl: tThb,
        rosterLocked: tRosterLocked,
        ...cms,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      flash("Konten Landing Page & pengaturan turnamen disimpan.");
      await load();
    } else setError(json.error ?? "Gagal menyimpan CMS.");
  }

  if (loading && !data) {
    return (
      <main className="bg-mahaputra-grid min-h-screen px-4 py-12">
        <div className="mx-auto max-w-[1200px] space-y-4">
          <div className="h-20 animate-pulse rounded-xl bg-[#E2E8F0]" />
          <div className="h-80 animate-pulse rounded-xl bg-[#E2E8F0]" />
        </div>
      </main>
    );
  }

  return (
    <main className="bg-mahaputra-grid min-h-screen pb-16">
      <div className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">Dashboard Admin Panitia</h1>
            <p className="text-sm text-[#475569]">
              Verifikasi tim, undian 4 pool, generator jadwal, override skor, MVP, &amp; CMS.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A]"
          >
            Lihat Portal Publik
          </Link>
        </div>

        {message && (
          <div className="mb-4 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-sm font-semibold text-[#15803D]">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-sm font-semibold text-[#DC2626]">
            {error}
          </div>
        )}

        {/* Quick Action Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { id: "teams", label: "Tim & Pool", icon: Users },
            { id: "matches", label: "Jadwal & Wasit", icon: Calendar },
            { id: "mvp", label: "Finalisasi MVP", icon: Trophy },
            { id: "audit", label: "Audit Log", icon: History },
            { id: "cms", label: "CMS Landing Page", icon: FileText },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as Tab)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold ${
                tab === item.id
                  ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
              }`}
            >
              <item.icon className="h-4 w-4" strokeWidth={1.75} />
              {item.label}
            </button>
          ))}
        </div>

        {tab === "teams" && data && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={autoDraw}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Shuffle className="h-4 w-4" />
                Auto-Draw 4 Pool
              </button>
            </div>
            <div className="card-mahaputra overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold uppercase text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">Tim</th>
                      <th className="px-3 py-3">Roster</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Pool</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {data.teams.map((t) => (
                      <tr key={t.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#0F172A]">{t.name}</p>
                          <p className="text-xs text-[#64748B]">{t.managerEmail ?? t.contactPhone}</p>
                        </td>
                        <td className="px-3 py-3 tabular-nums text-[#475569]">{t.playerCount} pemain</td>
                        <td className="px-3 py-3">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={t.poolId ?? ""}
                            onChange={(e) => updateTeam(t.id, { poolId: e.target.value || null })}
                            className="rounded-md border border-[#CBD5E1] px-2 py-1 text-xs"
                          >
                            <option value="">Belum ada</option>
                            {data.pools.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            {t.status !== "verified" && (
                              <button
                                onClick={() => updateTeam(t.id, { status: "verified" })}
                                className="rounded-md bg-[#15803D] px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                Verifikasi
                              </button>
                            )}
                            <button
                              onClick={() => updateTeam(t.id, { rosterLocked: !t.rosterLocked })}
                              className="rounded-md border border-[#CBD5E1] px-2.5 py-1 text-xs font-semibold text-[#475569]"
                            >
                              {t.rosterLocked ? "Buka Roster" : "Kunci Roster"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "matches" && data && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={generateRoundRobin}
                className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
              >
                Generator Jadwal Round-Robin (24 Laga)
              </button>
              <button
                onClick={generateKnockout}
                className="rounded-lg border border-[#1D4ED8] bg-white px-4 py-2 text-sm font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
              >
                Auto-Seed Perempat Final (1A vs 2B)
              </button>
            </div>

            <div className="card-mahaputra overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold uppercase text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">Laga</th>
                      <th className="px-3 py-3">Pertandingan</th>
                      <th className="px-3 py-3 text-center">Skor Set</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Wasit</th>
                      <th className="px-4 py-3 text-right">Override</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {data.matches.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3 text-xs text-[#64748B]">
                          <p className="font-semibold text-[#0F172A]">{m.matchLabel ?? m.poolName}</p>
                          <p>{m.court}</p>
                        </td>
                        <td className="px-3 py-3 font-medium text-[#0F172A]">
                          {m.homeTeamName} vs {m.awayTeamName}
                        </td>
                        <td className="px-3 py-3 text-center font-display font-bold tabular-nums">
                          {m.homeSets} - {m.awaySets}
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge status={m.status} isWo={m.isWo} />
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={m.refereeUserId ?? ""}
                            onChange={(e) => assignReferee(m.id, e.target.value)}
                            className="rounded-md border border-[#CBD5E1] px-2 py-1 text-xs"
                          >
                            <option value="">Belum ditugaskan</option>
                            {data.referees.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              setOverrideMatch(m);
                              setOvHomeSets(m.homeSets);
                              setOvAwaySets(m.awaySets);
                              setOvStatus(m.status);
                            }}
                            className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]"
                          >
                            Override
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "mvp" && data && (
          <div className="card-mahaputra overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold uppercase text-[#475569]">
                <tr>
                  <th className="px-4 py-3">Pemain</th>
                  <th className="px-3 py-3 text-center">POTM</th>
                  <th className="px-3 py-3 text-center">Poin</th>
                  <th className="px-3 py-3 text-center">Set Starter</th>
                  <th className="px-3 py-3 text-center">Indeks MVP</th>
                  <th className="px-4 py-3 text-right">Keputusan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.mvpLeaderboard.slice(0, 15).map((r) => (
                  <tr key={r.playerId}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <JerseyBadge number={r.jerseyNumber} active={r.isOfficialMvp} />
                        <div>
                          <p className="font-semibold text-[#0F172A]">{r.playerName}</p>
                          <p className="text-xs text-[#64748B]">{r.teamName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">{r.potmCount}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{r.points}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{r.starterSets}</td>
                    <td className="px-3 py-3 text-center font-extrabold tabular-nums text-[#1D4ED8]">{r.mvpScore}</td>
                    <td className="px-4 py-3 text-right">
                      {r.isOfficialMvp ? (
                        <PotmBadge label="MVP RESMI" />
                      ) : (
                        <button
                          onClick={() => finalizeMvp(r.playerId)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]"
                        >
                          <Star className="h-3.5 w-3.5" />
                          Tetapkan MVP
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "audit" && data && (
          <div className="card-mahaputra overflow-hidden">
            <ul className="divide-y divide-[#E2E8F0]">
              {data.auditLogs.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-[#0F172A]">
                      {l.action} {l.matchLabel ? `· ${l.matchLabel}` : ""}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {l.actorName} — {l.reason ?? "-"}
                    </p>
                  </div>
                  <span className="text-xs tabular-nums text-[#94A3B8]">
                    {new Intl.DateTimeFormat("id-ID", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(new Date(l.createdAt))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {tab === "cms" && cms && (
          <form onSubmit={saveCms} className="card-mahaputra grid gap-4 p-6 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Nama Turnamen</label>
              <input
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Status Turnamen</label>
              <select
                value={tStatus}
                onChange={(e) => setTStatus(e.target.value as typeof tStatus)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                <option value="draft">Draft</option>
                <option value="registration">Pendaftaran</option>
                <option value="active">Aktif</option>
                <option value="finished">Selesai</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">URL PDF THB Voli Indoor</label>
              <input
                value={tThb}
                onChange={(e) => setTThb(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={tRosterLocked}
                  onChange={(e) => setTRosterLocked(e.target.checked)}
                />
                Kunci seluruh roster tim (pasca Technical Meeting)
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Judul Hero</label>
              <input
                value={cms.heroTitle}
                onChange={(e) => setCms({ ...cms, heroTitle: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Subjudul Hero</label>
              <textarea
                rows={2}
                value={cms.heroSubtitle}
                onChange={(e) => setCms({ ...cms, heroSubtitle: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Pengumuman Atas</label>
              <input
                value={cms.announcement ?? ""}
                onChange={(e) => setCms({ ...cms, announcement: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Profil Klub</label>
              <textarea
                rows={3}
                value={cms.aboutBody}
                onChange={(e) => setCms({ ...cms, aboutBody: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Nama GOR</label>
              <input
                value={cms.gorName}
                onChange={(e) => setCms({ ...cms, gorName: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Alamat GOR</label>
              <input
                value={cms.gorAddress}
                onChange={(e) => setCms({ ...cms, gorAddress: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
              >
                Simpan Perubahan CMS
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Override Modal */}
      {overrideMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <form onSubmit={submitOverride} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Override Skor Darurat</h2>
            <p className="mt-1 text-xs text-[#64748B]">
              {overrideMatch.homeTeamName} vs {overrideMatch.awayTeamName}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Set {overrideMatch.homeShortName}</label>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={ovHomeSets}
                  onChange={(e) => setOvHomeSets(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Set {overrideMatch.awayShortName}</label>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={ovAwaySets}
                  onChange={(e) => setOvAwaySets(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold">Status</label>
              <select
                value={ovStatus}
                onChange={(e) => setOvStatus(e.target.value as typeof ovStatus)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                <option value="scheduled">Terjadwal</option>
                <option value="live">Live</option>
                <option value="finished">Selesai</option>
              </select>
            </div>
            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold">Alasan Wajib (Audit Log)</label>
              <textarea
                required
                minLength={5}
                rows={2}
                value={ovReason}
                onChange={(e) => setOvReason(e.target.value)}
                placeholder="Contoh: Koreksi kesalahan input meja wasit atas berita acara..."
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setOverrideMatch(null)}
                className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-lg bg-[#B45309] py-2 text-sm font-semibold text-white">
                Simpan Override
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
