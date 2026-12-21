import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError, urlOrUploadPathSchema } from "@/lib/http";
import { POSITIONS } from "@/lib/tournament";

const schema = z.object({
  tournamentId: z.string().uuid().optional(),
  fullName: z.string().min(2).max(80),
  jerseyNumber: z.coerce.number().int().min(1).max(99),
  position: z.enum(POSITIONS),
  isCaptain: z.boolean().optional(),
  photoUrl: urlOrUploadPathSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);

    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Data pemain tidak valid (nomor 1-99, posisi wajib).", 400);

    const pool = createPool();
    try {
      const teamRes = body.data.tournamentId
        ? await pool.query(
            `SELECT tm.id, tm.roster_locked, tr.roster_locked AS tournament_locked
             FROM teams tm
             JOIN tournaments tr ON tr.id = tm.tournament_id
             WHERE tm.manager_user_id = $1 AND tm.tournament_id = $2
             LIMIT 1`,
            [session.id, body.data.tournamentId]
          )
        : await pool.query(
            `SELECT tm.id, tm.roster_locked, tr.roster_locked AS tournament_locked
             FROM teams tm
             JOIN tournaments tr ON tr.id = tm.tournament_id
             WHERE tm.manager_user_id = $1
             ORDER BY tm.created_at DESC LIMIT 1`,
            [session.id]
          );
      const team = teamRes.rows[0];
      if (!team) return jsonError("Tim belum terdaftar.", 404);
      if ((team.roster_locked || team.tournament_locked) && session.role !== "admin") {
        return jsonError("Roster sudah terkunci. Hubungi Admin untuk dispensasi.", 403);
      }

      const countRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM players WHERE team_id = $1`, [team.id]);
      if (countRes.rows[0].cnt >= 14) {
        return jsonError("Maksimal 14 pemain per tim sesuai regulasi.", 400);
      }

      if (body.data.isCaptain) {
        await pool.query(`UPDATE players SET is_captain = FALSE WHERE team_id = $1`, [team.id]);
      }

      const ins = await pool.query(
        `INSERT INTO players (team_id, full_name, jersey_number, position, is_captain, photo_url)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, full_name, jersey_number, position, is_captain, photo_url`,
        [
          team.id,
          body.data.fullName.trim(),
          body.data.jerseyNumber,
          body.data.position,
          Boolean(body.data.isCaptain),
          body.data.photoUrl || null,
        ]
      );
      return NextResponse.json({ player: ins.rows[0] }, { status: 201 });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
