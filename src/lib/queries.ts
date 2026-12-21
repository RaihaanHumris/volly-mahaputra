import { createPool, isDbConfigured } from "@/db";
import {
  calculateMvpScore,
  calculatePoolStandings,
  type StandingRow,
} from "@/lib/tournament";

export interface SiteContent {
  heroTitle: string;
  heroSubtitle: string;
  aboutTitle: string;
  aboutBody: string;
  gorName: string;
  gorAddress: string;
  mapsEmbedUrl: string | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  announcement: string | null;
  sponsors: Array<{ name: string; tier?: string; logoUrl?: string }>;
  gallery: Array<{ title: string; caption?: string; imageUrl?: string }>;
}

export interface MatchSummary {
  id: string;
  poolId: string | null;
  poolName: string | null;
  phase: "pool" | "quarterfinal" | "semifinal" | "third_place" | "final";
  matchLabel: string | null;
  court: string;
  scheduledAt: string;
  status: "scheduled" | "live" | "finished";
  homeTeamId: string;
  homeTeamName: string;
  homeShortName: string;
  homeLogoUrl: string | null;
  awayTeamId: string;
  awayTeamName: string;
  awayShortName: string;
  awayLogoUrl: string | null;
  homeSets: number;
  awaySets: number;
  isWo: boolean;
  woWinnerId: string | null;
  refereeUserId: string | null;
  refereeName: string | null;
  potmPlayerId: string | null;
  potmPlayerName: string | null;
  potmTeamShort: string | null;
  sets: Array<{
    setNumber: number;
    homePoints: number;
    awayPoints: number;
    winnerTeamId: string | null;
  }>;
  currentSetNumber: number;
  currentHomePoints: number;
  currentAwayPoints: number;
}

export interface MvpRow {
  playerId: string;
  playerName: string;
  jerseyNumber: number;
  position: string;
  teamId: string;
  teamName: string;
  teamShortName: string;
  potmCount: number;
  points: number;
  starterSets: number;
  mvpScore: number;
  isOfficialMvp: boolean;
}

export interface PoolWithStandings {
  id: string;
  name: string;
  standings: StandingRow[];
}

export interface TournamentListItem {
  id: string;
  name: string;
  season: string;
  status: "draft" | "registration" | "active" | "finished";
  thbPdfUrl: string | null;
  rosterLocked: boolean;
  officialMvpPlayerId: string | null;
  teamCount: number;
  matchCount: number;
  liveCount: number;
  createdAt: string;
}

export interface PublicPortalData {
  dbConfigured: boolean;
  tournaments: TournamentListItem[];
  tournament: {
    id: string;
    name: string;
    season: string;
    status: string;
    thbPdfUrl: string | null;
    rosterLocked: boolean;
    officialMvpPlayerId: string | null;
  } | null;
  content: SiteContent;
  pools: PoolWithStandings[];
  matches: MatchSummary[];
  mvpLeaderboard: MvpRow[];
  topScorers: MvpRow[];
  teamCount: number;
}

export const DEFAULT_CONTENT: SiteContent = {
  heroTitle: "Turnamen Voli Indoor Mahaputra Ende",
  heroSubtitle:
    "Platform resmi klub bola voli Maha Putra Ende (Kabupaten Ende, Flores, NTT) — live score, klasemen 4 pool otomatis, starting line-up, dan peringkat Pemain Terbaik (MVP) dengan regulasi THB Best of 5.",
  aboutTitle: "Tentang Maha Putra Ende",
  aboutBody:
    "Maha Putra Ende adalah klub bola voli asal Kabupaten Ende, Pulau Flores, Nusa Tenggara Timur (NTT) yang aktif berkompetisi di turnamen lokal, regional Flores, hingga tingkat nasional. Melalui rekomendasi resmi Pengprov PBVSI NTT, Maha Putra Ende pernah mewakili provinsi pada Kejuaraan Nasional (Kejurnas) Antar Klub / Livoli Divisi 1 Putra di GOR Poltekpar, Lombok Tengah, NTB.",
  gorName: "Venue Voli Indoor Kabupaten Ende",
  gorAddress: "Kabupaten Ende, Flores, Nusa Tenggara Timur (NTT)",
  mapsEmbedUrl:
    "https://maps.google.com/maps?q=Ende%2C%20Flores%2C%20Nusa%20Tenggara%20Timur&t=&z=13&ie=UTF8&iwloc=&output=embed",
  contactName: "Manajemen Maha Putra Ende",
  contactPhone: "Diisi via CMS Admin",
  contactEmail: "panitia@mahaputraende.id",
  announcement: null,
  sponsors: [],
  gallery: [],
};

