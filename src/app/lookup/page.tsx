import { GuestShell } from "@/components/layout/GuestShell";
import LookupClient from "./LookupClient";

export const dynamic = "force-dynamic";

export default async function LookupPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; contact?: string }>;
}) {
  const params = await searchParams;

  return (
    <GuestShell>
      <LookupClient
        initialRef={params?.ref}
        initialContact={params?.contact}
      />
    </GuestShell>
  );
}
