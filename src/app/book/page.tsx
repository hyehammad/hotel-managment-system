import { prisma } from "@/lib/prisma";
import { GuestShell } from "@/components/layout/GuestShell";
import BookingClient from "./BookingClient";

export const dynamic = "force-dynamic";

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const params = await searchParams;
  const initialTypeId = params?.type ? parseInt(params.type, 10) : undefined;

  // Load all available room types from Railway MySQL
  const roomTypes = await prisma.room_types.findMany({
    orderBy: { base_price: "asc" },
  });

  const formattedRoomTypes = roomTypes.map((rt) => ({
    room_type_id: rt.room_type_id,
    name: rt.name,
    description: rt.description,
    base_price: parseFloat(rt.base_price.toString()),
    max_adults: rt.max_adults,
    max_children: rt.max_children,
    bed_type: rt.bed_type,
  }));

  return (
    <GuestShell>
      <BookingClient
        roomTypes={formattedRoomTypes}
        initialRoomTypeId={initialTypeId}
      />
    </GuestShell>
  );
}
