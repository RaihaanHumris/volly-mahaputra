"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  MoreVertical,
  Play,
  Printer,
  RefreshCw,
  Star,
  Undo2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type { MatchDetailData } from "@/lib/queries";
import { JerseyBadge } from "@/components/StatusBadges";

interface QueuedPoint {
  clientEventId: string;
  scoringTeamId: string;
  eventType?: "point" | "opponent_error";
  playerId?: string | null;
  createdAt: number;
}

function getQueueKey(matchId: string) {
  return `mahaputra_offline_queue_${matchId}`;
}

function readQueue(matchId: string): QueuedPoint[] {
  try {
    const raw = localStorage.getItem(getQueueKey(matchId));
    return raw ? (JSON.parse(raw) as QueuedPoint[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(matchId: string, queue: QueuedPoint[]) {
  try {
    localStorage.setItem(getQueueKey(matchId), JSON.stringify(queue));
  } catch {
    // ignore storage quota errors
  }
}

export default function RefereeScoringPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<MatchDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Offline-friendly optimistic scoring & retry queue
  const [isOnline, setIsOnline] = useState(true);
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [optimisticDelta, setOptimisticDelta] = useState({ home: 0, away: 0 });
  const flushingRef = useRef(false);

  // 2-step quick scoring bottom sheet
  const [pendingEvent, setPendingEvent] = useState<{
    eventId?: string;
    clientEventId: string;
    scoringTeamId: string;
  } | null>(null);

  // Modals / menu
  const [menuOpen, setMenuOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [subTeamSide, setSubTeamSide] = useState<"home" | "away">("home");
  const [subOutId, setSubOutId] = useState("");
  const [subInId, setSubInId] = useState("");

  const [woOpen, setWoOpen] = useState(false);
  const [woWinnerId, setWoWinnerId] = useState("");
  const [woConfirmStep, setWoConfirmStep] = useState(false);

  const [potmId, setPotmId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/matches/${id}`, { cache: "no-store" });
      if (res.ok) {
        const json: MatchDetailData = await res.json();
        setData(json);
        setError(null);
        if (!woWinnerId) setWoWinnerId(json.match.homeTeamId);
      } else {
        const json = await res.json();
        setError(json.error ?? "Gagal memuat laga.");
      }
    } catch {
      setIsOnline(false);
    }
  }, [id, woWinnerId]);

  const flushQueue = useCallback(async () => {
    if (flushingRef.current) return;
    const queue = readQueue(id);
    setQueueCount(queue.length);
    if (queue.length === 0) return;

    flushingRef.current = true;
    setSyncing(true);
    try {
      const remaining: QueuedPoint[] = [];
      let failed = false;
      for (const item of queue) {
        if (failed) {
          remaining.push(item);
          continue;
        }
        try {
          const res = await fetch(`/api/referee/matches/${id}/point`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              scoringTeamId: item.scoringTeamId,
              clientEventId: item.clientEventId,
              eventType: item.eventType,
              playerId: item.playerId,
            }),
          });
          if (!res.ok && res.status >= 500) {
            failed = true;
            remaining.push(item);
          }
          // 4xx (e.g. match finished) or 2xx removes the item so the queue never gets stuck
        } catch {
          failed = true;
          remaining.push(item);
          setIsOnline(false);
        }
      }
      writeQueue(id, remaining);
      setQueueCount(remaining.length);
      if (!failed) {
        setIsOnline(true);
        setOptimisticDelta({ home: 0, away: 0 });
        await load();
      }
    } finally {
      flushingRef.current = false;
      setSyncing(false);
    }
  }, [id, load]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    setQueueCount(readQueue(id).length);
    void load();

    const onOnline = () => {
      setIsOnline(true);
      void flushQueue();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const retryTimer = setInterval(() => {
      if (readQueue(id).length > 0 && navigator.onLine) {
        void flushQueue();
      }
    }, 4000);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(retryTimer);
    };
  }, [id, load, flushQueue]);

  async function startMatch() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/referee/matches/${id}/start`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Gagal memulai laga.");
      else await load();
    } finally {
      setBusy(false);
    }
  }

  async function addPoint(scoringTeamId: string) {
    if (!data) return;
    const isHome = scoringTeamId === data.match.homeTeamId;
    const clientEventId = crypto.randomUUID();

    // Optimistic UI update (0ms lag on referee screen even in weak GOR signal)
    setOptimisticDelta((prev) => ({
      home: prev.home + (isHome ? 1 : 0),
      away: prev.away + (isHome ? 0 : 1),
    }));
    setPendingEvent({ clientEventId, scoringTeamId });
    setError(null);

    try {
      const res = await fetch(`/api/referee/matches/${id}/point`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scoringTeamId, clientEventId }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        if (res.status >= 500) throw new Error("server_error");
        setOptimisticDelta((prev) => ({
          home: Math.max(0, prev.home - (isHome ? 1 : 0)),
          away: Math.max(0, prev.away - (isHome ? 0 : 1)),
        }));
        setPendingEvent(null);
        setError(json.error ?? "Gagal menambah poin.");
        return;
      }
      const json = await res.json();
      setIsOnline(true);
      setPendingEvent({ eventId: json.eventId, clientEventId, scoringTeamId });
      setOptimisticDelta((prev) => ({
        home: Math.max(0, prev.home - (isHome ? 1 : 0)),
        away: Math.max(0, prev.away - (isHome ? 0 : 1)),
      }));
      await load();
    } catch {
      // Queue locally for automatic retry when connection returns
      setIsOnline(false);
      const q = readQueue(id);
      q.push({ clientEventId, scoringTeamId, createdAt: Date.now() });
      writeQueue(id, q);
      setQueueCount(q.length);
    }
  }

  async function attributePoint(eventType: "point" | "opponent_error", playerId: string | null) {
    if (!pendingEvent) return;
    const ev = pendingEvent;
    setPendingEvent(null);

    if (ev.eventId) {
      try {
        await fetch(`/api/referee/matches/${id}/point/${ev.eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventType, playerId }),
        });
        await load();
      } catch {
        setIsOnline(false);
      }
    } else {
      // Still sitting in offline queue: enrich queued item with player attribution
      const q = readQueue(id);
      const target = q.find((x) => x.clientEventId === ev.clientEventId);
      if (target) {
        target.eventType = eventType;
        target.playerId = playerId;
        writeQueue(id, q);
      }
    }
  }

  async function undoPoint() {
    if (busy) return;
    const q = readQueue(id);
    if (q.length > 0 && data) {
      const popped = q.pop()!;
      writeQueue(id, q);
      setQueueCount(q.length);
      const isHome = popped.scoringTeamId === data.match.homeTeamId;
      setOptimisticDelta((prev) => ({
        home: Math.max(0, prev.home - (isHome ? 1 : 0)),
        away: Math.max(0, prev.away - (isHome ? 0 : 1)),
      }));
      setPendingEvent(null);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/referee/matches/${id}/undo`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Tidak dapat membatalkan poin.");
      else {
        setPendingEvent(null);
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitSubstitution() {
    if (!data || !subOutId || !subInId) return;
    const teamId = subTeamSide === "home" ? data.match.homeTeamId : data.match.awayTeamId;
    const res = await fetch(`/api/referee/matches/${id}/sub`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId, outPlayerId: subOutId, inPlayerId: subInId }),
    });
    if (res.ok) {
      setSubOpen(false);
      setSubOutId("");
      setSubInId("");
      await load();
    } else {
      const json = await res.json();
      setError(json.error ?? "Gagal mengganti pemain.");
    }
  }

  async function submitWo() {
    if (!woWinnerId) return;
    const res = await fetch(`/api/referee/matches/${id}/wo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ winnerTeamId: woWinnerId, reason: "Keputusan WO oleh Wasit" }),
    });
    if (res.ok) {
      setWoOpen(false);
      setWoConfirmStep(false);
      await load();
    } else {
      const json = await res.json();
      setError(json.error ?? "Gagal menetapkan WO.");
    }
  }

  async function finalizeMatch() {
    if (!potmId) {
      setError("Pilih 1 Player of the Match sebelum finalisasi.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/referee/matches/${id}/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ potmPlayerId: potmId }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Gagal memfinalisasi laga.");
      else {
        await load();
        router.push("/referee");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <div className="bg-mahaputra-grid flex h-[100dvh] items-center justify-center p-4 text-sm text-[#475569]">
        {error ?? "Memuat panel scoring..."}
      </div>
    );
  }

  const { match } = data;
  const activeScoringLineup = pendingEvent
    ? (pendingEvent.scoringTeamId === match.homeTeamId ? data.homeLineup : data.awayLineup).filter(
        (p) => p.isOnCourt && p.roleInMatch !== "libero"
      )
    : [];

  const needsPotmFinalization =
    match.status === "live" && (match.homeSets >= 3 || match.awaySets >= 3);

  const subOnCourt = (subTeamSide === "home" ? data.homeLineup : data.awayLineup).filter((p) => p.isOnCourt);
  const subRoster = subTeamSide === "home" ? data.homeRoster : data.awayRoster;
  const onCourtIds = new Set(subOnCourt.map((p) => p.playerId));
  const subBench = subRoster.filter((p) => !onCourtIds.has(p.id));

  return (
    <div className="bg-mahaputra-grid flex h-[100dvh] flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-white px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/referee" className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F1F5F9]">
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} />
          </Link>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-bold text-[#0F172A]">
              {match.poolName ?? match.phase} · {match.court}
            </p>
            <p className="text-[11px] font-semibold text-[#1D4ED8]">
              {match.status === "live"
                ? `SET ${match.currentSetNumber} · Target ${match.currentSetNumber === 5 ? 15 : 25} pt (deuce +2)`
                : match.status === "finished"
                ? "SELESAI"
                : "SIAP MULAI"}
            </p>
          </div>
        </div>

        <div className="relative flex items-center gap-1.5">
          {/* Online / Offline Queue Pill */}
          <button
            type="button"
            onClick={() => void flushQueue()}
            title="Status koneksi & sinkronisasi offline"
            className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10px] font-bold ${
              !isOnline || queueCount > 0
                ? "border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                : "border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
            }`}
          >
            {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {syncing ? "Sync..." : queueCount > 0 ? `Antre ${queueCount}` : isOnline ? "Online" : "Offline"}
          </button>

          {match.status === "live" && (
            <button
              onClick={undoPoint}
              disabled={busy}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
            >
              <Undo2 className="h-4 w-4" strokeWidth={1.75} />
              Undo
            </button>
          )}
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
            aria-label="Opsi"
          >
            <MoreVertical className="h-4 w-4" strokeWidth={1.75} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-11 z-40 w-52 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setSubOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <RefreshCw className="h-4 w-4 text-[#1D4ED8]" />
                Ganti Pemain (Sub)
              </button>
              <Link
                href={`/matches/${match.id}/scoresheet`}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <Printer className="h-4 w-4 text-[#1D4ED8]" />
                Cetak Berita Acara
              </Link>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setWoConfirmStep(false);
                  setWoOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#B45309] hover:bg-[#FFFBEB]"
              >
                <AlertTriangle className="h-4 w-4" />
                Set WO
              </button>
            </div>
          )}
        </div>
      </header>

      {error && (
        <div className="shrink-0 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-center text-xs font-semibold text-[#DC2626]">
          {error}
        </div>
      )}

      {/* Split 50/50 Scoreboard */}
      <div className="grid flex-1 grid-cols-2 gap-3 p-3 sm:gap-4 sm:p-5">
        <TeamScoreCard
          name={match.homeTeamName}
          shortName={match.homeShortName}
          setsWon={match.homeSets}
          points={match.currentHomePoints + optimisticDelta.home}
          highlight={match.status === "live"}
        />
        <TeamScoreCard
          name={match.awayTeamName}
          shortName={match.awayShortName}
          setsWon={match.awaySets}
          points={match.currentAwayPoints + optimisticDelta.away}
          highlight={match.status === "live"}
        />
      </div>

      {/* Previous sets strip */}
      <div className="flex shrink-0 items-center justify-center gap-2 overflow-x-auto px-3 pb-2">
        {match.sets.map((s) => (
          <span
            key={s.setNumber}
            className="shrink-0 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-[#475569]"
          >
            S{s.setNumber}: {s.homePoints}-{s.awayPoints}
          </span>
        ))}
      </div>

      {/* Thumb Zone Primary Actions */}
      <div className="shrink-0 border-t border-[#E2E8F0] bg-white p-3 sm:p-4">
        {match.status === "scheduled" ? (
          <button
            onClick={startMatch}
            disabled={busy}
            className="inline-flex h-[72px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] text-base font-extrabold text-white active:scale-[0.99] disabled:opacity-60"
          >
            <Play className="h-5 w-5" strokeWidth={2} />
            Mulai Pertandingan (Kunci Line-up)
          </button>
        ) : match.status === "live" ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => addPoint(match.homeTeamId)}
              disabled={needsPotmFinalization}
              className="flex h-[76px] flex-col items-center justify-center rounded-xl bg-[#1D4ED8] px-2 text-white shadow-xs active:scale-[0.98] disabled:opacity-50"
            >
              <span className="font-display text-2xl font-extrabold tabular-nums">+1</span>
              <span className="max-w-full truncate text-xs font-semibold">{match.homeShortName}</span>
            </button>
            <button
              onClick={() => addPoint(match.awayTeamId)}
              disabled={needsPotmFinalization}
              className="flex h-[76px] flex-col items-center justify-center rounded-xl bg-[#0F172A] px-2 text-white shadow-xs active:scale-[0.98] disabled:opacity-50"
            >
              <span className="font-display text-2xl font-extrabold tabular-nums">+1</span>
              <span className="max-w-full truncate text-xs font-semibold">{match.awayShortName}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3.5">
            <div>
              <p className="text-sm font-bold text-[#15803D]">Pertandingan Selesai</p>
              <p className="text-xs text-[#166534]">
                {match.potmPlayerName ? `POTM: ${match.potmPlayerName}` : match.isWo ? "Berakhir WO" : ""}
              </p>
            </div>
            <div className="flex gap-2">
              <Link
                href={`/matches/${match.id}/scoresheet`}
                className="inline-flex items-center gap-1 rounded-lg border border-[#15803D] bg-white px-3 py-2 text-xs font-semibold text-[#15803D]"
              >
                <Printer className="h-3.5 w-3.5" />
                PDF
              </Link>
              <Link href="/referee" className="rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white">
                Kembali
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sheet: Step 2 Point Attribution */}
      {pendingEvent && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40">
          <div className="w-full max-w-lg rounded-t-2xl border-t border-[#E2E8F0] bg-white p-5 pb-7 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="font-display text-base font-extrabold text-[#0F172A]">Siapa pencetak poin?</p>
                <p className="text-xs text-[#64748B]">Ketuk 1 kali untuk mencatat statistik pemain</p>
              </div>
              <button
                onClick={() => setPendingEvent(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {activeScoringLineup.slice(0, 6).map((p) => (
                <button
                  key={p.playerId}
                  onClick={() => attributePoint("point", p.playerId)}
                  className="flex min-h-[64px] flex-col items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-2 active:border-[#1D4ED8] active:bg-[#EFF6FF]"
                >
                  <JerseyBadge number={p.jerseyNumber} active />
                  <span className="mt-1 max-w-full truncate text-xs font-bold text-[#0F172A]">
                    {p.fullName.split(" ")[0]}
                  </span>
                </button>
              ))}
            </div>

            <button
              onClick={() => attributePoint("opponent_error", null)}
              className="mt-3 h-12 w-full rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Kesalahan Lawan (Error)
            </button>
            <button
              onClick={() => setPendingEvent(null)}
              className="mt-2 h-9 w-full text-xs font-semibold text-[#64748B]"
            >
              Lewati
            </button>
          </div>
        </div>
      )}

      {/* Substitution Modal */}
      {subOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Ganti Pemain (Sub)</h2>
              <button onClick={() => setSubOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              <button
                onClick={() => setSubTeamSide("home")}
                className={`rounded-md py-1.5 text-xs font-semibold ${subTeamSide === "home" ? "bg-[#1D4ED8] text-white" : "text-[#475569]"}`}
              >
                {match.homeShortName}
              </button>
              <button
                onClick={() => setSubTeamSide("away")}
                className={`rounded-md py-1.5 text-xs font-semibold ${subTeamSide === "away" ? "bg-[#1D4ED8] text-white" : "text-[#475569]"}`}
              >
                {match.awayShortName}
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Pemain Keluar</label>
                <select
                  value={subOutId}
                  onChange={(e) => setSubOutId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                >
                  <option value="">Pilih pemain di lapangan...</option>
                  {subOnCourt.map((p) => (
                    <option key={p.playerId} value={p.playerId}>
                      #{p.jerseyNumber} {p.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Pemain Masuk</label>
                <select
                  value={subInId}
                  onChange={(e) => setSubInId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                >
                  <option value="">Pilih pemain cadangan...</option>
                  {subBench.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.jerseyNumber} {p.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <button
                disabled={!subOutId || !subInId}
                onClick={submitSubstitution}
                className="w-full rounded-lg bg-[#1D4ED8] py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                Simpan Pergantian
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2-Step WO Modal */}
      {woOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#B45309]">Set Walkover (WO)</h2>
              <button onClick={() => setWoOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>
            <p className="mb-4 text-xs text-[#475569]">
              Tim pemenang WO otomatis memperoleh skor 3-0 (25-0, 25-0, 25-0) dan 3 nilai klasemen.
            </p>
            <div className="space-y-2">
              {[
                { id: match.homeTeamId, name: match.homeTeamName },
                { id: match.awayTeamId, name: match.awayTeamName },
              ].map((t) => (
                <label
                  key={t.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-semibold ${
                    woWinnerId === t.id ? "border-[#B45309] bg-[#FFFBEB]" : "border-[#E2E8F0]"
                  }`}
                >
                  <input type="radio" checked={woWinnerId === t.id} onChange={() => setWoWinnerId(t.id)} />
                  Menang WO: {t.name}
                </label>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              {!woConfirmStep ? (
                <button
                  onClick={() => setWoConfirmStep(true)}
                  className="w-full rounded-lg bg-[#B45309] py-2.5 text-sm font-semibold text-white"
                >
                  Lanjutkan Konfirmasi
                </button>
              ) : (
                <button
                  onClick={submitWo}
                  className="w-full rounded-lg bg-[#DC2626] py-2.5 text-sm font-semibold text-white"
                >
                  Ya, Tetapkan WO Permanen
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* POTM Picker Modal */}
      {needsPotmFinalization && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-center gap-2 text-[#B45309]">
              <Star className="h-5 w-5" strokeWidth={2} />
              <h2 className="font-display text-lg font-extrabold text-[#0F172A]">Pilih Player of the Match</h2>
            </div>
            <p className="mb-4 text-xs text-[#475569]">
              Skor akhir {match.homeSets} - {match.awaySets}. Berikut Top 3 pencetak poin sebagai rekomendasi.
            </p>

            <div className="space-y-2">
              {data.potmCandidates.slice(0, 3).map((c, idx) => (
                <button
                  key={c.playerId}
                  onClick={() => setPotmId(c.playerId)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left ${
                    potmId === c.playerId
                      ? "border-[#D97706] bg-[#FFFBEB]"
                      : "border-[#E2E8F0] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <JerseyBadge number={c.jerseyNumber} active={potmId === c.playerId} />
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">
                        {idx === 0 ? "★ " : ""}
                        {c.fullName}
                      </p>
                      <p className="text-xs text-[#64748B]">{c.teamShort}</p>
                    </div>
                  </div>
                  <span className="font-display text-base font-extrabold tabular-nums text-[#0F172A]">
                    {c.points} pt
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748B]">
                Atau pilih pemain lain (mis. Setter / Libero)
              </label>
              <select
                value={potmId}
                onChange={(e) => setPotmId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                <option value="">Pilih pemain...</option>
                {data.potmCandidates.map((c) => (
                  <option key={c.playerId} value={c.playerId}>
                    #{c.jerseyNumber} {c.fullName} ({c.teamShort}) — {c.points} pt
                  </option>
                ))}
              </select>
            </div>

            <button
              disabled={!potmId || busy}
              onClick={finalizeMatch}
              className="mt-4 h-12 w-full rounded-xl bg-[#1D4ED8] text-sm font-bold text-white disabled:opacity-50"
            >
              Finalisasi &amp; Simpan Klasemen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TeamScoreCard({
  name,
  shortName,
  setsWon,
  points,
  highlight,
}: {
  name: string;
  shortName: string;
  setsWon: number;
  points: number;
  highlight: boolean;
}) {
  return (
    <div
      className={`card-mahaputra flex flex-col items-center justify-between p-4 text-center sm:p-6 ${
        highlight ? "border-[#CBD5E1]" : ""
      }`}
    >
      <div>
        <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#475569]">
          {shortName}
        </span>
        <p className="mt-2 line-clamp-2 font-display text-sm font-bold text-[#0F172A] sm:text-lg">{name}</p>
      </div>

      <p className="font-display text-[56px] leading-none font-extrabold tabular-nums text-[#0F172A] sm:text-[92px]">
        {points}
      </p>

      <div className="flex items-center gap-2">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full border ${
              i < setsWon ? "border-[#1D4ED8] bg-[#1D4ED8]" : "border-[#CBD5E1] bg-[#F1F5F9]"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
