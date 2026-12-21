import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    if (session.role !== "referee" && session.role !== "admin") {
      return jsonError("Akses khusus Wasit/Scorer.", 403);
    }

    const pool = createPool();
    try {
      const params: string[] = [];
      const whereClause = session.role === "admin" ? "" : `WHERE m.referee_user_id = $1`;
      if (session.role !== "admin") params.push(session.id);

      const res = await pool.query(
        `SELECT m.id, m.match_label, m.phase, m.court, m.scheduled_at, m.status,
                m.home_sets, m.away_sets, m.is_wo, m.potm_player_id,
                m.lineup_locked_home, m.lineup_locked_away,
                tr.name AS tournament_name, tr.season AS tournament_season,
                p.name AS pool_name,
                ht.name AS home_name, ht.short_name AS home_short,
                at.name AS away_name, at.short_name AS away_short,
                (SELECT COUNT(*)::int FROM match_lineups ml WHERE ml.match_id = m.id AND ml.team_id = m.home_team_id AND ml.role_in_match = 'starter') AS home_starters,
                (SELECT COUNT(*)::int FROM match_lineups ml WHERE ml.match_id = m.id AND ml.team_id = m.away_team_id AND ml.role_in_match = 'starter') AS away_starters
         FROM matches m
         JOIN tournaments tr ON tr.id = m.tournament_id
         JOIN teams ht ON ht.id = m.home_team_id
         JOIN teams at ON at.id = m.away_team_id
         LEFT JOIN pools p ON p.id = m.pool_id
         ${whereClause}
         ORDER BY CASE m.status WHEN 'live' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END, m.scheduled_at ASC`,
        params
      );

      return NextResponse.json({
        matches: res.rows.map((m) => ({
          id: m.id,
          tournamentName: m.tournament_name,
          tournamentSeason: m.tournament_season,
          matchLabel: m.match_label,
          phase: m.phase,
          poolName: m.pool_name,
          court: m.court,
          scheduledAt: new Date(m.scheduled_at).toISOString(),
          status: m.status,
          homeName: m.home_name,
          homeShort: m.home_short,
          awayName: m.away_name,
          awayShort: m.away_short,
          homeSets: m.home_sets,
          awaySets: m.away_sets,
          isWo: Boolean(m.is_wo),
          potmSet: Boolean(m.potm_player_id),
          homeStarters: m.home_starters,
          awayStarters: m.away_starters,
          lineupLockedHome: Boolean(m.lineup_locked_home),
          lineupLockedAway: Boolean(m.lineup_locked_away),
        })),
      });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
