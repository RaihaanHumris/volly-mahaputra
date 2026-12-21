import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession, hashPassword } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const patchSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(6).max(100).optional(),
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
    if (!body.success) return jsonError("Data akun tidak valid (password min. 6 karakter).", 400);

    if (id === session.id && body.data.isActive === false) {
      return jsonError("Anda tidak dapat menonaktifkan akun Anda sendiri.", 400);
    }

    const pool = createPool();
    try {
      const updates: string[] = [];
      const values: unknown[] = [];
      if (body.data.name !== undefined) {
        values.push(body.data.name.trim());
        updates.push(`name = $${values.length}`);
      }
      if (body.data.isActive !== undefined) {
        values.push(body.data.isActive);
        updates.push(`is_active = $${values.length}`);
      }
      if (body.data.newPassword !== undefined) {
        values.push(hashPassword(body.data.newPassword));
        updates.push(`password_hash = $${values.length}`);
      }
      if (updates.length === 0) return jsonError("Tidak ada perubahan.", 400);

      values.push(id);
      const res = await pool.query(
        `UPDATE users SET ${updates.join(", ")} WHERE id = $${values.length} AND role IN ('admin', 'referee') RETURNING email`,
        values
      );
      if (!res.rowCount) return jsonError("Akun tidak ditemukan.", 404);

      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'update_user', $2)`,
        [session.id, `Admin memperbarui akun ${res.rows[0].email}`]
      );
      return NextResponse.json({ ok: true });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
