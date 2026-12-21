import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { id } = await context.params;

    const pool = createPool();
    try {
      const pRes = await pool.query(
        `SELECT pl.id, tm.manager_user_id, tm.roster_locked, tr.roster_locked AS tournament_locked
         FROM players pl
         JOIN teams tm ON tm.id = pl.team_id
         JOIN tournaments tr ON tr.id = tm.tournament_id
         WHERE pl.id = $1`,
        [id]
      );
      const row = pRes.rows[0];
      if (!row) return jsonError("Pemain tidak ditemukan.", 404);
      if (row.manager_user_id !== session.id && session.role !== "admin") {
        return jsonError("Tidak memiliki akses.", 403);
      }
      if ((row.roster_locked || row.tournament_locked) && session.role !== "admin") {
        return jsonError("Roster sudah terkunci.", 403);
      }

      await pool.query(`DELETE FROM players WHERE id = $1`, [id]);
      return NextResponse.json({ ok: true });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
