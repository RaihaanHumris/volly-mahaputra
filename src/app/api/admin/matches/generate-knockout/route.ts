import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { getPublicPortalData } from "@/lib/queries";
import { buildKnockoutPairs } from "@/lib/tournament";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const body = await req.json().catch(() => ({})) as { tournamentId?: string };

    const portal = await getPublicPortalData(body.tournamentId);
    if (!portal.tournament) return jsonError("Turnamen belum dibuat.", 400);

    const topTwo: Record<string, [string, string]> = {};
    for (const p of portal.pools) {
      if (p.standings.length >= 2) {
        topTwo[p.name] = [p.standings[0].teamId, p.standings[1].teamId];
      }
    }
    const qfPairs = buildKnockoutPairs(topTwo);
    if (qfPairs.length === 0) {
      return jsonError("Setiap pool (A–D) harus memiliki minimal 2 tim terverifikasi.", 400);
    }

    const pool = createPool();
    try {
      const refsRes = await pool.query(`SELECT id FROM users WHERE role = 'referee' ORDER BY name ASC`);
      const refIds = refsRes.rows.map((r) => r.id as string);
      const baseTime = Date.now() + 24 * 60 * 60 * 1000;

      await pool.query("BEGIN");
      await pool.query(`DELETE FROM matches WHERE tournament_id = $1 AND phase = 'quarterfinal'`, [
        portal.tournament.id,
      ]);
      for (let i = 0; i < qfPairs.length; i += 1) {
        const q = qfPairs[i];
        await pool.query(
          `INSERT INTO matches (tournament_id, phase, match_label, home_team_id, away_team_id, referee_user_id, court, scheduled_at, status)
           VALUES ($1, 'quarterfinal', $2, $3, $4, $5, $6, $7, 'scheduled')`,
          [
            portal.tournament.id,
            q.label,
            q.homeTeamId,
            q.awayTeamId,
            refIds.length ? refIds[i % refIds.length] : null,
            i % 2 === 0 ? "Lapangan 1" : "Lapangan 2",
            new Date(baseTime + i * 2 * 60 * 60 * 1000).toISOString(),
          ]
        );
      }
      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'generate_knockout', 'Auto-seed bagan Perempat Final dari klasemen 4 pool')`,
        [session.id]
      );
      await pool.query("COMMIT");

      return NextResponse.json({ ok: true, created: qfPairs.length });
    } catch (err) {
      await pool.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
