export const POSITIONS = [
  "Outside Hitter",
  "Opposite",
  "Middle Blocker",
  "Setter",
  "Libero",
] as const;

export type Position = (typeof POSITIONS)[number];

export type Role = "admin" | "referee" | "team_manager";

export interface TeamStandingInput {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
}

export interface MatchStandingInput {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  homeSets: number;
  awaySets: number;
  status: "scheduled" | "live" | "finished";
  isWo?: boolean;
  woWinnerId?: string | null;
}

export interface SetStandingInput {
  matchId: string;
  setNumber: number;
  homePoints: number;
  awayPoints: number;
}

export interface StandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  logoUrl: string | null;
  played: number;
  wins: number;
  losses: number;
  points: number;
  setsWon: number;
  setsLost: number;
  setRatio: number;
  setRatioLabel: string;
  pointsWon: number;
  pointsLost: number;
  pointRatio: number;
  pointRatioLabel: string;
  rank: number;
  qualified: boolean;
}

export function getSetTarget(setNumber: number): number {
  return setNumber === 5 ? 15 : 25;
}

export function isSetWon(
  homePoints: number,
  awayPoints: number,
  setNumber: number
): "home" | "away" | null {
  const target = getSetTarget(setNumber);
  if (homePoints >= target && homePoints - awayPoints >= 2) return "home";
  if (awayPoints >= target && awayPoints - homePoints >= 2) return "away";
  return null;
}

export function getMatchPoints(setsWon: number, setsLost: number): number {
  if (setsWon === 3 && (setsLost === 0 || setsLost === 1)) return 3;
  if (setsWon === 3 && setsLost === 2) return 2;
  if (setsWon === 2 && setsLost === 3) return 1;
  return 0;
}

export function formatRatio(won: number, lost: number): { value: number; label: string } {
  if (lost === 0) {
    if (won === 0) return { value: 0, label: "0.000" };
    return { value: Number.POSITIVE_INFINITY, label: "MAX" };
  }
  const value = won / lost;
  return { value, label: value.toFixed(3) };
}

export function calculatePoolStandings(
  teams: TeamStandingInput[],
  matches: MatchStandingInput[],
  sets: SetStandingInput[]
): StandingRow[] {
  const setsByMatch = new Map<string, SetStandingInput[]>();
  for (const s of sets) {
    const list = setsByMatch.get(s.matchId) ?? [];
    list.push(s);
    setsByMatch.set(s.matchId, list);
  }

  // Track head-to-head winner between any two teams
  const headToHead = new Map<string, string>();
  const rows = new Map<string, Omit<StandingRow, "rank" | "qualified" | "setRatio" | "setRatioLabel" | "pointRatio" | "pointRatioLabel">>();

  for (const t of teams) {
    rows.set(t.id, {
      teamId: t.id,
      teamName: t.name,
      shortName: t.shortName,
      logoUrl: t.logoUrl,
      played: 0,
      wins: 0,
      losses: 0,
      points: 0,
      setsWon: 0,
      setsLost: 0,
      pointsWon: 0,
      pointsLost: 0,
    });
  }

  for (const m of matches) {
    if (m.status !== "finished") continue;
    const home = rows.get(m.homeTeamId);
    const away = rows.get(m.awayTeamId);
    if (!home || !away) continue;

    let homeSets = m.homeSets;
    let awaySets = m.awaySets;
    let homePts = 0;
    let awayPts = 0;

    if (m.isWo && m.woWinnerId) {
      if (m.woWinnerId === m.homeTeamId) {
        homeSets = 3;
        awaySets = 0;
        homePts = 75;
        awayPts = 0;
      } else {
        homeSets = 0;
        awaySets = 3;
        homePts = 0;
        awayPts = 75;
      }
    } else {
      const mSets = setsByMatch.get(m.id) ?? [];
      for (const s of mSets) {
        homePts += s.homePoints;
        awayPts += s.awayPoints;
      }
    }

    home.played += 1;
    away.played += 1;
    home.setsWon += homeSets;
    home.setsLost += awaySets;
    away.setsWon += awaySets;
    away.setsLost += homeSets;
    home.pointsWon += homePts;
    home.pointsLost += awayPts;
    away.pointsWon += awayPts;
    away.pointsLost += homePts;

    if (homeSets > awaySets) {
      home.wins += 1;
      away.losses += 1;
      home.points += getMatchPoints(homeSets, awaySets);
      away.points += getMatchPoints(awaySets, homeSets);
      headToHead.set(`${home.teamId}:${away.teamId}`, home.teamId);
      headToHead.set(`${away.teamId}:${home.teamId}`, home.teamId);
    } else if (awaySets > homeSets) {
      away.wins += 1;
      home.losses += 1;
      away.points += getMatchPoints(awaySets, homeSets);
      home.points += getMatchPoints(homeSets, awaySets);
      headToHead.set(`${home.teamId}:${away.teamId}`, away.teamId);
      headToHead.set(`${away.teamId}:${home.teamId}`, away.teamId);
    }
  }

  const enriched: StandingRow[] = [...rows.values()].map((r) => {
    const sr = formatRatio(r.setsWon, r.setsLost);
    const pr = formatRatio(r.pointsWon, r.pointsLost);
    return {
      ...r,
      setRatio: sr.value,
      setRatioLabel: sr.label,
      pointRatio: pr.value,
      pointRatioLabel: pr.label,
      rank: 0,
      qualified: false,
    };
  });

  // 5-level tie-breaker: Wins -> Points -> Set Ratio -> Point Ratio -> Head-to-Head
  enriched.sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.points !== a.points) return b.points - a.points;
    if (b.setRatio !== a.setRatio) return b.setRatio > a.setRatio ? 1 : -1;
    if (b.pointRatio !== a.pointRatio) return b.pointRatio > a.pointRatio ? 1 : -1;
    const h2hWinner = headToHead.get(`${a.teamId}:${b.teamId}`);
    if (h2hWinner === a.teamId) return -1;
    if (h2hWinner === b.teamId) return 1;
    return a.teamName.localeCompare(b.teamName);
  });

  return enriched.map((row, idx) => ({
    ...row,
    rank: idx + 1,
    qualified: idx < 2,
  }));
}

