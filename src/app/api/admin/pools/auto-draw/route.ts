import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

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

      await pool.query("BEGIN");
      const poolNames = ["Pool A", "Pool B", "Pool C", "Pool D"];
      const poolIds: string[] = [];
      for (let i = 0; i < poolNames.length; i += 1) {
        const res = await pool.query(
          `INSERT INTO pools (tournament_id, name, sort_order) VALUES ($1, $2, $3)
           ON CONFLICT (tournament_id, name) DO UPDATE SET sort_order = EXCLUDED.sort_order
           RETURNING id`,
          [tournamentId, poolNames[i], i + 1]
        );
        poolIds.push(res.rows[0].id as string);
      }

      const teamsRes = await pool.query(
        `SELECT id FROM teams WHERE tournament_id = $1 AND status = 'verified'`,
        [tournamentId]
      );
      const teamIds = teamsRes.rows.map((r) => r.id as string);
      for (let i = teamIds.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [teamIds[i], teamIds[j]] = [teamIds[j], teamIds[i]];
      }

      for (let i = 0; i < teamIds.length; i += 1) {
        await pool.query(`UPDATE teams SET pool_id = $1 WHERE id = $2`, [poolIds[i % 4], teamIds[i]]);
      }

      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'auto_draw', 'Admin melakukan auto-draw 4 pool')`,
        [session.id]
      );
      await pool.query("COMMIT");

      return NextResponse.json({ ok: true, assigned: teamIds.length });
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
