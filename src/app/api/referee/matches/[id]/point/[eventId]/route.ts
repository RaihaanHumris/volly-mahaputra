import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { assertRefereeAccess } from "@/lib/referee";

const schema = z.object({
  eventType: z.enum(["point", "opponent_error"]),
  playerId: z.string().uuid().nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; eventId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    if (session.role !== "referee" && session.role !== "admin") return jsonError("Forbidden", 403);
    const { id, eventId } = await context.params;
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Data atribusi tidak valid.", 400);

    const pool = createPool();
    try {
      const { error, match } = await assertRefereeAccess(pool, id, session);
      if (error) return error;
      if (!match) return jsonError("Pertandingan tidak ditemukan.", 404);

      const playerId = body.data.eventType === "opponent_error" ? null : body.data.playerId ?? null;
      await pool.query(
        `UPDATE point_events SET event_type = $1, player_id = $2 WHERE id = $3 AND match_id = $4`,
        [body.data.eventType, playerId, eventId, id]
      );
      return NextResponse.json({ ok: true });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
