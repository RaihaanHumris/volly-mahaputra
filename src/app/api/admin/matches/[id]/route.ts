import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const schema = z.object({
  refereeUserId: z.string().uuid().nullable().optional(),
  court: z.string().min(1).max(40).optional(),
  scheduledAt: z.string().optional(),
  override: z
    .object({
      homeSets: z.number().int().min(0).max(3),
      awaySets: z.number().int().min(0).max(3),
      status: z.enum(["scheduled", "live", "finished"]),
      reason: z.string().min(5).max(300),
    })
    .optional(),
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
    if (!body.success) return jsonError("Data pembaruan tidak valid.", 400);

    const pool = createPool();
    try {
      await pool.query("BEGIN");
      const updates: string[] = [];
      const values: unknown[] = [];

      if (body.data.refereeUserId !== undefined) {
        values.push(body.data.refereeUserId);
        updates.push(`referee_user_id = $${values.length}`);
      }
      if (body.data.court !== undefined) {
        values.push(body.data.court);
        updates.push(`court = $${values.length}`);
      }
      if (body.data.scheduledAt !== undefined) {
        values.push(new Date(body.data.scheduledAt).toISOString());
        updates.push(`scheduled_at = $${values.length}`);
      }
      if (body.data.override) {
        values.push(body.data.override.homeSets);
        updates.push(`home_sets = $${values.length}`);
        values.push(body.data.override.awaySets);
        updates.push(`away_sets = $${values.length}`);
        values.push(body.data.override.status);
        updates.push(`status = $${values.length}`);
        await pool.query(
          `INSERT INTO audit_logs (match_id, actor_user_id, action, reason, payload)
           VALUES ($1, $2, 'admin_override', $3, $4::jsonb)`,
          [id, session.id, body.data.override.reason, JSON.stringify(body.data.override)]
        );
      }
      if (updates.length > 0) {
        values.push(id);
        await pool.query(`UPDATE matches SET ${updates.join(", ")} WHERE id = $${values.length}`, values);
      }
      await pool.query("COMMIT");
      return NextResponse.json({ ok: true });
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
