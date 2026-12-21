import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { buildFinalsPairs, buildSemifinalPairs } from "@/lib/tournament";

const schema = z.object({
  tournamentId: z.string().uuid().optional(),
  stage: z.enum(["semifinal", "finals"]),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Tahap knockout tidak valid.", 400);

    const pool = createPool();
    try {
      const tRes = body.data.tournamentId
        ? await pool.query(`SELECT id FROM tournaments WHERE id = $1`, [body.data.tournamentId])
        : await pool.query(`SELECT id FROM tournaments ORDER BY created_at DESC LIMIT 1`);
      const tournamentId = tRes.rows[0]?.id as string | undefined;
      if (!tournamentId) return jsonError("Turnamen tidak ditemukan.", 404);

      const refsRes = await pool.query(`SELECT id FROM users WHERE role = 'referee' AND is_active = TRUE ORDER BY name ASC`);
      const refIds = refsRes.rows.map((r) => r.id as string);
      const baseTime = Date.now() + 2 * 60 * 60 * 1000;

      if (body.data.stage === "semifinal") {
        const qfRes = await pool.query(
          `SELECT match_label, home_team_id, away_team_id, home_sets, away_sets, status, is_wo, wo_winner_id
           FROM matches WHERE tournament_id = $1 AND phase = 'quarterfinal' ORDER BY match_label ASC`,
          [tournamentId]
        );
        const sfPairs = buildSemifinalPairs(
          qfRes.rows.map((m) => ({
            label: m.match_label,
            homeTeamId: m.home_team_id,
            awayTeamId: m.away_team_id,
            homeSets: m.home_sets,
            awaySets: m.away_sets,
            status: m.status,
            isWo: Boolean(m.is_wo),
            woWinnerId: m.wo_winner_id,
          }))
        );
        if (sfPairs.length === 0) {
          return jsonError("Pastikan 4 pertandingan Perempat Final (QF 1–4) sudah selesai semua.", 400);
        }

        await pool.query("BEGIN");
        await pool.query(`DELETE FROM matches WHERE tournament_id = $1 AND phase = 'semifinal'`, [tournamentId]);
        for (let i = 0; i < sfPairs.length; i += 1) {
          const p = sfPairs[i];
          await pool.query(
            `INSERT INTO matches (tournament_id, phase, match_label, home_team_id, away_team_id, referee_user_id, court, scheduled_at, status)
             VALUES ($1, 'semifinal', $2, $3, $4, $5, $6, $7, 'scheduled')`,
            [
              tournamentId,
              p.label,
              p.homeTeamId,
              p.awayTeamId,
              refIds.length ? refIds[i % refIds.length] : null,
              i % 2 === 0 ? "Lapangan 1" : "Lapangan 2",
              new Date(baseTime + i * 2 * 60 * 60 * 1000).toISOString(),
            ]
          );
        }
        await pool.query(
          `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'generate_knockout', 'Auto-advance pemenang QF ke Semifinal')`,
          [session.id]
        );
        await pool.query("COMMIT");
        return NextResponse.json({ ok: true, created: sfPairs.length });
      }

      const sfRes = await pool.query(
        `SELECT match_label, home_team_id, away_team_id, home_sets, away_sets, status, is_wo, wo_winner_id
         FROM matches WHERE tournament_id = $1 AND phase = 'semifinal' ORDER BY match_label ASC`,
        [tournamentId]
      );
      const finalsPairs = buildFinalsPairs(
        sfRes.rows.map((m) => ({
          label: m.match_label,
          homeTeamId: m.home_team_id,
          awayTeamId: m.away_team_id,
          homeSets: m.home_sets,
          awaySets: m.away_sets,
          status: m.status,
          isWo: Boolean(m.is_wo),
          woWinnerId: m.wo_winner_id,
        }))
      );
      if (finalsPairs.length === 0) {
        return jsonError("Pastikan 2 pertandingan Semifinal (SF 1–2) sudah selesai semua.", 400);
      }

      await pool.query("BEGIN");
      await pool.query(
        `DELETE FROM matches WHERE tournament_id = $1 AND phase IN ('third_place', 'final')`,
        [tournamentId]
      );
      for (let i = 0; i < finalsPairs.length; i += 1) {
        const p = finalsPairs[i];
        await pool.query(
          `INSERT INTO matches (tournament_id, phase, match_label, home_team_id, away_team_id, referee_user_id, court, scheduled_at, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'Lapangan 1', $7, 'scheduled')`,
          [
            tournamentId,
            p.phase,
            p.label,
            p.homeTeamId,
            p.awayTeamId,
            refIds.length ? refIds[i % refIds.length] : null,
            new Date(baseTime + (p.phase === "final" ? 4 : 2) * 60 * 60 * 1000).toISOString(),
          ]
        );
      }
      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'generate_knockout', 'Auto-advance Semifinal ke Final & Juara 3')`,
        [session.id]
      );
      await pool.query("COMMIT");
      return NextResponse.json({ ok: true, created: finalsPairs.length });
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
