import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { GuestShell } from "@/components/layout/GuestShell";
import {
  RoomDiscoveryClient,
  type DiscoveryRoomType,
} from "@/components/guest/RoomDiscoveryClient";
import { AURELMONT_BRAND } from "@/lib/brand";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Suites & Rooms | AURELMONT HOUSE",
  description:
    "Explore suites and residences at AURELMONT HOUSE with live availability, PKR tariffs, architectural photography, and 360° room tours.",
};

export default async function RoomsPage() {
  const roomTypes = await prisma.room_types.findMany({
    include: {
      rooms: true,
      room_type_amenities: {
        include: {
          amenities: true,
        },
      },
    },
    orderBy: {
      base_price: "asc",
    },
  });

  const discoveryRooms: DiscoveryRoomType[] = roomTypes.map((rt) => ({
    room_type_id: rt.room_type_id,
    name: rt.name,
    description: rt.description,
    base_price: parseFloat(rt.base_price.toString()),
    max_adults: rt.max_adults,
    max_children: rt.max_children,
    bed_type: rt.bed_type,
    availableCount: rt.rooms.filter((r) => r.status === "available").length,
    totalCount: rt.rooms.length,
    amenities: rt.room_type_amenities.map((rta) => rta.amenities.name),
  }));

  return (
    <GuestShell>
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#D6CEC0] pb-8">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#745A36] font-medium">
              {AURELMONT_BRAND.estate} · Accommodations
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl text-[#1E1D1B]">
              Suites &amp; Residences
            </h1>
            <p className="text-sm sm:text-base text-[#5C574F] leading-relaxed">
              Select any residence below to view full architectural details,
              nightly PKR tariffs, and an interactive 360° room tour.
            </p>
          </div>

          <Link
            href="/book"
            className="px-6 py-3 text-xs uppercase tracking-[0.12em] font-medium bg-[#14213D] text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors shrink-0 self-start md:self-auto"
          >
            Book Now
          </Link>
        </div>

        <RoomDiscoveryClient roomTypes={discoveryRooms} />
      </section>
    </GuestShell>
  );
}