export async function getPublicPortalData(selectedTournamentId?: string): Promise<PublicPortalData> {
  if (!isDbConfigured()) {
    return {
      dbConfigured: false,
      tournaments: [],
      tournament: null,
      content: DEFAULT_CONTENT,
      pools: [],
      matches: [],
      mvpLeaderboard: [],
      topScorers: [],
      teamCount: 0,
    };
  }

  const pool = createPool();
  try {
    const [tListRes, cRes] = await Promise.all([
      pool.query(
        `SELECT tr.*,
                (SELECT COUNT(*)::int FROM teams tm WHERE tm.tournament_id = tr.id) AS team_count,
                (SELECT COUNT(*)::int FROM matches m WHERE m.tournament_id = tr.id) AS match_count,
                (SELECT COUNT(*)::int FROM matches m WHERE m.tournament_id = tr.id AND m.status = 'live') AS live_count
         FROM tournaments tr
         ORDER BY CASE tr.status WHEN 'active' THEN 0 WHEN 'registration' THEN 1 WHEN 'draft' THEN 2 ELSE 3 END,
                  tr.created_at DESC`
      ),
      pool.query(`SELECT * FROM site_content WHERE id = 1`),
    ]);

    const tournaments: TournamentListItem[] = tListRes.rows.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      season: r.season as string,
      status: r.status as TournamentListItem["status"],
      thbPdfUrl: (r.thb_pdf_url ?? null) as string | null,
      rosterLocked: Boolean(r.roster_locked),
      officialMvpPlayerId: (r.official_mvp_player_id ?? null) as string | null,
      teamCount: r.team_count as number,
      matchCount: r.match_count as number,
      liveCount: r.live_count as number,
      createdAt: new Date(r.created_at).toISOString(),
    }));

    const tRow =
      (selectedTournamentId
        ? tListRes.rows.find((r) => r.id === selectedTournamentId)
        : undefined) ?? tListRes.rows[0];
    const cRow = cRes.rows[0];
    const content: SiteContent = cRow
      ? {
          heroTitle: cRow.hero_title,
          heroSubtitle: cRow.hero_subtitle,
          aboutTitle: cRow.about_title,
          aboutBody: cRow.about_body,
          gorName: cRow.gor_name,
          gorAddress: cRow.gor_address,
          mapsEmbedUrl: cRow.maps_embed_url,
          contactName: cRow.contact_name,
          contactPhone: cRow.contact_phone,
          contactEmail: cRow.contact_email,
          announcement: cRow.announcement,
          sponsors: Array.isArray(cRow.sponsors) ? cRow.sponsors : [],
          gallery: Array.isArray(cRow.gallery) ? cRow.gallery : [],
        }
      : DEFAULT_CONTENT;

    if (!tRow) {
      return {
        dbConfigured: true,
        tournaments: [],
        tournament: null,
        content,
        pools: [],
        matches: [],
        mvpLeaderboard: [],
        topScorers: [],
        teamCount: 0,
      };
    }

    const tournamentId = tRow.id as string;
    const [poolsRes, teamsRes, matchesRes, setsRes, mvpRes] = await Promise.all([
      pool.query(
        `SELECT id, name, sort_order FROM pools WHERE tournament_id = $1 ORDER BY sort_order ASC, name ASC`,
        [tournamentId]
      ),
      pool.query(
        `SELECT id, pool_id, name, short_name, logo_url, status FROM teams WHERE tournament_id = $1 AND status = 'verified' ORDER BY name ASC`,
        [tournamentId]
      ),
      pool.query(
        `SELECT m.*,
                p.name AS pool_name,
                ht.name AS home_name, ht.short_name AS home_short, ht.logo_url AS home_logo,
                at.name AS away_name, at.short_name AS away_short, at.logo_url AS away_logo,
                u.name AS referee_name,
                pp.full_name AS potm_name, pt.short_name AS potm_team_short
         FROM matches m
         JOIN teams ht ON ht.id = m.home_team_id
         JOIN teams at ON at.id = m.away_team_id
         LEFT JOIN pools p ON p.id = m.pool_id
         LEFT JOIN users u ON u.id = m.referee_user_id
         LEFT JOIN players pp ON pp.id = m.potm_player_id
         LEFT JOIN teams pt ON pt.id = pp.team_id
         WHERE m.tournament_id = $1
         ORDER BY CASE m.status WHEN 'live' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END, m.scheduled_at ASC`,
        [tournamentId]
      ),
      pool.query(
        `SELECT ms.match_id, ms.set_number, ms.home_points, ms.away_points, ms.winner_team_id
         FROM match_sets ms
         JOIN matches m ON m.id = ms.match_id
         WHERE m.tournament_id = $1
         ORDER BY ms.set_number ASC`,
        [tournamentId]
      ),
      pool.query(
        `WITH participated AS (
           SELECT DISTINCT ml.player_id
           FROM match_lineups ml
           JOIN matches m ON m.id = ml.match_id
           WHERE m.tournament_id = $1 AND ml.role_in_match IN ('starter', 'sub')
         ),
         pts AS (
           SELECT pe.player_id, COUNT(*)::int AS total_points
           FROM point_events pe
           JOIN matches m ON m.id = pe.match_id
           WHERE m.tournament_id = $1 AND pe.event_type = 'point' AND pe.player_id IS NOT NULL
           GROUP BY pe.player_id
         ),
         potm AS (
           SELECT m.potm_player_id AS player_id, COUNT(*)::int AS potm_count
           FROM matches m
           WHERE m.tournament_id = $1 AND m.status = 'finished' AND m.potm_player_id IS NOT NULL
           GROUP BY m.potm_player_id
         ),
         starter_sets AS (
           SELECT ml.player_id, COUNT(ms.id)::int AS sets_played
           FROM match_lineups ml
           JOIN matches m ON m.id = ml.match_id
           JOIN match_sets ms ON ms.match_id = m.id
           WHERE m.tournament_id = $1 AND ml.role_in_match = 'starter'
           GROUP BY ml.player_id
         )
         SELECT pl.id AS player_id, pl.full_name, pl.jersey_number, pl.position,
                t.id AS team_id, t.name AS team_name, t.short_name AS team_short,
                COALESCE(potm.potm_count, 0)::int AS potm_count,
                COALESCE(pts.total_points, 0)::int AS total_points,
                COALESCE(starter_sets.sets_played, 0)::int AS starter_sets
         FROM participated par
         JOIN players pl ON pl.id = par.player_id
         JOIN teams t ON t.id = pl.team_id
         LEFT JOIN pts ON pts.player_id = pl.id
         LEFT JOIN potm ON potm.player_id = pl.id
         LEFT JOIN starter_sets ON starter_sets.player_id = pl.id`,
        [tournamentId]
      ),
    ]);

    const setsByMatch = new Map<string, MatchSummary["sets"]>();
    for (const s of setsRes.rows) {
      const list = setsByMatch.get(s.match_id) ?? [];
      list.push({
        setNumber: s.set_number,
        homePoints: s.home_points,
        awayPoints: s.away_points,
        winnerTeamId: s.winner_team_id,
      });
      setsByMatch.set(s.match_id, list);
    }

    const matches: MatchSummary[] = matchesRes.rows.map((m) => {
      const mSets = setsByMatch.get(m.id) ?? [];
      const activeSet =
        mSets.find((s) => !s.winnerTeamId) ?? mSets[mSets.length - 1] ?? {
          setNumber: 1,
          homePoints: 0,
          awayPoints: 0,
          winnerTeamId: null,
        };
      return {
        id: m.id,
        poolId: m.pool_id,
        poolName: m.pool_name,
        phase: m.phase,
        matchLabel: m.match_label,
        court: m.court,
        scheduledAt: new Date(m.scheduled_at).toISOString(),
        status: m.status,
        homeTeamId: m.home_team_id,
        homeTeamName: m.home_name,
        homeShortName: m.home_short,
        homeLogoUrl: m.home_logo,
        awayTeamId: m.away_team_id,
        awayTeamName: m.away_name,
        awayShortName: m.away_short,
        awayLogoUrl: m.away_logo,
        homeSets: m.home_sets,
        awaySets: m.away_sets,
        isWo: Boolean(m.is_wo),
        woWinnerId: m.wo_winner_id,
        refereeUserId: m.referee_user_id,
        refereeName: m.referee_name,
        potmPlayerId: m.potm_player_id,
        potmPlayerName: m.potm_name,
        potmTeamShort: m.potm_team_short,
        sets: mSets,
        currentSetNumber: activeSet.setNumber,
        currentHomePoints: activeSet.homePoints,
        currentAwayPoints: activeSet.awayPoints,
      };
    });

    const pools: PoolWithStandings[] = poolsRes.rows.map((p) => {
      const poolTeams = teamsRes.rows
        .filter((t) => t.pool_id === p.id)
        .map((t) => ({
          id: t.id as string,
          name: t.name as string,
          shortName: t.short_name as string,
          logoUrl: (t.logo_url ?? null) as string | null,
        }));
      const poolMatches = matches
        .filter((m) => m.poolId === p.id && m.phase === "pool")
        .map((m) => ({
          id: m.id,
          homeTeamId: m.homeTeamId,
          awayTeamId: m.awayTeamId,
          homeSets: m.homeSets,
          awaySets: m.awaySets,
          status: m.status,
          isWo: m.isWo,
          woWinnerId: m.woWinnerId,
        }));
      const poolSets = setsRes.rows.map((s) => ({
        matchId: s.match_id as string,
        setNumber: s.set_number as number,
        homePoints: s.home_points as number,
        awayPoints: s.away_points as number,
      }));
      return {
        id: p.id,
        name: p.name,
        standings: calculatePoolStandings(poolTeams, poolMatches, poolSets),
      };
    });

    const mvpRows: MvpRow[] = mvpRes.rows.map((r) => ({
      playerId: r.player_id,
      playerName: r.full_name,
      jerseyNumber: r.jersey_number,
      position: r.position,
      teamId: r.team_id,
      teamName: r.team_name,
      teamShortName: r.team_short,
      potmCount: r.potm_count,
      points: r.total_points,
      starterSets: r.starter_sets,
      mvpScore: calculateMvpScore({
        potmCount: r.potm_count,
        points: r.total_points,
        starterSets: r.starter_sets,
      }),
      isOfficialMvp: tRow.official_mvp_player_id === r.player_id,
    }));

    const mvpLeaderboard = [...mvpRows].sort(
      (a, b) => b.mvpScore - a.mvpScore || b.potmCount - a.potmCount || b.points - a.points
    );
    const topScorers = [...mvpRows].sort((a, b) => b.points - a.points || b.mvpScore - a.mvpScore);

    return {
      dbConfigured: true,
      tournaments,
      tournament: {
        id: tRow.id,
        name: tRow.name,
        season: tRow.season,
        status: tRow.status,
        thbPdfUrl: tRow.thb_pdf_url,
        rosterLocked: Boolean(tRow.roster_locked),
        officialMvpPlayerId: tRow.official_mvp_player_id,
      },
      content,
      pools,
      matches,
      mvpLeaderboard,
      topScorers,
      teamCount: teamsRes.rows.length,
    };
  } finally {
    await pool.end();
  }
}

