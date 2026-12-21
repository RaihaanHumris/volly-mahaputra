import { notFound } from "next/navigation";
import { ScoresheetClient } from "@/components/ScoresheetClient";
import { getMatchDetail } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function MatchScoresheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getMatchDetail(id);
  if (!detail) notFound();
  return <ScoresheetClient data={detail} />;
}
