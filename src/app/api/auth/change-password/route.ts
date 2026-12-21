import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession, hashPassword, verifyPassword } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(100),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Password baru minimal 6 karakter.", 400);

    const pool = createPool();
    try {
      const res = await pool.query(`SELECT password_hash FROM users WHERE id = $1`, [session.id]);
      const user = res.rows[0];
      if (!user || !verifyPassword(body.data.currentPassword, user.password_hash)) {
        return jsonError("Password saat ini tidak cocok.", 400);
      }
      await pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [
        hashPassword(body.data.newPassword),
        session.id,
      ]);
      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'change_password', 'Pengguna mengganti password sendiri')`,
        [session.id]
      );
      return NextResponse.json({ ok: true });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
