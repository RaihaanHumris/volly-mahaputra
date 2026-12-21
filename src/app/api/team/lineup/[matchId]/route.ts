import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { validateLineup } from "@/lib/tournament";

const schema = z.object({
  starterIds: z.array(z.string().uuid()),
  liberoIds: z.array(z.string().uuid()).default([]),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { matchId } = await context.params;

    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Format line-up tidak valid.", 400);

    const pool = createPool();
    try {
      const mRes = await pool.query(
        `SELECT m.*, ht.manager_user_id AS home_mgr, at.manager_user_id AS away_mgr
         FROM matches m
         JOIN teams ht ON ht.id = m.home_team_id
         JOIN teams at ON at.id = m.away_team_id
         WHERE m.id = $1`,
        [matchId]
      );
      const match = mRes.rows[0];
      if (!match) return jsonError("Pertandingan tidak ditemukan.", 404);

      let teamId: string | null = null;
      let side: "home" | "away" | null = null;
      if (match.home_mgr === session.id) {
        teamId = match.home_team_id;
        side = "home";
      } else if (match.away_mgr === session.id) {
        teamId = match.away_team_id;
        side = "away";
      } else if (session.role !== "admin") {
        return jsonError("Anda bukan manajer salah satu tim pada laga ini.", 403);
      }
      if (!teamId || !side) {
        return jsonError("Gunakan akun manajer tim untuk mengunci line-up.", 403);
      }

      if (match.status !== "scheduled") {
        return jsonError("Line-up terkunci karena pertandingan sudah dimulai.", 403);
      }
      const locked = side === "home" ? match.lineup_locked_home : match.lineup_locked_away;
      if (locked && session.role !== "admin") {
        return jsonError("Line-up sudah dikunci.", 403);
      }

      const rosterRes = await pool.query(
        `SELECT id, jersey_number FROM players WHERE team_id = $1`,
        [teamId]
      );
      const validation = validateLineup({
        starterIds: body.data.starterIds,
        liberoIds: body.data.liberoIds,
        roster: rosterRes.rows.map((p) => ({ id: p.id as string, jerseyNumber: p.jersey_number as number })),
      });
      if (!validation.valid) {
        return jsonError(validation.error ?? "Line-up tidak valid.", 400);
      }

      await pool.query("BEGIN");
      await pool.query(`DELETE FROM match_lineups WHERE match_id = $1 AND team_id = $2`, [matchId, teamId]);
      for (const pid of body.data.starterIds) {
        await pool.query(
          `INSERT INTO match_lineups (match_id, team_id, player_id, role_in_match, is_on_court)
           VALUES ($1, $2, $3, 'starter', TRUE)`,
          [matchId, teamId, pid]
        );
      }
      for (const pid of body.data.liberoIds) {
        await pool.query(
          `INSERT INTO match_lineups (match_id, team_id, player_id, role_in_match, is_on_court)
           VALUES ($1, $2, $3, 'libero', TRUE)`,
          [matchId, teamId, pid]
        );
      }
      const lockCol = side === "home" ? "lineup_locked_home" : "lineup_locked_away";
      await pool.query(`UPDATE matches SET ${lockCol} = TRUE WHERE id = $1`, [matchId]);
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
