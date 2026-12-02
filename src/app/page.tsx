import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { GuestShell } from "@/components/layout/GuestShell";
import { HeroLobbyMedia } from "@/components/guest/HeroLobbyMedia";
import {
  RoomDiscoveryClient,
  type DiscoveryRoomType,
} from "@/components/guest/RoomDiscoveryClient";
import {
  AURELMONT_BRAND,
  AURELMONT_CHRONOLOGY,
  AURELMONT_CONTACT,
  formatPKR,
} from "@/lib/brand";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [roomTypes, services] = await Promise.all([
    prisma.room_types.findMany({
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
    }),
    prisma.services.findMany({
      where: { is_active: true },
      take: 6,
      orderBy: { price: "desc" },
    }),
  ]);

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
    <GuestShell transparentHeader>
      {/* Cinematic Hero Presentation */}
      <section className="relative">
        <HeroLobbyMedia />

        <div className="absolute inset-0 flex items-center">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 w-full">
            <div className="max-w-2xl space-y-5 text-[#F7F4EE]">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#E6DFD1]">
                {AURELMONT_BRAND.estate} · Est. {AURELMONT_BRAND.foundedYear} ·{" "}
                {AURELMONT_BRAND.motto}
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal leading-[1.08] tracking-[-0.01em]">
                Quiet Architectural Hospitality
              </h1>
              <p className="text-sm sm:text-base text-[#EFEAE0] leading-relaxed max-w-xl">
                {AURELMONT_BRAND.positioning} Reserve your stay with live
                suite availability, transparent PKR tariffs, and dedicated
                24-hour residence concierge.
              </p>

              <div className="pt-3 flex flex-wrap items-center gap-4">
                <Link
                  href="/book"
                  className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#7D623D] text-[#F7F4EE] border border-[#7D623D] hover:bg-[#695132] rounded-[4px] transition-colors"
                >
                  Check Availability &amp; Book
                </Link>
                <a
                  href="#rooms"
                  className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#14213D]/85 text-[#F7F4EE] border border-[#D6CEC0]/60 hover:bg-[#14213D] rounded-[4px] transition-colors"
                >
                  Explore Living Spaces
                </a>
                <Link
                  href="/lookup"
                  className="px-4 py-3 text-xs uppercase tracking-[0.14em] font-medium text-[#EFEAE0] hover:text-[#F7F4EE] underline underline-offset-4"
                >
                  Reservation Lookup
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Standards Bar */}
      <section className="border-b border-[#D6CEC0] bg-[#EFEAE0]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
          <div>
            <p className="uppercase tracking-[0.14em] text-[#9A7B4F] font-medium">
              Check-In &amp; Departure
            </p>
            <p className="text-[#1E1D1B] mt-1 ah-tabular">
              Arrival {AURELMONT_CONTACT.checkInTime} · Departure{" "}
              {AURELMONT_CONTACT.checkOutTime} ({AURELMONT_CONTACT.timezone})
            </p>
          </div>
          <div>
            <p className="uppercase tracking-[0.14em] text-[#9A7B4F] font-medium">
              Reservation Hold
            </p>
            <p className="text-[#1E1D1B] mt-1">
              24-hour provisional hold pending staff approval
            </p>
          </div>
          <div>
            <p className="uppercase tracking-[0.14em] text-[#9A7B4F] font-medium">
              Direct Folio &amp; Dining
            </p>
            <p className="text-[#1E1D1B] mt-1">
              Salon Atelier, Breakfast &amp; In-Residence Dining
            </p>
          </div>
          <div>
            <p className="uppercase tracking-[0.14em] text-[#9A7B4F] font-medium">
              Resident Concierge
            </p>
            <p className="text-[#1E1D1B] mt-1">{AURELMONT_CONTACT.email}</p>
          </div>
        </div>
      </section>

      {/* Room Discovery & Suites */}
      <section id="rooms" className="py-16 sm:py-20 bg-[#F7F4EE]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F] font-medium">
                Accommodations
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B]">
                Suites &amp; Residences
              </h2>
              <p className="text-sm text-[#5C574F] leading-relaxed">
                Live inventory and published nightly tariffs in PKR across our
                classical chambers and suites.
              </p>
            </div>
            <Link
              href="/book"
              className="text-xs uppercase tracking-[0.12em] font-medium text-[#14213D] hover:text-[#9A7B4F] border-b border-[#14213D] pb-1 self-start md:self-auto"
            >
              Proceed to Direct Booking →
            </Link>
          </div>

          <RoomDiscoveryClient roomTypes={discoveryRooms} />
        </div>
      </section>

      {/* Heritage & Chronology */}
      <section className="py-16 sm:py-20 bg-[#EFEAE0] border-y border-[#D6CEC0]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F] font-medium">
              Fictional Estate Lore · Est. {AURELMONT_BRAND.foundedYear}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B]">
              Chronology of {AURELMONT_BRAND.estate}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 border border-[#D6CEC0] rounded-[4px] bg-[#F7F4EE] divide-y md:divide-y-0 md:divide-x divide-[#D6CEC0]">
            {AURELMONT_CHRONOLOGY.map((entry) => (
              <div key={entry.year} className="p-5 space-y-2">
                <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#9A7B4F] ah-tabular block">
                  {entry.year}
                </span>
                <h3 className="font-serif text-lg text-[#1E1D1B]">
                  {entry.title}
                </h3>
                <p className="text-xs text-[#5C574F] leading-relaxed">
                  {entry.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Curated Services & Experiences */}
      {services.length > 0 && (
        <section id="amenities" className="py-16 sm:py-20 bg-[#F7F4EE]">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F] font-medium">
                House Services
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B]">
                Curated Amenities &amp; Dining
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {services.map((s) => (
                <div
                  key={s.service_id}
                  className="p-6 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] flex flex-col justify-between gap-3"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-serif text-xl text-[#1E1D1B]">
                      {s.name}
                    </h3>
                    <span className="text-xs font-medium text-[#9A7B4F] ah-tabular shrink-0">
                      {formatPKR(parseFloat(s.price.toString()))}
                    </span>
                  </div>
                  <p className="text-xs uppercase tracking-[0.1em] text-[#5C574F]">
                    Category: {s.category}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Lookup & Reservation CTA Strip */}
      <section className="py-14 bg-[#14213D] text-[#F7F4EE] border-t border-[#9A7B4F]/30">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F]">
              Guest Self-Service
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl">
              Manage an Existing Reservation
            </h2>
            <p className="text-xs sm:text-sm text-[#D6CEC0]">
              Review approval status, assigned suite, and folio summary using
              your booking reference.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/lookup"
              className="px-5 py-2.5 text-xs uppercase tracking-[0.12em] font-medium border border-[#D6CEC0] text-[#F7F4EE] hover:bg-[#F7F4EE]/10 rounded-[4px] transition-colors"
            >
              Find My Booking
            </Link>
            <Link
              href="/book"
              className="px-5 py-2.5 text-xs uppercase tracking-[0.12em] font-medium bg-[#9A7B4F] text-[#F7F4EE] hover:bg-[#866A42] rounded-[4px] transition-colors"
            >
              Reserve New Stay
            </Link>
          </div>
        </div>
      </section>
    </GuestShell>
  );
}
