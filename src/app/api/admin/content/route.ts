import { NextResponse } from "next/server";
import { z } from "zod";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError, urlOrUploadPathSchema } from "@/lib/http";

const schema = z.object({
  tournamentId: z.string().uuid().optional(),
  tournamentName: z.string().min(2).max(120).optional(),
  season: z.string().min(2).max(20).optional(),
  status: z.enum(["draft", "registration", "active", "finished"]).optional(),
  thbPdfUrl: urlOrUploadPathSchema.optional(),
  rosterLocked: z.boolean().optional(),
  heroTitle: z.string().min(2).max(140),
  heroSubtitle: z.string().min(2).max(320),
  aboutTitle: z.string().min(2).max(120),
  aboutBody: z.string().min(2).max(1500),
  gorName: z.string().min(2).max(120),
  gorAddress: z.string().min(2).max(240),
  mapsEmbedUrl: z.string().url().optional().or(z.literal("")),
  contactName: z.string().min(2).max(100),
  contactPhone: z.string().min(4).max(40),
  contactEmail: z.string().email(),
  announcement: z.string().max(260).optional().or(z.literal("")),
  sponsors: z.array(z.object({ name: z.string().min(1), tier: z.string().optional(), logoUrl: z.string().optional() })).optional(),
  gallery: z.array(z.object({ title: z.string().min(1), caption: z.string().optional(), imageUrl: z.string().optional() })).optional(),
});

export async function PUT(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") return jsonError("Forbidden", 403);
    const body = schema.safeParse(await req.json());
    if (!body.success) return jsonError("Konten CMS tidak valid.", 400);

    const pool = createPool();
    try {
      await pool.query("BEGIN");
      await pool.query(
        `INSERT INTO site_content (id, hero_title, hero_subtitle, about_title, about_body, gor_name, gor_address, maps_embed_url, contact_name, contact_phone, contact_email, announcement, sponsors, gallery, updated_at)
         VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET
           hero_title = EXCLUDED.hero_title,
           hero_subtitle = EXCLUDED.hero_subtitle,
           about_title = EXCLUDED.about_title,
           about_body = EXCLUDED.about_body,
           gor_name = EXCLUDED.gor_name,
           gor_address = EXCLUDED.gor_address,
           maps_embed_url = EXCLUDED.maps_embed_url,
           contact_name = EXCLUDED.contact_name,
           contact_phone = EXCLUDED.contact_phone,
           contact_email = EXCLUDED.contact_email,
           announcement = EXCLUDED.announcement,
           sponsors = EXCLUDED.sponsors,
           gallery = EXCLUDED.gallery,
           updated_at = NOW()`,
        [
          body.data.heroTitle,
          body.data.heroSubtitle,
          body.data.aboutTitle,
          body.data.aboutBody,
          body.data.gorName,
          body.data.gorAddress,
          body.data.mapsEmbedUrl || null,
          body.data.contactName,
          body.data.contactPhone,
          body.data.contactEmail,
          body.data.announcement || null,
          JSON.stringify(body.data.sponsors ?? []),
          JSON.stringify(body.data.gallery ?? []),
        ]
      );

      if (body.data.tournamentName || body.data.status || body.data.rosterLocked !== undefined || body.data.thbPdfUrl !== undefined) {
        const tRes = body.data.tournamentId
          ? await pool.query(`SELECT id FROM tournaments WHERE id = $1`, [body.data.tournamentId])
          : await pool.query(`SELECT id FROM tournaments ORDER BY created_at DESC LIMIT 1`);
        if (tRes.rows[0]) {
          await pool.query(
            `UPDATE tournaments
             SET name = COALESCE($1, name),
                 season = COALESCE($2, season),
                 status = COALESCE($3, status),
                 thb_pdf_url = COALESCE($4, thb_pdf_url),
                 roster_locked = COALESCE($5, roster_locked)
             WHERE id = $6`,
            [
              body.data.tournamentName ?? null,
              body.data.season ?? null,
              body.data.status ?? null,
              body.data.thbPdfUrl === "" ? null : body.data.thbPdfUrl ?? null,
              body.data.rosterLocked ?? null,
              tRes.rows[0].id,
            ]
          );
        }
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
