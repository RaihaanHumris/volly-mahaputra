import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePoolStandings,
  calculateMvpScore,
  isSetWon,
  validateLineup,
  generateRoundRobinPairs,
  recomputeSetsFromEvents,
  buildKnockoutPairs,
  buildSemifinalPairs,
  buildFinalsPairs,
} from "./tournament.ts";

test("tie-breaker puts 2 wins (4 pts) above 1 win (5 pts)", () => {
  const teams = [
    { id: "A", name: "Team A", shortName: "A", logoUrl: null },
    { id: "B", name: "Team B", shortName: "B", logoUrl: null },
    { id: "C", name: "Team C", shortName: "C", logoUrl: null },
    { id: "D", name: "Team D", shortName: "D", logoUrl: null },
  ];
  // A wins 2 matches 3-2 (4 pts), loses 0-3 (0 pts) => 2W, 4pts
  // B wins 1 match 3-0 (3 pts), loses 2 matches 2-3 (2 pts) => 1W, 5pts
  const matches = [
    { id: "m1", homeTeamId: "A", awayTeamId: "B", homeSets: 3, awaySets: 2, status: "finished" as const },
    { id: "m2", homeTeamId: "A", awayTeamId: "C", homeSets: 3, awaySets: 2, status: "finished" as const },
    { id: "m3", homeTeamId: "B", awayTeamId: "C", homeSets: 3, awaySets: 0, status: "finished" as const },
    { id: "m4", homeTeamId: "B", awayTeamId: "D", homeSets: 2, awaySets: 3, status: "finished" as const },
    { id: "m5", homeTeamId: "D", awayTeamId: "A", homeSets: 3, awaySets: 0, status: "finished" as const },
  ];
  const standings = calculatePoolStandings(teams, matches, []);
  const rankA = standings.findIndex((r) => r.teamId === "A");
  const rankB = standings.findIndex((r) => r.teamId === "B");
  assert.ok(rankA < rankB, `Expected Team A above Team B, got A=${rankA}, B=${rankB}`);
  assert.equal(standings[rankA].wins, 2);
  assert.equal(standings[rankA].points, 4);
  assert.equal(standings[rankB].wins, 1);
  assert.equal(standings[rankB].points, 5);
});

test("set ratio handles zero sets lost as MAX without division by zero", () => {
  const teams = [
    { id: "A", name: "Alpha", shortName: "ALP", logoUrl: null },
    { id: "B", name: "Beta", shortName: "BET", logoUrl: null },
  ];
  const matches = [
    { id: "m1", homeTeamId: "A", awayTeamId: "B", homeSets: 3, awaySets: 0, status: "finished" as const, isWo: true, woWinnerId: "A" },
  ];
  const standings = calculatePoolStandings(teams, matches, []);
  assert.equal(standings[0].teamId, "A");
  assert.equal(standings[0].setRatioLabel, "MAX");
  assert.equal(standings[0].pointRatioLabel, "MAX");
  assert.equal(standings[0].pointsWon, 75);
  assert.equal(standings[1].points, 0);
  assert.equal(standings[1].setRatioLabel, "0.000");
});

test("isSetWon enforces win-by-2 deuce and 15pt set 5", () => {
  assert.equal(isSetWon(25, 24, 1), null);
  assert.equal(isSetWon(26, 24, 1), "home");
  assert.equal(isSetWon(15, 14, 5), null);
  assert.equal(isSetWon(14, 16, 5), "away");
});

test("recomputeSetsFromEvents accurately handles Best of 5 and Undo", () => {
  const events: Array<{ scoringTeamId: string }> = [];
  for (let i = 0; i < 25; i += 1) events.push({ scoringTeamId: "H" });
  for (let i = 0; i < 25; i += 1) events.push({ scoringTeamId: "H" });
  for (let i = 0; i < 25; i += 1) events.push({ scoringTeamId: "H" });

  const done = recomputeSetsFromEvents(events, "H", "A");
  assert.equal(done.isFinished, true);
  assert.equal(done.homeSets, 3);
  assert.equal(done.awaySets, 0);
  assert.equal(done.winnerTeamId, "H");

  // Simulate Undo of last point
  const undone = recomputeSetsFromEvents(events.slice(0, -1), "H", "A");
  assert.equal(undone.isFinished, false);
  assert.equal(undone.homeSets, 2);
  assert.equal(undone.currentSetNumber, 3);
  assert.equal(undone.sets[2].homePoints, 24);
});

