import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { assertRefereeAccess, syncMatchScoreFromEvents } from "@/lib/referee";

const schema = z.object({
  scoringTeamId: z.string().uuid(),
  clientEventId: z.string().uuid().optional(),
  eventType: z.enum(["point", "opponent_error"]).optional(),
  playerId: z.string().uuid().nullable().optional(),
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
    if (!body.success) return jsonError("Tim pencetak poin tidak valid.", 400);

    const pool = createPool();
    try {
      const { error, match } = await assertRefereeAccess(pool, id, session);
      if (error) return error;
      if (!match) return jsonError("Pertandingan tidak ditemukan.", 404);
      if (match.status !== "live") return jsonError("Pertandingan belum berstatus LIVE.", 400);

      // Idempotency check for offline retry queue: return existing event instead of double-counting
      if (body.data.clientEventId) {
        const dup = await pool.query(
          `SELECT id FROM point_events WHERE client_event_id = $1 LIMIT 1`,
          [body.data.clientEventId]
        );
        if (dup.rows[0]) {
          return NextResponse.json({ eventId: dup.rows[0].id, deduplicated: true });
        }
      }

      if (match.home_sets >= 3 || match.away_sets >= 3) {
        return jsonError("Skor set sudah mencapai akhir laga (3 set). Silakan pilih POTM & Finalisasi.", 400);
      }
      if (body.data.scoringTeamId !== match.home_team_id && body.data.scoringTeamId !== match.away_team_id) {
        return jsonError("Tim tidak bermain pada pertandingan ini.", 400);
      }

      const activeSetRes = await pool.query(
        `SELECT COALESCE(MAX(set_number), 1)::int AS s FROM match_sets WHERE match_id = $1`,
        [id]
      );
      const currentSet = activeSetRes.rows[0].s as number;

      await pool.query("BEGIN");
      const evIns = await pool.query(
        `INSERT INTO point_events (match_id, set_number, scoring_team_id, player_id, event_type, client_event_id, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [
          id,
          currentSet,
          body.data.scoringTeamId,
          body.data.eventType === "opponent_error" ? null : body.data.playerId ?? null,
          body.data.eventType ?? "point",
          body.data.clientEventId ?? null,
          session.id,
        ]
      );
      const score = await syncMatchScoreFromEvents(pool, id, match.home_team_id, match.away_team_id);
      await pool.query("COMMIT");

      return NextResponse.json({ eventId: evIns.rows[0].id, score }, { status: 201 });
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
