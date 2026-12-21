import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const schema = z.object({
  tournamentId: z.string().uuid().optional(),
  phase: z.enum(["pool", "quarterfinal", "semifinal", "third_place", "final"]),
  matchLabel: z.string().min(2).max(80),
  homeTeamId: z.string().uuid(),
  awayTeamId: z.string().uuid(),
  refereeUserId: z.string().uuid().nullable().optional(),
  court: z.string().min(1).max(40).default("Lapangan 1"),
  scheduledAt: z.string().min(10),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Data pertandingan tidak valid.", 400);
    if (body.data.homeTeamId === body.data.awayTeamId) {
      return jsonError("Tim kandang dan tandang harus berbeda.", 400);
    }

    const pool = createPool();
    try {
      const tRes = body.data.tournamentId
        ? await pool.query(`SELECT id FROM tournaments WHERE id = $1`, [body.data.tournamentId])
        : await pool.query(`SELECT id FROM tournaments ORDER BY created_at DESC LIMIT 1`);
      const tournamentId = tRes.rows[0]?.id as string | undefined;
      if (!tournamentId) return jsonError("Turnamen belum dibuat.", 400);

      const ins = await pool.query(
        `INSERT INTO matches (tournament_id, phase, match_label, home_team_id, away_team_id, referee_user_id, court, scheduled_at, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'scheduled')
         RETURNING id`,
        [
          tournamentId,
          body.data.phase,
          body.data.matchLabel.trim(),
          body.data.homeTeamId,
          body.data.awayTeamId,
          body.data.refereeUserId || null,
          body.data.court,
          new Date(body.data.scheduledAt).toISOString(),
        ]
      );
      return NextResponse.json({ id: ins.rows[0].id }, { status: 201 });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
