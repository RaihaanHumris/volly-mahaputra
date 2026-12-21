import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError, urlOrUploadPathSchema } from "@/lib/http";

const patchSchema = z.object({
  name: z.string().min(3).max(120).optional(),
  season: z.string().min(2).max(20).optional(),
  status: z.enum(["draft", "registration", "active", "finished"]).optional(),
  thbPdfUrl: urlOrUploadPathSchema.optional(),
  rosterLocked: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const { id } = await context.params;
    const body = patchSchema.safeParse(await req.json());
    if (!body.success) return jsonError("Data turnamen tidak valid.", 400);

    const pool = createPool();
    try {
      const updates: string[] = [];
      const values: unknown[] = [];
      if (body.data.name !== undefined) {
        values.push(body.data.name.trim());
        updates.push(`name = $${values.length}`);
      }
      if (body.data.season !== undefined) {
        values.push(body.data.season.trim());
        updates.push(`season = $${values.length}`);
      }
      if (body.data.status !== undefined) {
        values.push(body.data.status);
        updates.push(`status = $${values.length}`);
      }
      if (body.data.thbPdfUrl !== undefined) {
        values.push(body.data.thbPdfUrl === "" ? null : body.data.thbPdfUrl);
        updates.push(`thb_pdf_url = $${values.length}`);
      }
      if (body.data.rosterLocked !== undefined) {
        values.push(body.data.rosterLocked);
        updates.push(`roster_locked = $${values.length}`);
      }
      if (updates.length === 0) return jsonError("Tidak ada perubahan.", 400);
      values.push(id);
      const res = await pool.query(
        `UPDATE tournaments SET ${updates.join(", ")} WHERE id = $${values.length} RETURNING id`,
        values
      );
      if (!res.rowCount) return jsonError("Turnamen tidak ditemukan.", 404);
      return NextResponse.json({ ok: true });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const { id } = await context.params;

    const pool = createPool();
    try {
      const cnt = await pool.query(`SELECT COUNT(*)::int AS c FROM tournaments`);
      if (cnt.rows[0].c <= 1) {
        return jsonError("Minimal harus ada 1 turnamen tersisa di sistem.", 400);
      }
      const del = await pool.query(`DELETE FROM tournaments WHERE id = $1 RETURNING name`, [id]);
      if (!del.rowCount) return jsonError("Turnamen tidak ditemukan.", 404);
      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'delete_tournament', $2)`,
        [session.id, `Turnamen dihapus: ${del.rows[0].name}`]
      );
      return NextResponse.json({ ok: true });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
