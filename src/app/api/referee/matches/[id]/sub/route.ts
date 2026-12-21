import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { assertRefereeAccess } from "@/lib/referee";

const schema = z.object({
  teamId: z.string().uuid(),
  outPlayerId: z.string().uuid(),
  inPlayerId: z.string().uuid(),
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
    if (!body.success) return jsonError("Data pergantian pemain tidak valid.", 400);

    const pool = createPool();
    try {
      const { error, match } = await assertRefereeAccess(pool, id, session);
      if (error) return error;
      if (!match) return jsonError("Pertandingan tidak ditemukan.", 404);

      await pool.query("BEGIN");
      await pool.query(
        `UPDATE match_lineups SET is_on_court = FALSE WHERE match_id = $1 AND team_id = $2 AND player_id = $3`,
        [id, body.data.teamId, body.data.outPlayerId]
      );
      await pool.query(
        `INSERT INTO match_lineups (match_id, team_id, player_id, role_in_match, is_on_court)
         VALUES ($1, $2, $3, 'sub', TRUE)
         ON CONFLICT (match_id, player_id) DO UPDATE SET is_on_court = TRUE`,
        [id, body.data.teamId, body.data.inPlayerId]
      );
      await pool.query(
        `INSERT INTO audit_logs (match_id, actor_user_id, action, reason, payload)
         VALUES ($1, $2, 'substitution', 'Pergantian pemain', $3::jsonb)`,
        [id, session.id, JSON.stringify(body.data)]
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
