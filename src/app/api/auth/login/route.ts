import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Email dan password wajib diisi.", 400);

    const pool = createPool();
    try {
      const res = await pool.query(
        `SELECT id, name, email, password_hash, role, is_active FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
        [body.data.email]
      );
      const user = res.rows[0];
      if (!user || !verifyPassword(body.data.password, user.password_hash)) {
        return jsonError("Email atau password salah.", 401);
      }
      if (user.is_active === false) {
        return jsonError("Akun Anda sedang dinonaktifkan oleh Admin Panitia.", 403);
      }

      const sessionUser = {
        id: user.id as string,
        name: user.name as string,
        email: user.email as string,
        role: user.role as "admin" | "referee" | "team_manager",
      };
      await setSessionCookie(sessionUser);
      return NextResponse.json({ user: sessionUser });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