export function calculateMvpScore(input: {
  potmCount: number;
  points: number;
  starterSets: number;
}): number {
  return input.potmCount * 15 + input.points * 1 + input.starterSets * 2;
}

export function validateLineup(input: {
  starterIds: string[];
  liberoIds: string[];
  roster: { id: string; jerseyNumber: number }[];
}): { valid: boolean; error?: string } {
  const { starterIds, liberoIds, roster } = input;
  if (starterIds.length !== 6) {
    return { valid: false, error: "Harus memilih tepat 6 pemain starter." };
  }
  if (liberoIds.length > 2) {
    return { valid: false, error: "Maksimal 2 Libero yang dapat dipilih." };
  }
  const uniqueStarters = new Set(starterIds);
  if (uniqueStarters.size !== starterIds.length) {
    return { valid: false, error: "Terdapat pemain duplikat pada daftar starter." };
  }
  const uniqueLiberos = new Set(liberoIds);
  if (uniqueLiberos.size !== liberoIds.length) {
    return { valid: false, error: "Terdapat pemain duplikat pada daftar libero." };
  }
  for (const id of liberoIds) {
    if (uniqueStarters.has(id)) {
      return { valid: false, error: "Pemain yang sama tidak boleh menjadi starter dan libero sekaligus." };
    }
  }
  const rosterMap = new Map(roster.map((p) => [p.id, p]));
  const usedJerseys = new Set<number>();
  for (const id of [...starterIds, ...liberoIds]) {
    const player = rosterMap.get(id);
    if (!player) {
      return { valid: false, error: "Terdapat pemain yang tidak terdaftar di roster tim." };
    }
    if (usedJerseys.has(player.jerseyNumber)) {
      return { valid: false, error: `Nomor punggung #${player.jerseyNumber} terduplikasi.` };
    }
    usedJerseys.add(player.jerseyNumber);
  }
  return { valid: true };
}

export function generateRoundRobinPairs(teamIds: string[]): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i < teamIds.length; i += 1) {
    for (let j = i + 1; j < teamIds.length; j += 1) {
      pairs.push([teamIds[i], teamIds[j]]);
    }
  }
  return pairs;
}

export interface PointEventReplay {
  scoringTeamId: string;
}

export interface RecomputedMatchScore {
  sets: Array<{
    setNumber: number;
    homePoints: number;
    awayPoints: number;
    winnerTeamId: string | null;
  }>;
  homeSets: number;
  awaySets: number;
  currentSetNumber: number;
  isFinished: boolean;
  winnerTeamId: string | null;
}

