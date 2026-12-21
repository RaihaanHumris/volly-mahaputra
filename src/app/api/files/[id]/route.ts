import { NextResponse } from "next/server";
import { createPool } from "@/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid file id" }, { status: 400 });
  }

  const pool = createPool();
  try {
    const res = await pool.query(
      `SELECT filename, mime_type, data FROM uploaded_files WHERE id = $1 LIMIT 1`,
      [id]
    );
    const file = res.rows[0];
    if (!file) {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
    }
    const bytes = new Uint8Array(file.data as Buffer);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": file.mime_type as string,
        "Content-Disposition": `inline; filename="${file.filename as string}"`,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } finally {
    await pool.end();
  }
}
