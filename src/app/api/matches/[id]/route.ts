import { NextResponse } from "next/server";
import { getMatchDetail } from "@/lib/queries";
import { handleApiError, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const data = await getMatchDetail(id);
    if (!data) return jsonError("Pertandingan tidak ditemukan.", 404);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
