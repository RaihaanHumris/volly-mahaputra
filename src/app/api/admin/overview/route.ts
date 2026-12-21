import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { getPublicPortalData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    if (session.role !== "admin") return jsonError("Akses khusus Admin Panitia.", 403);

    const url = new URL(req.url);
    const requestedTournamentId = url.searchParams.get("tournamentId") || undefined;
    const portal = await getPublicPortalData(requestedTournamentId);
    const activeTournamentId = portal.tournament?.id ?? null;

    const pool = createPool();
    try {
      const [teamsRes, refsRes, logsRes] = await Promise.all([
        activeTournamentId
          ? pool.query(
              `SELECT tm.*, p.name AS pool_name, u.email AS manager_email,
                      (SELECT COUNT(*)::int FROM players pl WHERE pl.team_id = tm.id) AS player_count
               FROM teams tm
               LEFT JOIN pools p ON p.id = tm.pool_id
               LEFT JOIN users u ON u.id = tm.manager_user_id
               WHERE tm.tournament_id = $1
               ORDER BY tm.created_at DESC`,
              [activeTournamentId]
            )
          : Promise.resolve({ rows: [] }),
        pool.query(`SELECT id, name, email FROM users WHERE role = 'referee' ORDER BY name ASC`),
        pool.query(
          `SELECT al.id, al.match_id, al.action, al.reason, al.created_at,
                  u.name AS actor_name, m.match_label
           FROM audit_logs al
           LEFT JOIN users u ON u.id = al.actor_user_id
           LEFT JOIN matches m ON m.id = al.match_id
           ORDER BY al.created_at DESC
           LIMIT 40`
        ),
      ]);

      return NextResponse.json({
        tournaments: portal.tournaments,
        tournament: portal.tournament,
        content: portal.content,
        pools: portal.pools,
        matches: portal.matches,
        mvpLeaderboard: portal.mvpLeaderboard,
        teams: teamsRes.rows.map((t) => ({
          id: t.id,
          name: t.name,
          shortName: t.short_name,
          poolId: t.pool_id,
          poolName: t.pool_name,
          status: t.status,
          rosterLocked: Boolean(t.roster_locked),
          contactPhone: t.contact_phone,
          paymentProofUrl: t.payment_proof_url,
          managerEmail: t.manager_email,
          playerCount: t.player_count,
        })),
        referees: refsRes.rows,
        auditLogs: logsRes.rows.map((l) => ({
          id: l.id,
          matchId: l.match_id,
          matchLabel: l.match_label,
          actorName: l.actor_name ?? "Sistem",
          action: l.action,
          reason: l.reason,
          createdAt: new Date(l.created_at).toISOString(),
        })),
      });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
