import { NextResponse } from "next/server";
import { z } from "zod";
import { DbConfigError } from "@/db";

// Accepts absolute http(s) URLs OR local uploaded file routes (/api/files/<uuid>)
export const urlOrUploadPathSchema = z
  .string()
  .refine(
    (val) => val === "" || /^\/api\/files\/[0-9a-f-]{36}$/i.test(val) || /^https?:\/\/.+/i.test(val),
    "Harus berupa URL http(s) valid atau hasil upload file."
  );

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof DbConfigError) {
    return jsonError(err.message, 503);
  }
  const pgErr = err as { code?: string; message?: string };
  if (pgErr?.code === "23505") {
    return jsonError("Data sudah terdaftar (duplikat).", 409);
  }
  if (pgErr?.code === "22P02") {
    return jsonError("Format ID tidak valid.", 400);
  }
  console.error(err);
  return jsonError("Terjadi kesalahan server.", 500);
}
