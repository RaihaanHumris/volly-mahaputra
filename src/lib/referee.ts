import type { createPool } from "@/db";
import { jsonError } from "@/lib/http";
import { recomputeSetsFromEvents } from "@/lib/tournament";

export async function assertRefereeAccess(
  pool: ReturnType<typeof createPool>,
  matchId: string,
  session: { id: string; role: string }
) {
  const mRes = await pool.query(`SELECT * FROM matches WHERE id = $1`, [matchId]);
  const match = mRes.rows[0];
  if (!match) return { error: jsonError("Pertandingan tidak ditemukan.", 404), match: null };
  if (session.role !== "admin" && match.referee_user_id !== session.id) {
    return { error: jsonError("Anda tidak ditugaskan pada pertandingan ini.", 403), match: null };
  }
  return { error: null, match };
}

export async function syncMatchScoreFromEvents(
  pool: ReturnType<typeof createPool>,
  matchId: string,
  homeTeamId: string,
  awayTeamId: string
) {
  const evRes = await pool.query(
    `SELECT scoring_team_id FROM point_events WHERE match_id = $1 ORDER BY created_at ASC, id ASC`,
    [matchId]
  );
  const score = recomputeSetsFromEvents(
    evRes.rows.map((r) => ({ scoringTeamId: r.scoring_team_id as string })),
    homeTeamId,
    awayTeamId
  );

  await pool.query(`DELETE FROM match_sets WHERE match_id = $1`, [matchId]);
  for (const s of score.sets) {
    await pool.query(
      `INSERT INTO match_sets (match_id, set_number, home_points, away_points, winner_team_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [matchId, s.setNumber, s.homePoints, s.awayPoints, s.winnerTeamId]
    );
  }
  await pool.query(
    `UPDATE matches SET home_sets = $1, away_sets = $2 WHERE id = $3`,
    [score.homeSets, score.awaySets, matchId]
  );
  return score;
}

export async function ensureDefaultStartersIfMissing(
  pool: ReturnType<typeof createPool>,
  matchId: string,
  teamId: string
) {
  const cnt = await pool.query(
    `SELECT COUNT(*)::int AS c FROM match_lineups WHERE match_id = $1 AND team_id = $2 AND role_in_match = 'starter'`,
    [matchId, teamId]
  );
  if (cnt.rows[0].c >= 6) return;
  const players = await pool.query(
    `SELECT id FROM players WHERE team_id = $1 ORDER BY jersey_number ASC LIMIT 6`,
    [teamId]
  );
  for (const p of players.rows) {
    await pool.query(
      `INSERT INTO match_lineups (match_id, team_id, player_id, role_in_match, is_on_court)
       VALUES ($1, $2, $3, 'starter', TRUE)
       ON CONFLICT (match_id, player_id) DO NOTHING`,
      [matchId, teamId, p.id]
    );
  }
}
