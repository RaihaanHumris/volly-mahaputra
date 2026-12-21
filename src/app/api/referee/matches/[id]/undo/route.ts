import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { assertRefereeAccess, syncMatchScoreFromEvents } from "@/lib/referee";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    if (session.role !== "referee" && session.role !== "admin") return jsonError("Forbidden", 403);
    const { id } = await context.params;

    const pool = createPool();
    try {
      const { error, match } = await assertRefereeAccess(pool, id, session);
      if (error) return error;
      if (!match) return jsonError("Pertandingan tidak ditemukan.", 404);
      if (match.status === "finished") return jsonError("Pertandingan sudah difinalisasi.", 400);

      await pool.query("BEGIN");
      const lastRes = await pool.query(
        `SELECT id FROM point_events WHERE match_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1`,
        [id]
      );
      if (!lastRes.rows[0]) {
        await pool.query("ROLLBACK");
        return jsonError("Belum ada poin untuk dibatalkan.", 400);
      }
      await pool.query(`DELETE FROM point_events WHERE id = $1`, [lastRes.rows[0].id]);
      const score = await syncMatchScoreFromEvents(pool, id, match.home_team_id, match.away_team_id);
      await pool.query(
        `INSERT INTO audit_logs (match_id, actor_user_id, action, reason)
         VALUES ($1, $2, 'undo_point', 'Wasit membatalkan 1 poin terakhir')`,
        [id, session.id]
      );
      await pool.query("COMMIT");

      return NextResponse.json({ ok: true, score });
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
