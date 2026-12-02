import Link from "next/link";
import { GuestShell } from "@/components/layout/GuestShell";
import { HeroLobbyMedia } from "@/components/guest/HeroLobbyMedia";
import { HeroBookingBar } from "@/components/guest/HeroBookingBar";
import {
  AURELMONT_BRAND,
  AURELMONT_CHRONOLOGY,
  AURELMONT_CONTACT,
} from "@/lib/brand";

export default function HomePage() {
  return (
    <GuestShell transparentHeader>
      {/* 1. Cinematic Architectural Hero */}
      <section className="relative">
        <HeroLobbyMedia />

        <div className="absolute inset-0 flex flex-col justify-between pt-24 pb-8 sm:pb-12">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 w-full my-auto">
            <div className="max-w-2xl space-y-5 text-[#F7F4EE]">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#E6DFD1]">
                {AURELMONT_BRAND.estate} · Est. {AURELMONT_BRAND.foundedYear} ·{" "}
                {AURELMONT_BRAND.motto}
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal leading-[1.08] tracking-[-0.01em]">
                A Legacy Beyond Time.
              </h1>
              <p className="text-base sm:text-lg text-[#EFEAE0] leading-relaxed max-w-xl">
                Discover the world of Aurelmont House.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <Link
                  href="/rooms"
                  className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#7D623D] text-[#F7F4EE] border border-[#7D623D] hover:bg-[#695132] rounded-[4px] transition-colors"
                >
                  Explore Rooms
                </Link>
                <Link
                  href="/book"
                  className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#14213D]/90 text-[#F7F4EE] border border-[#D6CEC0]/60 hover:bg-[#14213D] rounded-[4px] transition-colors"
                >
                  Book Now
                </Link>
                <Link
                  href="/lookup"
                  className="px-3 py-3 text-xs uppercase tracking-[0.14em] font-medium text-[#EFEAE0] hover:text-[#F7F4EE] underline underline-offset-4"
                >
                  Reservation Lookup
                </Link>
              </div>
            </div>
          </div>

          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 w-full hidden md:block">
            <HeroBookingBar />
          </div>
        </div>
      </section>

      {/* Mobile Hero Booking Bar */}
      <section className="md:hidden bg-[#EFEAE0] border-b border-[#D6CEC0] px-5 py-5">
        <HeroBookingBar />
      </section>

      {/* 2. The House of Aurelmont — Identity & Introduction */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7B4F] font-medium">
              The House of Aurelmont
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B] leading-tight">
              Quiet Architectural Hospitality
            </h2>
            <p className="text-sm sm:text-base text-[#5C574F] leading-relaxed">
              {AURELMONT_BRAND.positioning} Behind its neoclassical limestone
              colonnade, {AURELMONT_BRAND.name} offers private residences shaped
              by natural daylight, walnut millwork, and unhurried personal
              service.
            </p>
            <div className="pt-2 grid grid-cols-2 gap-6 border-t border-[#D6CEC0] text-xs">
              <div>
                <p className="uppercase tracking-[0.12em] text-[#9A7B4F] mb-1">
                  Check-In &amp; Departure
                </p>
                <p className="text-[#1E1D1B]">
                  Arrival {AURELMONT_CONTACT.checkInTime} · Departure{" "}
                  {AURELMONT_CONTACT.checkOutTime}
                </p>
              </div>
              <div>
                <p className="uppercase tracking-[0.12em] text-[#9A7B4F] mb-1">
                  Resident Concierge
                </p>
                <p className="text-[#1E1D1B]">{AURELMONT_CONTACT.email}</p>
              </div>
            </div>
            <div className="pt-2">
              <Link
                href="/rooms"
                className="inline-block px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#14213D] text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors"
              >
                Explore Suites &amp; Rooms
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] overflow-hidden">
              <img
                src="/media/heritage/facade.webp"
                alt="Neoclassical limestone facade of Aurelmont House at dusk"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Our Heritage — Historical Story & Timeline */}
      <section className="bg-[#EFEAE0] border-y border-[#D6CEC0]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="aspect-[4/3] bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] overflow-hidden">
                <img
                  src="/media/heritage/library.webp"
                  alt="Walnut-panelled heritage library at Aurelmont House"
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7B4F] font-medium">
                Our Heritage · Est. {AURELMONT_BRAND.foundedYear}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B] leading-tight">
                Chronology of {AURELMONT_BRAND.estate}
              </h2>
              <p className="text-sm sm:text-base text-[#5C574F] leading-relaxed">
                From its founding as a private limestone residence in{" "}
                {AURELMONT_BRAND.foundedYear} to its thoughtful transition into
                an intimate luxury sanctuary, every salon and library preserves
                the motto <em>{AURELMONT_BRAND.motto}</em>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {AURELMONT_CHRONOLOGY.map((entry) => (
              <div
                key={entry.year}
                className="bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-5 space-y-2"
              >
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F] font-medium">
                  {entry.year}
                </p>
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

      {/* 4. The Aurelmont Experience — Hospitality, Dining & Architecture */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7B4F] font-medium">
              The Aurelmont Experience
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B] leading-tight">
              Dining, Courtyards &amp; Private Sanctuaries
            </h2>
            <p className="text-sm sm:text-base text-[#5C574F] leading-relaxed">
              Mornings unfold in the sunlit limestone courtyard with artisan
              breakfast service, followed by tranquil afternoons in the heritage
              library and seasonal evening dining curated by our culinary team.
            </p>
            <ul className="space-y-2 text-sm text-[#5C574F]">
              <li>· All-Day Salon Dining &amp; In-Residence Room Service</li>
              <li>· Private Courtyard Tea &amp; Heritage Library Access</li>
              <li>· Interactive 360° Spatial Tours Across Every Suite Tier</li>
            </ul>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/rooms"
                className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#14213D] text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors"
              >
                Explore Rooms
              </Link>
              <Link
                href="/book"
                className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#EFEAE0] text-[#1E1D1B] border border-[#D6CEC0] hover:bg-[#E6DFD1] rounded-[4px] transition-colors"
              >
                Reserve
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] overflow-hidden">
              <img
                src="/media/heritage/courtyard.webp"
                alt="Sunlit limestone arcaded courtyard at Aurelmont House"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Closing Reservation Invitation */}
      <section className="bg-[#14213D] text-[#F7F4EE]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-14 sm:py-18 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#E6DFD1]">
              Begin Your Sojourn
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl">
              Reserve Your Residence at {AURELMONT_BRAND.name}
            </h2>
            <p className="text-sm text-[#E6DFD1] leading-relaxed">
              Explore live suite availability, transparent PKR tariffs, and
              360° architectural tours before confirming your arrival.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/rooms"
              className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium border border-[#D6CEC0]/60 text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors"
            >
              Explore Rooms
            </Link>
            <Link
              href="/book"
              className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#7D623D] text-[#F7F4EE] hover:bg-[#695132] rounded-[4px] transition-colors"
            >
              Book Now
            </Link>
          </div>
        </div>
      </section>
    </GuestShell>
  );
}
