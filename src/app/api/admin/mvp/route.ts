import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const schema = z.object({
  tournamentId: z.string().uuid().optional(),
  playerId: z.string().uuid(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Pemain MVP tidak valid.", 400);

    const pool = createPool();
    try {
      const tRes = body.data.tournamentId
        ? await pool.query(`SELECT id FROM tournaments WHERE id = $1`, [body.data.tournamentId])
        : await pool.query(`SELECT id FROM tournaments ORDER BY created_at DESC LIMIT 1`);
      const tournamentId = tRes.rows[0]?.id as string | undefined;
      if (!tournamentId) return jsonError("Turnamen tidak ditemukan.", 404);

      await pool.query(`UPDATE tournaments SET official_mvp_player_id = $1 WHERE id = $2`, [
        body.data.playerId,
        tournamentId,
      ]);
      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason, payload)
         VALUES ($1, 'finalize_mvp', 'Admin menetapkan MVP resmi turnamen', $2::jsonb)`,
        [session.id, JSON.stringify({ tournamentId, playerId: body.data.playerId })]
      );
      return NextResponse.json({ ok: true });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
