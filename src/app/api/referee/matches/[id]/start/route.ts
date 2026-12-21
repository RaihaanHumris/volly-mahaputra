import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { assertRefereeAccess, ensureDefaultStartersIfMissing } from "@/lib/referee";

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
      if (match.status === "finished") return jsonError("Pertandingan sudah selesai.", 400);

      await pool.query("BEGIN");
      await ensureDefaultStartersIfMissing(pool, id, match.home_team_id);
      await ensureDefaultStartersIfMissing(pool, id, match.away_team_id);
      await pool.query(
        `UPDATE matches SET status = 'live', lineup_locked_home = TRUE, lineup_locked_away = TRUE WHERE id = $1`,
        [id]
      );
      await pool.query(
        `INSERT INTO match_sets (match_id, set_number, home_points, away_points)
         VALUES ($1, 1, 0, 0) ON CONFLICT (match_id, set_number) DO NOTHING`,
        [id]
      );
      await pool.query(
        `INSERT INTO audit_logs (match_id, actor_user_id, action, reason)
         VALUES ($1, $2, 'match_start', 'Wasit memulai pertandingan')`,
        [id, session.id]
      );
      await pool.query("COMMIT");

      return NextResponse.json({ ok: true });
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
