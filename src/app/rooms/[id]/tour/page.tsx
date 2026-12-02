import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { GuestShell } from "@/components/layout/GuestShell";
import {
  PanoramaViewer360,
  type PanoramaViewpoint,
} from "@/components/guest/PanoramaViewer360";

export const dynamic = "force-dynamic";

function slugifyRoomType(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("presidential")) return "presidential";
  if (lower.includes("executive")) return "executive";
  if (lower.includes("deluxe")) return "deluxe";
  if (lower.includes("standard")) return "standard";
  return lower.replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export default async function RoomTourPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const roomTypeId = Number(id);
  if (!Number.isInteger(roomTypeId) || roomTypeId <= 0) {
    notFound();
  }

  const roomType = await prisma.room_types.findUnique({
    where: { room_type_id: roomTypeId },
  });

  if (!roomType) {
    notFound();
  }

  const slug = slugifyRoomType(roomType.name);
  const viewpoints: PanoramaViewpoint[] = [
    {
      id: "panorama",
      label: "360° Suite Panorama",
      src: `/media/tours/${slug}/panorama.webp`,
      description: `Full 360° equirectangular interior view of the ${roomType.name}.`,
    },
  ];

  return (
    <GuestShell>
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-6">
        <div className="flex items-center justify-between text-xs uppercase tracking-[0.12em] text-[#5C574F]">
          <Link
            href={`/rooms/${roomType.room_type_id}`}
            className="hover:text-[#1E1D1B] underline underline-offset-4"
          >
            ← Return to {roomType.name}
          </Link>
          <span>Equirectangular 360° Spatial Engine</span>
        </div>

        <PanoramaViewer360
          roomTypeId={roomType.room_type_id}
          roomName={roomType.name}
          basePrice={parseFloat(roomType.base_price.toString())}
          viewpoints={viewpoints}
        />
      </div>
    </GuestShell>
  );
}