export function recomputeSetsFromEvents(
  events: PointEventReplay[],
  homeTeamId: string,
  awayTeamId: string
): RecomputedMatchScore {
  const sets: RecomputedMatchScore["sets"] = [];
  let setNumber = 1;
  let homePoints = 0;
  let awayPoints = 0;
  let homeSets = 0;
  let awaySets = 0;

  for (const ev of events) {
    if (homeSets === 3 || awaySets === 3) break;
    if (ev.scoringTeamId === homeTeamId) homePoints += 1;
    else if (ev.scoringTeamId === awayTeamId) awayPoints += 1;
    else continue;

    const winner = isSetWon(homePoints, awayPoints, setNumber);
    if (winner) {
      const winnerTeamId = winner === "home" ? homeTeamId : awayTeamId;
      sets.push({ setNumber, homePoints, awayPoints, winnerTeamId });
      if (winner === "home") homeSets += 1;
      else awaySets += 1;
      setNumber += 1;
      homePoints = 0;
      awayPoints = 0;
    }
  }

  const isFinished = homeSets === 3 || awaySets === 3;
  if (!isFinished) {
    sets.push({ setNumber, homePoints, awayPoints, winnerTeamId: null });
  }

  return {
    sets,
    homeSets,
    awaySets,
    currentSetNumber: isFinished ? Math.max(1, setNumber - 1) : setNumber,
    isFinished,
    winnerTeamId: homeSets === 3 ? homeTeamId : awaySets === 3 ? awayTeamId : null,
  };
}

export function buildKnockoutPairs(poolTopTwo: Record<string, [string, string]>) {
  // Expected keys: "Pool A", "Pool B", "Pool C", "Pool D"
  const a = poolTopTwo["Pool A"];
  const b = poolTopTwo["Pool B"];
  const c = poolTopTwo["Pool C"];
  const d = poolTopTwo["Pool D"];
  if (!a || !b || !c || !d) return [];
  return [
    { label: "QF 1 (1A vs 2B)", homeTeamId: a[0], awayTeamId: b[1] },
    { label: "QF 2 (1B vs 2A)", homeTeamId: b[0], awayTeamId: a[1] },
    { label: "QF 3 (1C vs 2D)", homeTeamId: c[0], awayTeamId: d[1] },
    { label: "QF 4 (1D vs 2C)", homeTeamId: d[0], awayTeamId: c[1] },
  ];
}

export interface KnockoutMatchOutcome {
  label: string | null;
  homeTeamId: string;
  awayTeamId: string;
  homeSets: number;
  awaySets: number;
  status: "scheduled" | "live" | "finished";
  isWo?: boolean;
  woWinnerId?: string | null;
}

export function getMatchWinnerLoser(m: KnockoutMatchOutcome): { winnerId: string; loserId: string } | null {
  if (m.status !== "finished") return null;
  if (m.isWo && m.woWinnerId) {
    return m.woWinnerId === m.homeTeamId
      ? { winnerId: m.homeTeamId, loserId: m.awayTeamId }
      : { winnerId: m.awayTeamId, loserId: m.homeTeamId };
  }
  if (m.homeSets > m.awaySets) return { winnerId: m.homeTeamId, loserId: m.awayTeamId };
  if (m.awaySets > m.homeSets) return { winnerId: m.awayTeamId, loserId: m.homeTeamId };
  return null;
}

export function buildSemifinalPairs(qfMatches: KnockoutMatchOutcome[]) {
  if (qfMatches.length < 4) return [];
  const sorted = [...qfMatches].sort((a, b) => (a.label ?? "").localeCompare(b.label ?? ""));
  const outcomes = sorted.slice(0, 4).map(getMatchWinnerLoser);
  if (outcomes.some((o) => !o)) return [];
  const [qf1, qf2, qf3, qf4] = outcomes as Array<{ winnerId: string; loserId: string }>;
  return [
    { label: "Semifinal 1 (W-QF1 vs W-QF3)", homeTeamId: qf1.winnerId, awayTeamId: qf3.winnerId },
    { label: "Semifinal 2 (W-QF2 vs W-QF4)", homeTeamId: qf2.winnerId, awayTeamId: qf4.winnerId },
  ];
}

export function buildFinalsPairs(sfMatches: KnockoutMatchOutcome[]) {
  if (sfMatches.length < 2) return [];
  const sorted = [...sfMatches].sort((a, b) => (a.label ?? "").localeCompare(b.label ?? ""));
  const outcomes = sorted.slice(0, 2).map(getMatchWinnerLoser);
  if (outcomes.some((o) => !o)) return [];
  const [sf1, sf2] = outcomes as Array<{ winnerId: string; loserId: string }>;
  return [
    { phase: "final" as const, label: "Final (W-SF1 vs W-SF2)", homeTeamId: sf1.winnerId, awayTeamId: sf2.winnerId },
    { phase: "third_place" as const, label: "Juara 3 (L-SF1 vs L-SF2)", homeTeamId: sf1.loserId, awayTeamId: sf2.loserId },
  ];
}
