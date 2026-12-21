import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const schema = z.object({
  tournamentId: z.string().uuid().optional(),
  name: z.string().min(2).max(80),
  shortName: z.string().min(2).max(6).optional(),
  logoUrl: z.string().url().optional().or(z.literal("")),
  contactPhone: z.string().min(6).max(30),
  paymentProofUrl: z.string().url().optional().or(z.literal("")),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Silakan login terlebih dahulu.", 401);
    if (session.role !== "team_manager" && session.role !== "admin") {
      return jsonError("Akses khusus Manajer Tim.", 403);
    }

    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Data pendaftaran tim tidak lengkap.", 400);

    const pool = createPool();
    try {
      let tRes = body.data.tournamentId
        ? await pool.query(`SELECT id FROM tournaments WHERE id = $1`, [body.data.tournamentId])
        : await pool.query(`SELECT id FROM tournaments ORDER BY created_at DESC LIMIT 1`);
      if (!tRes.rows[0]) {
        tRes = await pool.query(
          `INSERT INTO tournaments (name, season, status) VALUES ('Mahaputra Ende Cup Voli Indoor', '2026', 'registration') RETURNING id`
        );
      }
      const tournamentId = tRes.rows[0].id as string;

      const existing = await pool.query(
        `SELECT id FROM teams WHERE manager_user_id = $1 AND tournament_id = $2 LIMIT 1`,
        [session.id, tournamentId]
      );
      if (existing.rows[0]) {
        return jsonError("Akun Anda sudah mendaftarkan satu tim di turnamen ini.", 409);
      }

      const derivedShort =
        body.data.shortName?.trim().toUpperCase() ||
        body.data.name
          .trim()
          .replace(/[^a-zA-Z0-9]/g, "")
          .slice(0, 3)
          .toUpperCase() ||
        "TIM";

      const ins = await pool.query(
        `INSERT INTO teams (tournament_id, manager_user_id, name, short_name, logo_url, contact_phone, payment_proof_url, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
         RETURNING id, name, short_name, status`,
        [
          tournamentId,
          session.id,
          body.data.name.trim(),
          derivedShort,
          body.data.logoUrl || null,
          body.data.contactPhone.trim(),
          body.data.paymentProofUrl || null,
        ]
      );
      return NextResponse.json({ team: ins.rows[0] }, { status: 201 });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
