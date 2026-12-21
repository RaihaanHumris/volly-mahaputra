import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError, urlOrUploadPathSchema } from "@/lib/http";

const schema = z.object({
  name: z.string().min(3).max(120),
  season: z.string().min(2).max(20),
  status: z.enum(["draft", "registration", "active", "finished"]).default("registration"),
  thbPdfUrl: urlOrUploadPathSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Nama turnamen (min. 3 huruf) dan musim wajib diisi.", 400);

    const pool = createPool();
    try {
      await pool.query("BEGIN");
      const ins = await pool.query(
        `INSERT INTO tournaments (name, season, status, thb_pdf_url, roster_locked)
         VALUES ($1, $2, $3, $4, FALSE)
         RETURNING id, name, season, status, thb_pdf_url, roster_locked`,
        [body.data.name.trim(), body.data.season.trim(), body.data.status, body.data.thbPdfUrl || null]
      );
      const tournamentId = ins.rows[0].id as string;

      // Auto-create 4 default pools (Pool A–D) for every new tournament
      const poolNames = ["Pool A", "Pool B", "Pool C", "Pool D"];
      for (let i = 0; i < poolNames.length; i += 1) {
        await pool.query(
          `INSERT INTO pools (tournament_id, name, sort_order) VALUES ($1, $2, $3)`,
          [tournamentId, poolNames[i], i + 1]
        );
      }

      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'create_tournament', $2)`,
        [session.id, `Turnamen baru dibuat: ${body.data.name.trim()} (${body.data.season.trim()})`]
      );
      await pool.query("COMMIT");

      return NextResponse.json({ tournament: ins.rows[0] }, { status: 201 });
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
