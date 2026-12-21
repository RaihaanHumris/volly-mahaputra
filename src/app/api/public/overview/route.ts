import { NextResponse } from "next/server";
import { getPublicPortalData } from "@/lib/queries";
import { handleApiError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const tournamentId = url.searchParams.get("tournamentId") || undefined;
    const data = await getPublicPortalData(tournamentId);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
