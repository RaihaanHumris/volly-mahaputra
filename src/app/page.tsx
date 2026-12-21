import { Navbar } from "@/components/Navbar";
import { PublicPortal } from "@/components/PublicPortal";
import { getSession } from "@/lib/auth";
import { getPublicPortalData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, data] = await Promise.all([getSession(), getPublicPortalData()]);
  return (
    <>
      <Navbar user={user} />
      <PublicPortal initialData={data} />
    </>
  );
}
