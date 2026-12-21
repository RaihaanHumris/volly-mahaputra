import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { assertRefereeAccess } from "@/lib/referee";

const schema = z.object({
  winnerTeamId: z.string().uuid(),
  reason: z.string().min(3).max(250).default("Keputusan Walkover (WO)"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    if (session.role !== "referee" && session.role !== "admin") return jsonError("Forbidden", 403);
    const { id } = await context.params;
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Pemenang WO tidak valid.", 400);

    const pool = createPool();
    try {
      const { error, match } = await assertRefereeAccess(pool, id, session);
      if (error) return error;
      if (!match) return jsonError("Pertandingan tidak ditemukan.", 404);
      if (body.data.winnerTeamId !== match.home_team_id && body.data.winnerTeamId !== match.away_team_id) {
        return jsonError("Tim tidak valid untuk pertandingan ini.", 400);
      }

      const isHomeWin = body.data.winnerTeamId === match.home_team_id;
      await pool.query("BEGIN");
      await pool.query(`DELETE FROM match_sets WHERE match_id = $1`, [id]);
      for (const s of [1, 2, 3]) {
        await pool.query(
          `INSERT INTO match_sets (match_id, set_number, home_points, away_points, winner_team_id)
           VALUES ($1, $2, $3, $4, $5)`,
          [id, s, isHomeWin ? 25 : 0, isHomeWin ? 0 : 25, body.data.winnerTeamId]
        );
      }
      await pool.query(
        `UPDATE matches
         SET status = 'finished', is_wo = TRUE, wo_winner_id = $1,
             home_sets = $2, away_sets = $3
         WHERE id = $4`,
        [body.data.winnerTeamId, isHomeWin ? 3 : 0, isHomeWin ? 0 : 3, id]
      );
      await pool.query(
        `INSERT INTO audit_logs (match_id, actor_user_id, action, reason, payload)
         VALUES ($1, $2, 'set_wo', $3, $4::jsonb)`,
        [id, session.id, body.data.reason, JSON.stringify({ winnerTeamId: body.data.winnerTeamId })]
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
