import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession, hashPassword } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(["admin", "referee"]),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);

    const pool = createPool();
    try {
      const res = await pool.query(
        `SELECT id, name, email, role, is_active, created_at
         FROM users
         WHERE role IN ('admin', 'referee')
         ORDER BY role ASC, name ASC`
      );
      return NextResponse.json({
        users: res.rows.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          isActive: Boolean(u.is_active),
          createdAt: new Date(u.created_at).toISOString(),
        })),
      });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const body = createSchema.safeParse(await req.json());
    if (!body.success) return jsonError("Nama, email valid, peran, dan password min. 6 karakter wajib diisi.", 400);

    const pool = createPool();
    try {
      const ins = await pool.query(
        `INSERT INTO users (name, email, password_hash, role, is_active)
         VALUES ($1, LOWER($2), $3, $4, TRUE)
         RETURNING id, name, email, role, is_active, created_at`,
        [body.data.name.trim(), body.data.email.trim(), hashPassword(body.data.password), body.data.role]
      );
      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'create_user', $2)`,
        [session.id, `Admin menambah akun ${body.data.role}: ${body.data.email}`]
      );
      const u = ins.rows[0];
      return NextResponse.json(
        {
          user: {
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            isActive: Boolean(u.is_active),
            createdAt: new Date(u.created_at).toISOString(),
          },
        },
        { status: 201 }
      );
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