export interface MatchDetailData {
  tournamentName: string;
  tournamentSeason: string;
  match: MatchSummary & {
    lineupLockedHome: boolean;
    lineupLockedAway: boolean;
  };
  homeLineup: Array<{
    playerId: string;
    fullName: string;
    jerseyNumber: number;
    position: string;
    isCaptain: boolean;
    roleInMatch: "starter" | "libero" | "sub";
    isOnCourt: boolean;
    points: number;
  }>;
  awayLineup: Array<{
    playerId: string;
    fullName: string;
    jerseyNumber: number;
    position: string;
    isCaptain: boolean;
    roleInMatch: "starter" | "libero" | "sub";
    isOnCourt: boolean;
    points: number;
  }>;
  homeRoster: Array<{ id: string; fullName: string; jerseyNumber: number; position: string; isCaptain: boolean }>;
  awayRoster: Array<{ id: string; fullName: string; jerseyNumber: number; position: string; isCaptain: boolean }>;
  recentEvents: Array<{
    id: string;
    setNumber: number;
    scoringTeamId: string;
    playerId: string | null;
    playerName: string | null;
    jerseyNumber: number | null;
    eventType: "point" | "opponent_error";
    createdAt: string;
  }>;
  potmCandidates: Array<{
    playerId: string;
    fullName: string;
    jerseyNumber: number;
    teamId: string;
    teamShort: string;
    points: number;
  }>;
}