test("validateLineup enforces exactly 6 starters and unique jerseys", () => {
  const roster = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, jerseyNumber: i + 1 }));
  assert.equal(validateLineup({ starterIds: ["p1", "p2", "p3", "p4", "p5"], liberoIds: [], roster }).valid, false);
  assert.equal(validateLineup({ starterIds: ["p1", "p2", "p3", "p4", "p5", "p6"], liberoIds: ["p7"], roster }).valid, true);
  assert.equal(validateLineup({ starterIds: ["p1", "p2", "p3", "p4", "p5", "p6"], liberoIds: ["p6"], roster }).valid, false);
  const dupRoster = [...roster.slice(0, 6), { id: "p7", jerseyNumber: 1 }];
  assert.equal(validateLineup({ starterIds: ["p1", "p2", "p3", "p4", "p5", "p6"], liberoIds: ["p7"], roster: dupRoster }).valid, false);
});

test("calculateMvpScore uses exact PRD formula", () => {
  assert.equal(calculateMvpScore({ potmCount: 2, points: 45, starterSets: 10 }), 2 * 15 + 45 + 10 * 2);
});

test("generateRoundRobinPairs produces 6 matches for 4 teams", () => {
  assert.equal(generateRoundRobinPairs(["1", "2", "3", "4"]).length, 6);
});

test("buildKnockoutPairs maps 1A vs 2B etc", () => {
  const qf = buildKnockoutPairs({
    "Pool A": ["A1", "A2"],
    "Pool B": ["B1", "B2"],
    "Pool C": ["C1", "C2"],
    "Pool D": ["D1", "D2"],
  });
  assert.equal(qf.length, 4);
  assert.equal(qf[0].homeTeamId, "A1");
  assert.equal(qf[0].awayTeamId, "B2");
});

test("buildSemifinalPairs and buildFinalsPairs advance winners and losers", () => {
  const qf = [
    { label: "QF 1", homeTeamId: "A1", awayTeamId: "B2", homeSets: 3, awaySets: 1, status: "finished" as const },
    { label: "QF 2", homeTeamId: "B1", awayTeamId: "A2", homeSets: 2, awaySets: 3, status: "finished" as const },
    { label: "QF 3", homeTeamId: "C1", awayTeamId: "D2", homeSets: 3, awaySets: 0, status: "finished" as const },
    { label: "QF 4", homeTeamId: "D1", awayTeamId: "C2", homeSets: 3, awaySets: 2, status: "finished" as const },
  ];
  const sf = buildSemifinalPairs(qf);
  assert.equal(sf.length, 2);
  assert.equal(sf[0].homeTeamId, "A1");
  assert.equal(sf[0].awayTeamId, "C1");
  assert.equal(sf[1].homeTeamId, "A2");
  assert.equal(sf[1].awayTeamId, "D1");

  const finals = buildFinalsPairs([
    { label: sf[0].label, homeTeamId: "A1", awayTeamId: "C1", homeSets: 3, awaySets: 0, status: "finished" as const },
    { label: sf[1].label, homeTeamId: "A2", awayTeamId: "D1", homeSets: 1, awaySets: 3, status: "finished" as const },
  ]);
  assert.equal(finals.length, 2);
  assert.equal(finals[0].phase, "final");
  assert.equal(finals[0].homeTeamId, "A1");
  assert.equal(finals[0].awayTeamId, "D1");
  assert.equal(finals[1].phase, "third_place");
  assert.equal(finals[1].homeTeamId, "C1");
  assert.equal(finals[1].awayTeamId, "A2");
});
