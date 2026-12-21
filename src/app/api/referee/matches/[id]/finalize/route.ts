import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { assertRefereeAccess } from "@/lib/referee";

const schema = z.object({
  potmPlayerId: z.string().uuid(),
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
    if (!body.success) return jsonError("Pilih Player of the Match terlebih dahulu.", 400);

    const pool = createPool();
    try {
      const { error, match } = await assertRefereeAccess(pool, id, session);
      if (error) return error;
      if (!match) return jsonError("Pertandingan tidak ditemukan.", 404);
      if (match.home_sets < 3 && match.away_sets < 3) {
        return jsonError("Belum ada tim yang meraih 3 set menang.", 400);
      }

      await pool.query("BEGIN");
      await pool.query(
        `UPDATE matches SET status = 'finished', potm_player_id = $1 WHERE id = $2`,
        [body.data.potmPlayerId, id]
      );
      await pool.query(
        `INSERT INTO audit_logs (match_id, actor_user_id, action, reason, payload)
         VALUES ($1, $2, 'finalize_match', 'Pertandingan difinalisasi beserta POTM', $3::jsonb)`,
        [id, session.id, JSON.stringify({ potmPlayerId: body.data.potmPlayerId })]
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
