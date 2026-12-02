import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { GuestShell } from "@/components/layout/GuestShell";
import { BrandBadge, BrandSurface } from "@/components/ui/BrandPrimitives";
import { AURELMONT_CONTACT, formatPKR } from "@/lib/brand";

export const dynamic = "force-dynamic";

function slugifyRoomType(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export default async function RoomDetailPage({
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
    include: {
      rooms: true,
      room_type_amenities: {
        include: { amenities: true },
      },
    },
  });

  if (!roomType) {
    notFound();
  }

  const availableRooms = roomType.rooms.filter((r) => r.status === "available");
  const basePrice = parseFloat(roomType.base_price.toString());
  const slug = slugifyRoomType(roomType.name);
  const amenities = roomType.room_type_amenities.map((rta) => rta.amenities.name);

  return (
    <GuestShell>
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs uppercase tracking-[0.12em] text-[#5C574F] flex items-center gap-2">
          <Link href="/#rooms" className="hover:text-[#1E1D1B] underline underline-offset-4">
            Suites &amp; Rooms
          </Link>
          <span>/</span>
          <span className="text-[#1E1D1B] font-medium">{roomType.name}</span>
        </nav>

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#D6CEC0]">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-3">
              <BrandBadge status={availableRooms.length > 0 ? "available" : "maintenance"}>
                {availableRooms.length > 0
                  ? `${availableRooms.length} of ${roomType.rooms.length} Available`
                  : "Currently Occupied"}
              </BrandBadge>
              {roomType.bed_type && (
                <span className="text-xs uppercase tracking-[0.12em] text-[#9A7B4F]">
                  {roomType.bed_type}
                </span>
              )}
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl text-[#1E1D1B]">
              {roomType.name}
            </h1>
            <p className="text-sm sm:text-base text-[#5C574F] leading-relaxed">
              {roomType.description ||
                "Appointed with classical limestone proportions, natural daylight, and dedicated 24-hour residence concierge."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href={`/rooms/${roomType.room_type_id}/tour`}
              className="px-5 py-3 text-xs uppercase tracking-[0.12em] font-medium border border-[#D6CEC0] bg-[#EFEAE0] text-[#1E1D1B] hover:bg-[#E6DFD1] rounded-[4px] transition-colors"
            >
              Interactive 360° Tour
            </Link>
            <Link
              href={`/book?type=${roomType.room_type_id}`}
              className="px-6 py-3 text-xs uppercase tracking-[0.12em] font-medium bg-[#14213D] text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors"
            >
              Proceed to Booking
            </Link>
          </div>
        </div>

        {/* Architectural Gallery Inventory */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 aspect-[16/10] bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] flex flex-col items-center justify-center p-6 text-center">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F]">
              Primary Residence Gallery
            </p>
            <p className="font-serif text-2xl text-[#1E1D1B] mt-2">
              {roomType.name}
            </p>
            <p className="text-xs text-[#5C574F] mt-1">
              Photography asset slot: <code>/public/media/rooms/{slug}/01.webp</code>
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
            <div className="aspect-[16/10] bg-[#E6DFD1] border border-[#D6CEC0] rounded-[4px] flex flex-col items-center justify-center p-4 text-center">
              <p className="text-xs font-serif text-[#1E1D1B]">Interior Salon</p>
              <p className="text-[11px] text-[#5C574F] mt-1">
                <code>/media/rooms/{slug}/02.webp</code>
              </p>
            </div>
            <div className="aspect-[16/10] bg-[#E6DFD1] border border-[#D6CEC0] rounded-[4px] flex flex-col items-center justify-center p-4 text-center">
              <p className="text-xs font-serif text-[#1E1D1B]">Marble Bath &amp; Dressing</p>
              <p className="text-[11px] text-[#5C574F] mt-1">
                <code>/media/rooms/{slug}/03.webp</code>
              </p>
            </div>
          </div>
        </div>

        {/* Details + Booking Summary Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-8">
            {/* Specifications */}
            <BrandSurface tone="stone" className="p-6 sm:p-8 space-y-5">
              <h2 className="font-serif text-2xl text-[#1E1D1B]">
                Suite Specifications
              </h2>
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs ah-tabular">
                <div>
                  <dt className="uppercase tracking-[0.12em] text-[#5C574F]">
                    Nightly Tariff
                  </dt>
                  <dd className="text-base font-medium text-[#1E1D1B] mt-1">
                    {formatPKR(basePrice)}
                  </dd>
                </div>
                <div>
                  <dt className="uppercase tracking-[0.12em] text-[#5C574F]">
                    Max Occupancy
                  </dt>
                  <dd className="text-base font-medium text-[#1E1D1B] mt-1">
                    {roomType.max_adults} Adults
                    {roomType.max_children > 0
                      ? `, ${roomType.max_children} Children`
                      : ""}
                  </dd>
                </div>
                <div>
                  <dt className="uppercase tracking-[0.12em] text-[#5C574F]">
                    Bed Configuration
                  </dt>
                  <dd className="text-base font-medium text-[#1E1D1B] mt-1">
                    {roomType.bed_type || "Standard"}
                  </dd>
                </div>
                <div>
                  <dt className="uppercase tracking-[0.12em] text-[#5C574F]">
                    Inventory
                  </dt>
                  <dd className="text-base font-medium text-[#1E1D1B] mt-1">
                    {roomType.rooms.length} Chambers
                  </dd>
                </div>
              </dl>
            </BrandSurface>

            {/* Amenities */}
            <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-4">
              <h2 className="font-serif text-2xl text-[#1E1D1B]">
                Included Amenities
              </h2>
              {amenities.length === 0 ? (
                <p className="text-xs text-[#5C574F]">
                  Standard AURELMONT HOUSE residence amenities apply.
                </p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#1E1D1B]">
                  {amenities.map((name) => (
                    <li
                      key={name}
                      className="px-3.5 py-2.5 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
                    >
                      {name}
                    </li>
                  ))}
                </ul>
              )}
            </BrandSurface>

            {/* Arrival & Terms */}
            <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-3">
              <h2 className="font-serif text-2xl text-[#1E1D1B]">
                Arrival &amp; Reservation Terms
              </h2>
              <ul className="space-y-2 text-xs text-[#5C574F] leading-relaxed">
                <li>
                  • Check-in from {AURELMONT_CONTACT.checkInTime}; departure by{" "}
                  {AURELMONT_CONTACT.checkOutTime} ({AURELMONT_CONTACT.timezone}).
                </li>
                <li>
                  • Online booking requests are held provisionally for 24 hours
                  awaiting front-desk approval.
                </li>
                <li>
                  • Valid government-issued ID (CNIC or Passport) is required at
                  arrival.
                </li>
              </ul>
            </BrandSurface>
          </div>

          {/* Sticky Booking Card */}
          <aside className="lg:col-span-4 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] p-6 sm:p-8 space-y-5 lg:sticky lg:top-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9A7B4F]">
                Published Rate
              </p>
              <p className="font-serif text-3xl text-[#1E1D1B] mt-1 ah-tabular">
                {formatPKR(basePrice)}{" "}
                <span className="text-xs font-sans text-[#5C574F]">/ night</span>
              </p>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#D6CEC0] text-xs text-[#5C574F]">
              <p>Live availability checked at booking step.</p>
              <p>Settlement available on arrival or via online card demo.</p>
            </div>

            <div className="space-y-3 pt-2">
              <Link
                href={`/book?type=${roomType.room_type_id}`}
                className="block w-full text-center py-3 text-xs uppercase tracking-[0.12em] font-medium bg-[#14213D] text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors"
              >
                Check Dates &amp; Reserve
              </Link>
              <Link
                href={`/rooms/${roomType.room_type_id}/tour`}
                className="block w-full text-center py-2.5 text-xs uppercase tracking-[0.12em] font-medium border border-[#D6CEC0] bg-[#F7F4EE] text-[#1E1D1B] hover:bg-[#E6DFD1] rounded-[4px] transition-colors"
              >
                Launch 360° Room Tour
              </Link>
              <Link
                href="/#rooms"
                className="block w-full text-center py-2 text-xs text-[#5C574F] hover:text-[#1E1D1B]"
              >
                ← Back to All Suites
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </GuestShell>
  );
}
