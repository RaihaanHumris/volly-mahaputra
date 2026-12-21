"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  Pencil,
  Plus,
  Printer,
  Radio,
  Search,
  Shuffle,
  Star,
  Trash2,
  Trophy,
  UserCog,
  Users,
  X,
} from "lucide-react";
import type { MatchSummary, MvpRow, PoolWithStandings, SiteContent, TournamentListItem } from "@/lib/queries";
import { DashboardShell, KpiCard, type NavItem } from "@/components/DashboardShell";
import { FileUploadField } from "@/components/FileUploadField";
import { JerseyBadge, LiveBadge, PotmBadge, StatusBadge } from "@/components/StatusBadges";

interface AdminOverview {
  tournaments: TournamentListItem[];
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

type Tab = "overview" | "tournaments" | "teams" | "matches" | "users" | "mvp" | "audit" | "cms";

interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "referee";
  isActive: boolean;
  createdAt: string;
}

const ACTION_BADGE: Record<string, string> = {
  admin_override: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
  set_wo: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  finalize_match: "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]",
  finalize_mvp: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  auto_draw: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  generate_schedule: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  generate_knockout: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  create_tournament: "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]",
  delete_tournament: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
};

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [tab, setTab] = useState<Tab>("overview");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Managed users (referees & admins)
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [nuName, setNuName] = useState("");
  const [nuEmail, setNuEmail] = useState("");
  const [nuPassword, setNuPassword] = useState("");
  const [nuRole, setNuRole] = useState<"referee" | "admin">("referee");
  const [resetUser, setResetUser] = useState<ManagedUser | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  // Create tournament modal
  const [newTOpen, setNewTOpen] = useState(false);
  const [ntName, setNtName] = useState("");
  const [ntSeason, setNtSeason] = useState("2026");
  const [ntStatus, setNtStatus] = useState<"draft" | "registration" | "active" | "finished">("registration");
  const [ntThb, setNtThb] = useState("");

  // Edit tournament modal (rename, season, status, THB PDF, lock roster)
  const [editT, setEditT] = useState<TournamentListItem | null>(null);
  const [etName, setEtName] = useState("");
  const [etSeason, setEtSeason] = useState("");
  const [etStatus, setEtStatus] = useState<"draft" | "registration" | "active" | "finished">("active");
  const [etThb, setEtThb] = useState("");
  const [etLocked, setEtLocked] = useState(false);

  // Filters
  const [teamQuery, setTeamQuery] = useState("");
  const [teamStatusFilter, setTeamStatusFilter] = useState("all");
  const [matchQuery, setMatchQuery] = useState("");
  const [matchStatusFilter, setMatchStatusFilter] = useState("all");

  // Override modal
  const [overrideMatch, setOverrideMatch] = useState<MatchSummary | null>(null);
  const [ovHomeSets, setOvHomeSets] = useState(0);
  const [ovAwaySets, setOvAwaySets] = useState(0);
  const [ovStatus, setOvStatus] = useState<"scheduled" | "live" | "finished">("finished");
  const [ovReason, setOvReason] = useState("");

  // Create custom match modal
  const [createOpen, setCreateOpen] = useState(false);
  const [cmPhase, setCmPhase] = useState<"pool" | "quarterfinal" | "semifinal" | "third_place" | "final">("semifinal");
  const [cmLabel, setCmLabel] = useState("Semifinal 1");
  const [cmHomeId, setCmHomeId] = useState("");
  const [cmAwayId, setCmAwayId] = useState("");
  const [cmRefId, setCmRefId] = useState("");
  const [cmCourt, setCmCourt] = useState("Lapangan 1");
  const [cmDate, setCmDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });

  // CMS form
  const [cms, setCms] = useState<SiteContent | null>(null);
  const [tName, setTName] = useState("");
  const [tThb, setTThb] = useState("");
  const [tStatus, setTStatus] = useState<"draft" | "registration" | "active" | "finished">("active");
  const [tRosterLocked, setTRosterLocked] = useState(false);

  const load = useCallback(async (overrideTid?: string) => {
    setLoading(true);
    try {
      const tid = overrideTid !== undefined ? overrideTid : selectedTournamentId;
      const qs = tid ? `?tournamentId=${encodeURIComponent(tid)}` : "";
      const [res, uRes] = await Promise.all([
        fetch(`/api/admin/overview${qs}`, { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }),
      ]);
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
      if (uRes.ok) {
        const uJson = await uRes.json();
        setManagedUsers(uJson.users ?? []);
      }
      if (json.tournament?.id && (!tid || overrideTid !== undefined)) {
        setSelectedTournamentId(json.tournament.id);
      }
      setCms(json.content);
      setTName(json.tournament?.name ?? "");
      setTThb(json.tournament?.thbPdfUrl ?? "");
      setTStatus(json.tournament?.status ?? "active");
      setTRosterLocked(Boolean(json.tournament?.rosterLocked));
      setError(null);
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
    setTimeout(() => setMessage(null), 4000);
  }

  async function updateTeam(id: string, payload: Record<string, unknown>) {
    const res = await fetch(`/api/admin/teams/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      flash("Data tim berhasil diperbarui.");
      await load();
    } else setError((await res.json()).error ?? "Gagal memperbarui tim.");
  }

  async function createTournament(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/tournaments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: ntName, season: ntSeason, status: ntStatus, thbPdfUrl: ntThb }),
    });
    const json = await res.json();
    if (res.ok) {
      setNewTOpen(false);
      setNtName("");
      setNtThb("");
      flash("Turnamen baru berhasil dibuat beserta 4 pool default.");
      await load(json.tournament.id);
    } else setError(json.error ?? "Gagal membuat turnamen.");
  }

  async function updateTournamentStatus(id: string, status: "draft" | "registration" | "active" | "finished") {
    const res = await fetch(`/api/admin/tournaments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      flash("Status turnamen diperbarui.");
      await load();
    } else setError((await res.json()).error ?? "Gagal memperbarui status turnamen.");
  }

  function openEditTournament(t: TournamentListItem) {
    setEditT(t);
    setEtName(t.name);
    setEtSeason(t.season);
    setEtStatus(t.status);
    setEtThb(t.thbPdfUrl ?? "");
    setEtLocked(Boolean(t.rosterLocked));
  }

  async function saveEditTournament(e: React.FormEvent) {
    e.preventDefault();
    if (!editT) return;
    const res = await fetch(`/api/admin/tournaments/${editT.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: etName,
        season: etSeason,
        status: etStatus,
        thbPdfUrl: etThb,
        rosterLocked: etLocked,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setEditT(null);
      flash("Nama & pengaturan turnamen berhasil disimpan.");
      await load();
    } else setError(json.error ?? "Gagal memperbarui turnamen.");
  }

  async function deleteTournament(id: string, name: string) {
    if (!confirm(`Hapus turnamen "${name}" beserta seluruh tim dan jadwalnya?`)) return;
    const res = await fetch(`/api/admin/tournaments/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok) {
      flash(`Turnamen "${name}" dihapus.`);
      await load(id === selectedTournamentId ? "" : selectedTournamentId);
    } else setError(json.error ?? "Gagal menghapus turnamen.");
  }

  async function autoDraw() {
    if (!confirm("Acak ulang seluruh tim terverifikasi ke dalam 4 Pool?")) return;
    const res = await fetch("/api/admin/pools/auto-draw", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tournamentId: data?.tournament?.id }),
    });
    const json = await res.json();
    if (res.ok) {
      flash(`Auto-draw selesai (${json.assigned} tim terbagi merata).`);
      await load();
    } else setError(json.error ?? "Gagal melakukan auto-draw.");
  }

  async function generateRoundRobin() {
    const res = await fetch("/api/admin/matches/generate-round-robin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tournamentId: data?.tournament?.id }),
    });
    const json = await res.json();
    if (res.ok) {
      flash(`Berhasil membuat ${json.created} jadwal penyisihan baru.`);
      await load();
    } else setError(json.error ?? "Gagal membuat jadwal.");
  }

  async function generateKnockout() {
    const res = await fetch("/api/admin/matches/generate-knockout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tournamentId: data?.tournament?.id }),
    });
    const json = await res.json();
    if (res.ok) {
      flash("Bagan Perempat Final otomatis dibuat dari klasemen 4 pool.");
      await load();
    } else setError(json.error ?? "Gagal membuat bagan gugur.");
  }

  async function advanceKnockout(stage: "semifinal" | "finals") {
    const res = await fetch("/api/admin/matches/advance-knockout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tournamentId: data?.tournament?.id, stage }),
    });
    const json = await res.json();
    if (res.ok) {
      flash(stage === "semifinal" ? "Pemenang QF otomatis masuk Semifinal." : "Final & Juara 3 otomatis dibuat.");
      await load();
    } else setError(json.error ?? "Gagal memproses babak gugur.");
  }

  async function createManagedUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nuName, email: nuEmail, password: nuPassword, role: nuRole }),
    });
    const json = await res.json();
    if (res.ok) {
      setUserModalOpen(false);
      setNuName("");
      setNuEmail("");
      setNuPassword("");
      flash("Akun baru berhasil dibuat.");
      await load();
    } else setError(json.error ?? "Gagal membuat akun.");
  }

  async function toggleUserActive(u: ManagedUser) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const json = await res.json();
    if (res.ok) {
      flash(`Akun ${u.name} ${!u.isActive ? "diaktifkan" : "dinonaktifkan"}.`);
      await load();
    } else setError(json.error ?? "Gagal mengubah status akun.");
  }

  async function submitResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetUser) return;
    const res = await fetch(`/api/admin/users/${resetUser.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: resetPassword }),
    });
    const json = await res.json();
    if (res.ok) {
      setResetUser(null);
      setResetPassword("");
      flash(`Password ${resetUser.name} berhasil direset.`);
    } else setError(json.error ?? "Gagal mereset password.");
  }

  async function createCustomMatch(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tournamentId: data?.tournament?.id,
        phase: cmPhase,
        matchLabel: cmLabel,
        homeTeamId: cmHomeId,
        awayTeamId: cmAwayId,
        refereeUserId: cmRefId || null,
        court: cmCourt,
        scheduledAt: new Date(cmDate).toISOString(),
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setCreateOpen(false);
      flash("Pertandingan manual berhasil ditambahkan.");
      await load();
    } else setError(json.error ?? "Gagal menambah pertandingan.");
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
      body: JSON.stringify({ tournamentId: data?.tournament?.id, playerId }),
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
        tournamentId: data?.tournament?.id,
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

  const verifiedTeams = useMemo(() => (data?.teams ?? []).filter((t) => t.status === "verified"), [data]);
  const pendingTeams = useMemo(() => (data?.teams ?? []).filter((t) => t.status === "pending"), [data]);
  const liveMatches = useMemo(() => (data?.matches ?? []).filter((m) => m.status === "live"), [data]);
  const finishedMatches = useMemo(() => (data?.matches ?? []).filter((m) => m.status === "finished"), [data]);

  const filteredTeams = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    return (data?.teams ?? []).filter((t) => {
      if (teamStatusFilter !== "all" && t.status !== teamStatusFilter) return false;
      if (q && !`${t.name} ${t.shortName} ${t.poolName ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, teamQuery, teamStatusFilter]);

  const filteredMatches = useMemo(() => {
    const q = matchQuery.trim().toLowerCase();
    return (data?.matches ?? []).filter((m) => {
      if (matchStatusFilter !== "all" && m.status !== matchStatusFilter) return false;
      if (q && !`${m.homeTeamName} ${m.awayTeamName} ${m.matchLabel ?? ""} ${m.court}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data, matchQuery, matchStatusFilter]);

  const navItems: NavItem[] = [
    { id: "overview", label: "Ringkasan", icon: LayoutDashboard },
    { id: "tournaments", label: "Daftar Turnamen", icon: Layers, badge: data?.tournaments.length },
    {
      id: "teams",
      label: "Tim & 4 Pool",
      icon: Users,
      badge: pendingTeams.length > 0 ? pendingTeams.length : data?.teams.length,
    },
    {
      id: "matches",
      label: "Jadwal & Wasit",
      icon: Calendar,
      badge: liveMatches.length > 0 ? `${liveMatches.length} LIVE` : data?.matches.length,
    },
    { id: "users", label: "Akun & Wasit", icon: UserCog, badge: managedUsers.length || undefined },
    { id: "mvp", label: "MVP & Penghargaan", icon: Trophy },
    { id: "audit", label: "Audit Log", icon: History, badge: data?.auditLogs.length },
    { id: "cms", label: "CMS Landing Page", icon: FileText },
  ];

  const tabHeaderMeta: Record<Tab, { title: string; subtitle: string }> = {
    overview: {
      title: "Ringkasan Turnamen",
      subtitle: data?.tournament ? `${data.tournament.name} · Musim ${data.tournament.season}` : "Panel Kontrol Panitia Pusat",
    },
    tournaments: {
      title: "Manajemen Banyak Turnamen",
      subtitle: "Buat, kelola, dan beralih antar turnamen bola voli dari satu panel.",
    },
    teams: { title: "Manajemen Tim & 4 Pool", subtitle: "Verifikasi peserta, kunci roster, dan pembagian pool." },
    matches: { title: "Jadwal, Wasit & Override", subtitle: "Kelola jadwal penyisihan, fase gugur, dan koreksi skor darurat." },
    users: { title: "Manajemen Akun & Wasit", subtitle: "Tambah wasit/admin, reset password, atau nonaktifkan akun." },
    mvp: { title: "Pemain Terbaik (MVP)", subtitle: "Validasi peringkat otomatis dan tetapkan MVP resmi turnamen." },
    audit: { title: "Audit Log Aktivitas", subtitle: "Riwayat lengkap tindakan wasit, panitia, dan override skor." },
    cms: { title: "CMS Landing Page", subtitle: "Perbarui informasi publik, pengumuman, lokasi GOR, dan PDF THB." },
  };

  return (
    <DashboardShell
      roleLabel="Admin Panitia"
      title={tabHeaderMeta[tab].title}
      subtitle={tabHeaderMeta[tab].subtitle}
      navItems={navItems}
      activeId={tab}
      onSelect={(id) => setTab(id as Tab)}
      onRefresh={() => load()}
      refreshing={loading}
      headerAction={
        <div className="flex items-center gap-2">
          {data && data.tournaments.length > 0 && (
            <select
              aria-label="Pilih turnamen aktif"
              value={selectedTournamentId || data.tournament?.id || ""}
              onChange={(e) => {
                setSelectedTournamentId(e.target.value);
                void load(e.target.value);
              }}
              className="hidden h-9 max-w-[210px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F172A] sm:block"
            >
              {data.tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.season})
                </option>
              ))}
            </select>
          )}
          {tab === "tournaments" && (
            <button
              onClick={() => setNewTOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Turnamen Baru</span>
            </button>
          )}
          {tab === "users" && (
            <button
              onClick={() => setUserModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Tambah Akun</span>
            </button>
          )}
          {tab === "matches" && (
            <button
              onClick={() => {
                if (verifiedTeams.length >= 2) {
                  setCmHomeId(verifiedTeams[0].id);
                  setCmAwayId(verifiedTeams[1].id);
                }
                setCreateOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Tambah Laga</span>
            </button>
          )}
        </div>
      }
    >
      {/* Inline error banner */}
      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="rounded p-1 hover:bg-white/60">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Floating toast notification */}
      {message && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#0F172A] px-4 py-3 text-sm font-semibold text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
          {message}
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-[#E2E8F0]" />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-xl bg-[#E2E8F0]" />
        </div>
      ) : data ? (
        <>
          {/* KPI Strip (visible on Overview and Teams/Matches) */}
          {(tab === "overview" || tab === "teams" || tab === "matches") && (
            <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Tim Terverifikasi"
                value={`${verifiedTeams.length}/${data.teams.length}`}
                hint={pendingTeams.length > 0 ? `${pendingTeams.length} menunggu verifikasi` : "Semua tim sudah diverifikasi"}
                icon={Users}
                tone="brand"
              />
              <KpiCard
                label="Laga Selesai"
                value={`${finishedMatches.length}/${data.matches.length}`}
                hint={data.matches.length > 0 ? `${Math.round((finishedMatches.length / data.matches.length) * 100)}% progres turnamen` : "Jadwal belum dibuat"}
                icon={Activity}
                tone="win"
              />
              <KpiCard
                label="Pertandingan Live"
                value={liveMatches.length}
                hint={liveMatches.length > 0 ? `${liveMatches[0].homeShortName} vs ${liveMatches[0].awayShortName}` : "Tidak ada laga aktif"}
                icon={Radio}
                tone={liveMatches.length > 0 ? "live" : "default"}
              />
              <KpiCard
                label="Pemimpin MVP"
                value={data.mvpLeaderboard[0]?.mvpScore ?? 0}
                hint={data.mvpLeaderboard[0]?.playerName ?? "Belum ada statistik"}
                icon={Trophy}
                tone="amber"
              />
            </div>
          )}

          {/* TAB: OVERVIEW */}
          {tab === "overview" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                {/* Quick Actions */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <h2 className="font-display text-sm font-bold text-[#0F172A]">Aksi Cepat Panitia</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">Jalankan operasional turnamen dalam satu klik.</p>
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    <button
                      onClick={autoDraw}
                      className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left hover:border-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">Auto-Draw 4 Pool</p>
                        <p className="text-xs text-[#64748B]">Bagi rata tim terverifikasi</p>
                      </div>
                      <Shuffle className="h-5 w-5 text-[#1D4ED8]" />
                    </button>
                    <button
                      onClick={generateRoundRobin}
                      className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left hover:border-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">Generator Round-Robin</p>
                        <p className="text-xs text-[#64748B]">Buat 24 laga penyisihan</p>
                      </div>
                      <Calendar className="h-5 w-5 text-[#1D4ED8]" />
                    </button>
                    <button
                      onClick={generateKnockout}
                      className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left hover:border-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">Seed Perempat Final</p>
                        <p className="text-xs text-[#64748B]">Otomatis 1A vs 2B dst.</p>
                      </div>
                      <Trophy className="h-5 w-5 text-[#1D4ED8]" />
                    </button>
                    <button
                      onClick={() => setTab("cms")}
                      className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left hover:border-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">Edit Landing Page</p>
                        <p className="text-xs text-[#64748B]">Pengumuman, GOR, PDF THB</p>
                      </div>
                      <FileText className="h-5 w-5 text-[#1D4ED8]" />
                    </button>
                  </div>
                </div>

                {/* Live Matches Monitor */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-[#0F172A]">Monitor Pertandingan Live</h2>
                    <button
                      onClick={() => setTab("matches")}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Semua Jadwal →
                    </button>
                  </div>
                  {liveMatches.length === 0 ? (
                    <p className="rounded-lg bg-[#F8FAFC] p-5 text-center text-sm text-[#64748B]">
                      Tidak ada laga berstatus LIVE saat ini.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {liveMatches.map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/40 p-4"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <LiveBadge setNumber={m.currentSetNumber} />
                              <span className="text-xs font-medium text-[#475569]">
                                {m.poolName ?? m.matchLabel} · {m.court}
                              </span>
                            </div>
                            <p className="mt-1.5 font-display text-sm font-bold text-[#0F172A]">
                              {m.homeTeamName} ({m.homeSets}) vs {m.awayTeamName} ({m.awaySets})
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-display text-xl font-extrabold tabular-nums text-[#0F172A]">
                              {m.currentHomePoints} - {m.currentAwayPoints}
                            </span>
                            <Link
                              href={`/referee/match/${m.id}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Scorer <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pool Readiness */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <h2 className="mb-4 font-display text-sm font-bold text-[#0F172A]">Kesiapan 4 Pool</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {data.pools.map((p) => {
                      const pct = Math.min(100, Math.round((p.standings.length / 4) * 100));
                      return (
                        <div key={p.id} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-[#0F172A]">{p.name}</span>
                            <span className="tabular-nums text-[#475569]">{p.standings.length}/4 tim</span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E2E8F0]">
                            <div className="h-full rounded-full bg-[#1D4ED8]" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="mt-2 truncate text-[11px] text-[#64748B]">
                            Pemimpin: {p.standings[0]?.teamName ?? "-"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Activity Feed */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-[#0F172A]">Aktivitas Terbaru</h2>
                  <button onClick={() => setTab("audit")} className="text-xs font-semibold text-[#1D4ED8] hover:underline">
                    Lihat Semua
                  </button>
                </div>
                <ul className="space-y-3">
                  {data.auditLogs.slice(0, 8).map((l) => (
                    <li key={l.id} className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3 last:border-0 last:pb-0">
                      <div className="min-w-0">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            ACTION_BADGE[l.action] ?? "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
                          }`}
                        >
                          {l.action}
                        </span>
                        <p className="mt-1 text-xs font-semibold text-[#0F172A]">{l.reason ?? "-"}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {l.actorName} {l.matchLabel ? `· ${l.matchLabel}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] tabular-nums text-[#94A3B8]">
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
            </div>
          )}

          {/* TAB: TOURNAMENTS */}
          {tab === "tournaments" && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {data.tournaments.map((t) => {
                  const isCurrent = t.id === data.tournament?.id;
                  return (
                    <div
                      key={t.id}
                      className={`flex flex-col justify-between rounded-xl border bg-white p-5 ${
                        isCurrent ? "border-[#1D4ED8] ring-1 ring-[#1D4ED8]/20" : "border-[#E2E8F0]"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#475569]">
                            Musim {t.season}
                          </span>
                          <select
                            aria-label={`Status ${t.name}`}
                            value={t.status}
                            onChange={(e) => updateTournamentStatus(t.id, e.target.value as typeof t.status)}
                            className="rounded-md border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0F172A]"
                          >
                            <option value="draft">Draft</option>
                            <option value="registration">Pendaftaran</option>
                            <option value="active">Aktif</option>
                            <option value="finished">Selesai</option>
                          </select>
                        </div>
                        <h3 className="mt-3 font-display text-base font-extrabold text-[#0F172A]">{t.name}</h3>
                        <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#64748B]">
                          <span className="tabular-nums font-semibold text-[#0F172A]">{t.teamCount} Tim</span>
                          <span className="tabular-nums font-semibold text-[#0F172A]">{t.matchCount} Laga</span>
                          {t.liveCount > 0 && (
                            <span className="font-bold text-[#DC2626]">{t.liveCount} LIVE</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-3">
                        <button
                          onClick={() => {
                            setSelectedTournamentId(t.id);
                            void load(t.id);
                            setTab("overview");
                          }}
                          className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            isCurrent
                              ? "bg-[#EFF6FF] text-[#1D4ED8]"
                              : "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                          }`}
                        >
                          {isCurrent ? "Sedang Dikelola" : "Kelola"}
                        </button>
                        <button
                          onClick={() => openEditTournament(t)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                          title="Edit nama & pengaturan turnamen"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <Link
                          href={`/?t=${t.id}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Publik
                        </Link>
                        {data.tournaments.length > 1 && (
                          <button
                            onClick={() => deleteTournament(t.id, t.name)}
                            className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-1.5 text-[#DC2626]"
                            aria-label="Hapus turnamen"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                <button
                  onClick={() => setNewTOpen(true)}
                  className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#CBD5E1] bg-white/60 p-6 text-center hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/40"
                >
                  <Plus className="h-7 w-7 text-[#1D4ED8]" />
                  <p className="mt-2 font-display text-sm font-bold text-[#0F172A]">Buat Turnamen Baru</p>
                  <p className="mt-1 text-xs text-[#64748B]">Otomatis membuat Pool A–D siap pakai</p>
                </button>
              </div>
            </div>
          )}

          {/* TAB: TEAMS */}
          {tab === "teams" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
                  <input
                    value={teamQuery}
                    onChange={(e) => setTeamQuery(e.target.value)}
                    placeholder="Cari nama tim atau pool..."
                    className="w-full rounded-lg border border-[#CBD5E1] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: "all", label: "Semua" },
                    { id: "pending", label: "Menunggu" },
                    { id: "verified", label: "Terverifikasi" },
                    { id: "rejected", label: "Ditolak" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setTeamStatusFilter(f.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        teamStatusFilter === f.id
                          ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-[#E2E8F0] bg-white text-[#475569]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <button
                    onClick={autoDraw}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Auto-Draw 4 Pool
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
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
                      {filteredTeams.map((t) => (
                        <tr key={t.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#0F172A]">{t.name}</p>
                            <p className="text-xs text-[#64748B]">{t.managerEmail ?? t.contactPhone}</p>
                          </td>
                          <td className="px-3 py-3 tabular-nums text-[#475569]">{t.playerCount}/14 pemain</td>
                          <td className="px-3 py-3">
                            <StatusBadge status={t.status} />
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={t.poolId ?? ""}
                              onChange={(e) => updateTeam(t.id, { poolId: e.target.value || null })}
                              className="rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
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
                              {t.status === "pending" && (
                                <button
                                  onClick={() => updateTeam(t.id, { status: "rejected" })}
                                  className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#DC2626]"
                                >
                                  Tolak
                                </button>
                              )}
                              <button
                                onClick={() => updateTeam(t.id, { rosterLocked: !t.rosterLocked })}
                                className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569]"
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

          {/* TAB: MATCHES */}
          {tab === "matches" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
                  <input
                    value={matchQuery}
                    onChange={(e) => setMatchQuery(e.target.value)}
                    placeholder="Cari tim, pool, atau lapangan..."
                    className="w-full rounded-lg border border-[#CBD5E1] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: "all", label: "Semua" },
                    { id: "live", label: "Live" },
                    { id: "scheduled", label: "Terjadwal" },
                    { id: "finished", label: "Selesai" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setMatchStatusFilter(f.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        matchStatusFilter === f.id
                          ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-[#E2E8F0] bg-white text-[#475569]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <button
                    onClick={generateRoundRobin}
                    className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    Round-Robin
                  </button>
                  <button
                    onClick={generateKnockout}
                    className="rounded-lg border border-[#1D4ED8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                  >
                    Seed QF
                  </button>
                  <button
                    onClick={() => advanceKnockout("semifinal")}
                    className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    → Semifinal
                  </button>
                  <button
                    onClick={() => advanceKnockout("finals")}
                    className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#B45309] hover:bg-[#FEF3C7]"
                  >
                    → Final &amp; J3
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold uppercase text-[#475569]">
                      <tr>
                        <th className="px-4 py-3">Laga</th>
                        <th className="px-3 py-3">Pertandingan</th>
                        <th className="px-3 py-3 text-center">Skor Set</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3">Wasit</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {filteredMatches.map((m) => (
                        <tr key={m.id} className="hover:bg-[#F8FAFC]">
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
                              className="rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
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
                            <div className="inline-flex gap-1.5">
                              <Link
                                href={`/matches/${m.id}/scoresheet`}
                                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                                title="Cetak Berita Acara PDF"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                PDF
                              </Link>
                              <Link
                                href={`/referee/match/${m.id}`}
                                className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A]"
                              >
                                Scorer
                              </Link>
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

          {/* TAB: USERS (REFEREES & ADMINS) */}
          {tab === "users" && (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold uppercase text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">Nama</th>
                      <th className="px-3 py-3">Email</th>
                      <th className="px-3 py-3">Peran</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {managedUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-semibold text-[#0F172A]">{u.name}</td>
                        <td className="px-3 py-3 text-[#475569]">{u.email}</td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ${
                              u.role === "admin"
                                ? "bg-[#EFF6FF] text-[#1D4ED8]"
                                : "bg-[#F0FDF4] text-[#15803D]"
                            }`}
                          >
                            {u.role === "admin" ? "Admin" : "Wasit"}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              u.isActive ? "bg-[#F0FDF4] text-[#15803D]" : "bg-[#FEF2F2] text-[#DC2626]"
                            }`}
                          >
                            {u.isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              onClick={() => {
                                setResetUser(u);
                                setResetPassword("");
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A]"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Reset Password
                            </button>
                            <button
                              onClick={() => toggleUserActive(u)}
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                                u.isActive
                                  ? "border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]"
                                  : "bg-[#15803D] text-white"
                              }`}
                            >
                              {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: MVP */}
          {tab === "mvp" && (
            <div className="space-y-5">
              {data.mvpLeaderboard.length >= 3 && (
                <div className="grid gap-4 md:grid-cols-3">
                  {data.mvpLeaderboard.slice(0, 3).map((r, i) => (
                    <div
                      key={r.playerId}
                      className={`rounded-xl border bg-white p-5 ${
                        i === 0 ? "border-[#FDE68A] bg-[#FFFBEB]/40" : "border-[#E2E8F0]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-[#64748B]">Peringkat #{i + 1}</span>
                        {r.isOfficialMvp ? (
                          <PotmBadge label="MVP RESMI" />
                        ) : (
                          <span className="font-display text-lg font-extrabold tabular-nums text-[#1D4ED8]">
                            {r.mvpScore} pt
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <JerseyBadge number={r.jerseyNumber} active={i === 0 || r.isOfficialMvp} />
                        <div className="min-w-0">
                          <p className="truncate font-display text-base font-extrabold text-[#0F172A]">{r.playerName}</p>
                          <p className="truncate text-xs text-[#64748B]">{r.teamName} · {r.position}</p>
                        </div>
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#E2E8F0] pt-3 text-center text-xs">
                        <div>
                          <p className="font-bold tabular-nums text-[#B45309]">{r.potmCount}</p>
                          <p className="text-[10px] text-[#64748B]">POTM</p>
                        </div>
                        <div>
                          <p className="font-bold tabular-nums text-[#0F172A]">{r.points}</p>
                          <p className="text-[10px] text-[#64748B]">Poin</p>
                        </div>
                        <div>
                          <p className="font-bold tabular-nums text-[#0F172A]">{r.starterSets}</p>
                          <p className="text-[10px] text-[#64748B]">Set</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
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
                        <tr key={r.playerId} className="hover:bg-[#F8FAFC]">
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
                                className="inline-flex items-center gap-1 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309] hover:bg-[#FEF3C7]"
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
              </div>
            </div>
          )}

          {/* TAB: AUDIT */}
          {tab === "audit" && (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <ul className="divide-y divide-[#E2E8F0]">
                {data.auditLogs.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm hover:bg-[#F8FAFC]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            ACTION_BADGE[l.action] ?? "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
                          }`}
                        >
                          {l.action}
                        </span>
                        {l.matchLabel && <span className="text-xs font-semibold text-[#0F172A]">{l.matchLabel}</span>}
                      </div>
                      <p className="mt-1 text-xs text-[#475569]">
                        <b>{l.actorName}</b> — {l.reason ?? "-"}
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

          {/* TAB: CMS */}
          {tab === "cms" && cms && (
            <form onSubmit={saveCms} className="space-y-6">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="mb-4 font-display text-sm font-bold text-[#0F172A]">Identitas Turnamen</h2>
                <div className="grid gap-4 sm:grid-cols-2">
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
                  <div className="sm:col-span-2">
                    <FileUploadField
                      label="PDF THB Voli Indoor"
                      value={tThb}
                      onChange={setTThb}
                      accept="application/pdf"
                      placeholder="https://... atau upload file PDF THB"
                      isPdf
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
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="mb-4 font-display text-sm font-bold text-[#0F172A]">Hero, Pengumuman &amp; Profil Klub</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Pengumuman Atas</label>
                    <input
                      value={cms.announcement ?? ""}
                      onChange={(e) => setCms({ ...cms, announcement: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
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
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-[#0F172A]">Foto Galeri Dokumentasi</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setCms({
                        ...cms,
                        gallery: [...cms.gallery, { title: "Dokumentasi Baru", caption: "", imageUrl: "" }],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-semibold text-[#0F172A]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Foto
                  </button>
                </div>
                <div className="space-y-4">
                  {cms.gallery.map((g, idx) => (
                    <div key={idx} className="grid gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:grid-cols-2">
                      <input
                        value={g.title}
                        onChange={(e) => {
                          const next = [...cms.gallery];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setCms({ ...cms, gallery: next });
                        }}
                        placeholder="Judul dokumentasi"
                        className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                      />
                      <div className="flex gap-2">
                        <input
                          value={g.caption ?? ""}
                          onChange={(e) => {
                            const next = [...cms.gallery];
                            next[idx] = { ...next[idx], caption: e.target.value };
                            setCms({ ...cms, gallery: next });
                          }}
                          placeholder="Keterangan singkat"
                          className="min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setCms({ ...cms, gallery: cms.gallery.filter((_, i) => i !== idx) })}
                          className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2 text-[#DC2626]"
                          aria-label="Hapus galeri"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="sm:col-span-2">
                        <FileUploadField
                          label={`Foto Galeri #${idx + 1}`}
                          value={g.imageUrl ?? ""}
                          onChange={(url) => {
                            const next = [...cms.gallery];
                            next[idx] = { ...next[idx], imageUrl: url };
                            setCms({ ...cms, gallery: next });
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    className="rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    Simpan Perubahan CMS
                  </button>
                </div>
              </div>
            </form>
          )}
        </>
      ) : null}

      {/* Edit Tournament Modal */}
      {editT && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <form onSubmit={saveEditTournament} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Edit Turnamen</h2>
              <button type="button" onClick={() => setEditT(null)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Nama Turnamen *</label>
                <input
                  required
                  value={etName}
                  onChange={(e) => setEtName(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Musim / Tahun *</label>
                  <input
                    required
                    value={etSeason}
                    onChange={(e) => setEtSeason(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Status</label>
                  <select
                    value={etStatus}
                    onChange={(e) => setEtStatus(e.target.value as typeof etStatus)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  >
                    <option value="draft">Draft</option>
                    <option value="registration">Pendaftaran</option>
                    <option value="active">Aktif</option>
                    <option value="finished">Selesai</option>
                  </select>
                </div>
              </div>
              <FileUploadField
                label="PDF THB (Opsional)"
                value={etThb}
                onChange={setEtThb}
                accept="application/pdf"
                placeholder="https://... atau upload PDF"
                isPdf
              />
              <label className="inline-flex items-center gap-2 pt-1 text-xs font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={etLocked}
                  onChange={(e) => setEtLocked(e.target.checked)}
                />
                Kunci seluruh roster tim pada turnamen ini
              </label>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setEditT(null)}
                className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-sm font-semibold text-white">
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Tournament Modal */}
      {newTOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <form onSubmit={createTournament} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Buat Turnamen Baru</h2>
              <button type="button" onClick={() => setNewTOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Nama Turnamen *</label>
                <input
                  required
                  value={ntName}
                  onChange={(e) => setNtName(e.target.value)}
                  placeholder="Contoh: Maha Putra Junior Cup"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Musim / Tahun *</label>
                  <input
                    required
                    value={ntSeason}
                    onChange={(e) => setNtSeason(e.target.value)}
                    placeholder="2026"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Status Awal</label>
                  <select
                    value={ntStatus}
                    onChange={(e) => setNtStatus(e.target.value as typeof ntStatus)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  >
                    <option value="registration">Pendaftaran</option>
                    <option value="draft">Draft</option>
                    <option value="active">Aktif</option>
                    <option value="finished">Selesai</option>
                  </select>
                </div>
              </div>
              <FileUploadField
                label="PDF THB (Opsional)"
                value={ntThb}
                onChange={setNtThb}
                accept="application/pdf"
                placeholder="https://... atau upload PDF"
                isPdf
              />
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setNewTOpen(false)}
                className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-sm font-semibold text-white">
                Buat Turnamen
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create User (Referee/Admin) Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <form onSubmit={createManagedUser} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Tambah Akun Wasit / Admin</h2>
              <button type="button" onClick={() => setUserModalOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Nama Lengkap *</label>
                <input
                  required
                  value={nuName}
                  onChange={(e) => setNuName(e.target.value)}
                  placeholder="Contoh: Wasit Doni (Lap 3)"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Email *</label>
                <input
                  required
                  type="email"
                  value={nuEmail}
                  onChange={(e) => setNuEmail(e.target.value)}
                  placeholder="wasit3@mahaputraende.id"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Peran</label>
                  <select
                    value={nuRole}
                    onChange={(e) => setNuRole(e.target.value as "referee" | "admin")}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  >
                    <option value="referee">Wasit / Scorer</option>
                    <option value="admin">Admin Panitia</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Password Awal *</label>
                  <input
                    required
                    minLength={6}
                    type="password"
                    value={nuPassword}
                    onChange={(e) => setNuPassword(e.target.value)}
                    placeholder="min. 6 karakter"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-sm font-semibold text-white">
                Simpan Akun
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <form onSubmit={submitResetPassword} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Reset Password</h2>
            <p className="mt-1 text-xs text-[#64748B]">{resetUser.name} ({resetUser.email})</p>
            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold">Password Baru (min. 6 karakter)</label>
              <input
                required
                minLength={6}
                type="password"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setResetUser(null)}
                className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-sm font-semibold text-white">
                Reset
              </button>
            </div>
          </form>
        </div>
      )}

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

      {/* Create Custom Match Modal */}
      {createOpen && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <form onSubmit={createCustomMatch} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Tambah Laga Manual</h2>
              <button type="button" onClick={() => setCreateOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Fase</label>
                  <select
                    value={cmPhase}
                    onChange={(e) => setCmPhase(e.target.value as typeof cmPhase)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  >
                    <option value="quarterfinal">Perempat Final</option>
                    <option value="semifinal">Semifinal</option>
                    <option value="third_place">Juara 3</option>
                    <option value="final">Final</option>
                    <option value="pool">Penyisihan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Lapangan</label>
                  <input
                    required
                    value={cmCourt}
                    onChange={(e) => setCmCourt(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Label Laga</label>
                <input
                  required
                  value={cmLabel}
                  onChange={(e) => setCmLabel(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Tim A</label>
                  <select
                    required
                    value={cmHomeId}
                    onChange={(e) => setCmHomeId(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  >
                    {verifiedTeams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Tim B</label>
                  <select
                    required
                    value={cmAwayId}
                    onChange={(e) => setCmAwayId(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  >
                    {verifiedTeams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Wasit</label>
                <select
                  value={cmRefId}
                  onChange={(e) => setCmRefId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                >
                  <option value="">Belum ditugaskan</option>
                  {data.referees.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Jadwal</label>
                <input
                  type="datetime-local"
                  required
                  value={cmDate}
                  onChange={(e) => setCmDate(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button type="submit" className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-sm font-semibold text-white">
                Buat Pertandingan
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
