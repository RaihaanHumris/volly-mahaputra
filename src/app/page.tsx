import { Navbar } from "@/components/Navbar";
import { PublicPortal } from "@/components/PublicPortal";
import { getSession } from "@/lib/auth";
import { getPublicPortalData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const { t } = await searchParams;
  const [user, data] = await Promise.all([getSession(), getPublicPortalData(t)]);
  return (
    <>
      <Navbar user={user} />
      <PublicPortal initialData={data} />
    </>
  );
}