export async function getMatchDetail(matchId: string): Promise<MatchDetailData | null> {
  if (!isDbConfigured()) return null;
  const pool = createPool();
  try {
    const mRes = await pool.query(
      `SELECT m.*,
              tr.name AS tournament_name, tr.season AS tournament_season,
              p.name AS pool_name,
              ht.name AS home_name, ht.short_name AS home_short, ht.logo_url AS home_logo,
              at.name AS away_name, at.short_name AS away_short, at.logo_url AS away_logo,
              u.name AS referee_name,
              pp.full_name AS potm_name, pt.short_name AS potm_team_short
       FROM matches m
       JOIN tournaments tr ON tr.id = m.tournament_id
       JOIN teams ht ON ht.id = m.home_team_id
       JOIN teams at ON at.id = m.away_team_id
       LEFT JOIN pools p ON p.id = m.pool_id
       LEFT JOIN users u ON u.id = m.referee_user_id
       LEFT JOIN players pp ON pp.id = m.potm_player_id
       LEFT JOIN teams pt ON pt.id = pp.team_id
       WHERE m.id = $1`,
      [matchId]
    );
    const m = mRes.rows[0];
    if (!m) return null;

    const [setsRes, lineupsRes, rosterRes, ptsRes, eventsRes] = await Promise.all([
      pool.query(
        `SELECT set_number, home_points, away_points, winner_team_id FROM match_sets WHERE match_id = $1 ORDER BY set_number ASC`,
        [matchId]
      ),
      pool.query(
        `SELECT ml.team_id, ml.player_id, ml.role_in_match, ml.is_on_court,
                pl.full_name, pl.jersey_number, pl.position, pl.is_captain
         FROM match_lineups ml
         JOIN players pl ON pl.id = ml.player_id
         WHERE ml.match_id = $1
         ORDER BY pl.jersey_number ASC`,
        [matchId]
      ),
      pool.query(
        `SELECT id, team_id, full_name, jersey_number, position, is_captain
         FROM players WHERE team_id IN ($1, $2) ORDER BY jersey_number ASC`,
        [m.home_team_id, m.away_team_id]
      ),
      pool.query(
        `SELECT player_id, COUNT(*)::int AS points
         FROM point_events
         WHERE match_id = $1 AND event_type = 'point' AND player_id IS NOT NULL
         GROUP BY player_id`,
        [matchId]
      ),
      pool.query(
        `SELECT pe.id, pe.set_number, pe.scoring_team_id, pe.player_id, pe.event_type, pe.created_at,
                pl.full_name, pl.jersey_number
         FROM point_events pe
         LEFT JOIN players pl ON pl.id = pe.player_id
         WHERE pe.match_id = $1
         ORDER BY pe.created_at DESC
         LIMIT 20`,
        [matchId]
      ),
    ]);

    const pointsMap = new Map<string, number>();
    for (const r of ptsRes.rows) pointsMap.set(r.player_id, r.points);

    const sets = setsRes.rows.map((s) => ({
      setNumber: s.set_number as number,
      homePoints: s.home_points as number,
      awayPoints: s.away_points as number,
      winnerTeamId: (s.winner_team_id ?? null) as string | null,
    }));
    const activeSet =
      sets.find((s) => !s.winnerTeamId) ?? sets[sets.length - 1] ?? {
        setNumber: 1,
        homePoints: 0,
        awayPoints: 0,
        winnerTeamId: null,
      };

    const mapLineup = (teamId: string) =>
      lineupsRes.rows
        .filter((l) => l.team_id === teamId)
        .map((l) => ({
          playerId: l.player_id as string,
          fullName: l.full_name as string,
          jerseyNumber: l.jersey_number as number,
          position: l.position as string,
          isCaptain: Boolean(l.is_captain),
          roleInMatch: l.role_in_match as "starter" | "libero" | "sub",
          isOnCourt: Boolean(l.is_on_court),
          points: pointsMap.get(l.player_id) ?? 0,
        }));

    const homeLineup = mapLineup(m.home_team_id);
    const awayLineup = mapLineup(m.away_team_id);

    const mapRoster = (teamId: string) =>
      rosterRes.rows
        .filter((p) => p.team_id === teamId)
        .map((p) => ({
          id: p.id as string,
          fullName: p.full_name as string,
          jerseyNumber: p.jersey_number as number,
          position: p.position as string,
          isCaptain: Boolean(p.is_captain),
        }));

    const potmCandidates = [
      ...homeLineup.map((p) => ({
        playerId: p.playerId,
        fullName: p.fullName,
        jerseyNumber: p.jerseyNumber,
        teamId: m.home_team_id as string,
        teamShort: m.home_short as string,
        points: p.points,
      })),
      ...awayLineup.map((p) => ({
        playerId: p.playerId,
        fullName: p.fullName,
        jerseyNumber: p.jerseyNumber,
        teamId: m.away_team_id as string,
        teamShort: m.away_short as string,
        points: p.points,
      })),
    ].sort((a, b) => b.points - a.points);

    return {
      tournamentName: (m.tournament_name ?? "Mahaputra Ende Cup") as string,
      tournamentSeason: (m.tournament_season ?? "2026") as string,
      match: {
        id: m.id,
        poolId: m.pool_id,
        poolName: m.pool_name,
        phase: m.phase,
        matchLabel: m.match_label,
        court: m.court,
        scheduledAt: new Date(m.scheduled_at).toISOString(),
        status: m.status,
        homeTeamId: m.home_team_id,
        homeTeamName: m.home_name,
        homeShortName: m.home_short,
        homeLogoUrl: m.home_logo,
        awayTeamId: m.away_team_id,
        awayTeamName: m.away_name,
        awayShortName: m.away_short,
        awayLogoUrl: m.away_logo,
        homeSets: m.home_sets,
        awaySets: m.away_sets,
        isWo: Boolean(m.is_wo),
        woWinnerId: m.wo_winner_id,
        refereeUserId: m.referee_user_id,
        refereeName: m.referee_name,
        potmPlayerId: m.potm_player_id,
        potmPlayerName: m.potm_name,
        potmTeamShort: m.potm_team_short,
        sets,
        currentSetNumber: activeSet.setNumber,
        currentHomePoints: activeSet.homePoints,
        currentAwayPoints: activeSet.awayPoints,
        lineupLockedHome: Boolean(m.lineup_locked_home),
        lineupLockedAway: Boolean(m.lineup_locked_away),
      },
      homeLineup,
      awayLineup,
      homeRoster: mapRoster(m.home_team_id),
      awayRoster: mapRoster(m.away_team_id),
      recentEvents: eventsRes.rows.map((e) => ({
        id: e.id,
        setNumber: e.set_number,
        scoringTeamId: e.scoring_team_id,
        playerId: e.player_id,
        playerName: e.full_name,
        jerseyNumber: e.jersey_number,
        eventType: e.event_type,
        createdAt: new Date(e.created_at).toISOString(),
      })),
      potmCandidates,
    };
  } finally {
    await pool.end();
  }
}
