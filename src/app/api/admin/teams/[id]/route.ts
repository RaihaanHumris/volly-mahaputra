import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const schema = z.object({
  status: z.enum(["pending", "verified", "rejected"]).optional(),
  poolId: z.string().uuid().nullable().optional(),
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
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Data tidak valid.", 400);

    const pool = createPool();
    try {
      const updates: string[] = [];
      const values: unknown[] = [];
      if (body.data.status !== undefined) {
        values.push(body.data.status);
        updates.push(`status = $${values.length}`);
      }
      if (body.data.poolId !== undefined) {
        values.push(body.data.poolId);
        updates.push(`pool_id = $${values.length}`);
      }
      if (body.data.rosterLocked !== undefined) {
        values.push(body.data.rosterLocked);
        updates.push(`roster_locked = $${values.length}`);
      }
      if (updates.length === 0) return jsonError("Tidak ada perubahan.", 400);
      values.push(id);
      await pool.query(`UPDATE teams SET ${updates.join(", ")} WHERE id = $${values.length}`, values);
      return NextResponse.json({ ok: true });
    } finally {
      await pool.end();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
