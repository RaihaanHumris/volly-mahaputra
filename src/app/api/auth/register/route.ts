import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const schema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

export async function POST(req: Request) {
  try {
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Nama, email valid, dan password minimal 6 karakter wajib diisi.", 400);

    const pool = createPool();
    try {
      const res = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, LOWER($2), $3, 'team_manager')
         RETURNING id, name, email, role`,
        [body.data.name.trim(), body.data.email.trim(), hashPassword(body.data.password)]
      );
      const user = res.rows[0];
      const sessionUser = {
        id: user.id as string,
        name: user.name as string,
        email: user.email as string,
        role: "team_manager" as const,
      };
      await setSessionCookie(sessionUser);
      return NextResponse.json({ user: sessionUser }, { status: 201 });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
