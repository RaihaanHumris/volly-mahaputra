import { notFound } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { MatchDetailClient } from "@/components/MatchDetailClient";
import { getSession } from "@/lib/auth";
import { getMatchDetail } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [user, detail] = await Promise.all([getSession(), getMatchDetail(id)]);
  if (!detail) notFound();
  return (
    <>
      <Navbar user={user} />
      <MatchDetailClient initial={detail} />
    </>
  );
}
