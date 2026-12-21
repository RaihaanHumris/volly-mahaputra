import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { generateRoundRobinPairs } from "@/lib/tournament";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const body = await req.json().catch(() => ({})) as { tournamentId?: string };

    const pool = createPool();
    try {
      const tRes = body.tournamentId
        ? await pool.query(`SELECT id FROM tournaments WHERE id = $1`, [body.tournamentId])
        : await pool.query(`SELECT id FROM tournaments ORDER BY created_at DESC LIMIT 1`);
      const tournamentId = tRes.rows[0]?.id as string | undefined;
      if (!tournamentId) return jsonError("Turnamen belum dibuat.", 400);

      const poolsRes = await pool.query(
        `SELECT id, name FROM pools WHERE tournament_id = $1 ORDER BY sort_order ASC`,
        [tournamentId]
      );
      const refsRes = await pool.query(`SELECT id FROM users WHERE role = 'referee' ORDER BY name ASC`);
      const refIds = refsRes.rows.map((r) => r.id as string);

      await pool.query("BEGIN");
      let created = 0;
      let slot = 0;
      const baseTime = Date.now() + 60 * 60 * 1000;

      for (const p of poolsRes.rows) {
        const tms = await pool.query(
          `SELECT id FROM teams WHERE pool_id = $1 AND status = 'verified' ORDER BY name ASC`,
          [p.id]
        );
        const pairs = generateRoundRobinPairs(tms.rows.map((r) => r.id as string));
        for (let i = 0; i < pairs.length; i += 1) {
          const [homeId, awayId] = pairs[i];
          const exists = await pool.query(
            `SELECT 1 FROM matches
             WHERE pool_id = $1 AND phase = 'pool'
               AND ((home_team_id = $2 AND away_team_id = $3) OR (home_team_id = $3 AND away_team_id = $2))`,
            [p.id, homeId, awayId]
          );
          if (exists.rowCount && exists.rowCount > 0) continue;

          await pool.query(
            `INSERT INTO matches (tournament_id, pool_id, phase, match_label, home_team_id, away_team_id, referee_user_id, court, scheduled_at, status)
             VALUES ($1, $2, 'pool', $3, $4, $5, $6, $7, $8, 'scheduled')`,
            [
              tournamentId,
              p.id,
              `${p.name} · Laga ${i + 1}`,
              homeId,
              awayId,
              refIds.length ? refIds[slot % refIds.length] : null,
              slot % 2 === 0 ? "Lapangan 1" : "Lapangan 2",
              new Date(baseTime + slot * 90 * 60 * 1000).toISOString(),
            ]
          );
          created += 1;
          slot += 1;
        }
      }

      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'generate_schedule', $2)`,
        [session.id, `Generator membuat ${created} jadwal penyisihan baru`]
      );
      await pool.query("COMMIT");

      return NextResponse.json({ ok: true, created });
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
