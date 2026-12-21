import { NextResponse } from "next/server";
import { createPool } from "@/db";
import { getSession } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB (safe under Vercel 4.5 MB body limit)

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Silakan login untuk mengunggah file.", 401);

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError("File tidak ditemukan pada permintaan.", 400);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return jsonError("Format file tidak didukung. Gunakan PNG, JPG, WEBP, atau PDF.", 400);
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return jsonError("Ukuran file maksimal 3 MB.", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^\w.\-]/g, "_").slice(0, 120) || "file";

    // shortcut: stores uploads in PostgreSQL BYTEA so it runs free on Neon without extra keys; move to Cloudflare R2 / Vercel Blob if media approaches 512 MB limit
    const pool = createPool();
    try {
      const ins = await pool.query(
        `INSERT INTO uploaded_files (owner_user_id, filename, mime_type, size_bytes, data)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, filename, mime_type, size_bytes`,
        [session.id, safeName, file.type, file.size, buffer]
      );
      const row = ins.rows[0];
      return NextResponse.json(
        {
          id: row.id,
          url: `/api/files/${row.id}`,
          filename: row.filename,
          mimeType: row.mime_type,
          sizeBytes: row.size_bytes,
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
