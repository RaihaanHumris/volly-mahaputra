import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    if (session.role !== "team_manager" && session.role !== "admin") {
      return jsonError("Akses khusus Manajer Tim.", 403);
    }

    const url = new URL(req.url);
    const requestedTournamentId = url.searchParams.get("tournamentId") || undefined;

    const pool = createPool();
    try {
      const tListRes = await pool.query(
        `SELECT id, name, season, status, roster_locked
         FROM tournaments
         ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'registration' THEN 1 WHEN 'draft' THEN 2 ELSE 3 END,
                  created_at DESC`
      );
      const tournaments = tListRes.rows.map((r) => ({
        id: r.id as string,
        name: r.name as string,
        season: r.season as string,
        status: r.status as string,
        rosterLocked: Boolean(r.roster_locked),
      }));

      const tournament =
        (requestedTournamentId ? tListRes.rows.find((r) => r.id === requestedTournamentId) : undefined) ??
        tListRes.rows[0] ??
        null;

      if (!tournament) {
        return NextResponse.json({ tournaments: [], tournament: null, team: null, players: [], matches: [] });
      }

      const teamRes = await pool.query(
        `SELECT tm.*, p.name AS pool_name
         FROM teams tm
         LEFT JOIN pools p ON p.id = tm.pool_id
         WHERE tm.manager_user_id = $1 AND tm.tournament_id = $2
         LIMIT 1`,
        [session.id, tournament.id]
      );
      const team = teamRes.rows[0] ?? null;
      if (!team) {
        return NextResponse.json({
          tournaments,
          tournament: {
            id: tournament.id,
            name: tournament.name,
            season: tournament.season,
            status: tournament.status,
            rosterLocked: Boolean(tournament.roster_locked),
          },
          team: null,
          players: [],
          matches: [],
        });
      }

      const [playersRes, matchesRes] = await Promise.all([
        pool.query(
          `SELECT id, full_name, jersey_number, position, is_captain, photo_url
           FROM players WHERE team_id = $1 ORDER BY jersey_number ASC`,
          [team.id]
        ),
        pool.query(
          `SELECT m.id, m.match_label, m.phase, m.court, m.scheduled_at, m.status,
                  m.home_team_id, m.away_team_id, m.home_sets, m.away_sets,
                  m.lineup_locked_home, m.lineup_locked_away,
                  ht.name AS home_name, at.name AS away_name,
                  p.name AS pool_name,
                  (SELECT COUNT(*)::int FROM match_lineups ml WHERE ml.match_id = m.id AND ml.team_id = $1 AND ml.role_in_match = 'starter') AS starter_count
           FROM matches m
           JOIN teams ht ON ht.id = m.home_team_id
           JOIN teams at ON at.id = m.away_team_id
           LEFT JOIN pools p ON p.id = m.pool_id
           WHERE m.home_team_id = $1 OR m.away_team_id = $1
           ORDER BY m.scheduled_at ASC`,
          [team.id]
        ),
      ]);

      return NextResponse.json({
        tournaments,
        tournament: {
          id: tournament.id,
          name: tournament.name,
          season: tournament.season,
          status: tournament.status,
          rosterLocked: Boolean(tournament.roster_locked),
        },
        team: {
          id: team.id,
          name: team.name,
          shortName: team.short_name,
          logoUrl: team.logo_url,
          contactPhone: team.contact_phone,
          paymentProofUrl: team.payment_proof_url,
          status: team.status,
          poolName: team.pool_name,
          rosterLocked: Boolean(team.roster_locked) || Boolean(tournament.roster_locked),
        },
        players: playersRes.rows.map((p) => ({
          id: p.id,
          fullName: p.full_name,
          jerseyNumber: p.jersey_number,
          position: p.position,
          isCaptain: Boolean(p.is_captain),
          photoUrl: p.photo_url,
        })),
        matches: matchesRes.rows.map((m) => ({
          id: m.id,
          matchLabel: m.match_label,
          phase: m.phase,
          poolName: m.pool_name,
          court: m.court,
          scheduledAt: new Date(m.scheduled_at).toISOString(),
          status: m.status,
          homeTeamId: m.home_team_id,
          awayTeamId: m.away_team_id,
          homeName: m.home_name,
          awayName: m.away_name,
          homeSets: m.home_sets,
          awaySets: m.away_sets,
          lineupLocked:
            m.home_team_id === team.id
              ? Boolean(m.lineup_locked_home)
              : Boolean(m.lineup_locked_away),
          starterCount: m.starter_count,
        })),
      });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
