import { NextResponse } from "next/server";
import { getPublicPortalData } from "@/lib/queries";
import { handleApiError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getPublicPortalData();
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
