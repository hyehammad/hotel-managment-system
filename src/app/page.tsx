import Link from "next/link";
import { GuestShell } from "@/components/layout/GuestShell";
import { HeroShowcaseSlider } from "@/components/guest/HeroShowcaseSlider";
import { EditorialGallery } from "@/components/guest/EditorialGallery";
import { ScrollReveal } from "@/components/guest/ScrollReveal";
import {
  AURELMONT_BRAND,
  AURELMONT_CHRONOLOGY,
  AURELMONT_CONTACT,
} from "@/lib/brand";

export default function HomePage() {
  return (
    <GuestShell transparentHeader>
      {/* 1. Cinematic Alternating Hero Slider (Video + Photographic Banner) */}
      <HeroShowcaseSlider />

      {/* 2. The Experience — Celebrations, Meaningful Moments & Quiet Sanctuary */}
      <section className="ah-stone-texture border-b border-[#C9C5BC] overflow-x-hidden">
        <div className="relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <ScrollReveal direction="left" className="lg:col-span-6 space-y-5">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#383D3A] font-medium">
                01 · The Experience
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#202322] leading-tight">
                Composed for Meaningful Stays &amp; Quiet Celebrations
              </h2>
              <p className="text-sm sm:text-base text-[#383D3A] leading-relaxed">
                Whether marking an intimate anniversary, gathering family across
                generations, or stepping away for restorative solitude,{" "}
                {AURELMONT_BRAND.name} shapes every stay around unhurried time.
                Sunlit mornings, uncrowded terraces, and private salons allow
                personal milestones to unfold naturally.
              </p>
              <div className="pt-3 grid grid-cols-2 gap-6 border-t border-[#C9C5BC] text-xs">
                <div>
                  <p className="uppercase tracking-[0.14em] text-[#383D3A] mb-1">
                    Check-In &amp; Departure
                  </p>
                  <p className="text-[#202322]">
                    Arrival {AURELMONT_CONTACT.checkInTime} · Departure{" "}
                    {AURELMONT_CONTACT.checkOutTime}
                  </p>
                </div>
                <div>
                  <p className="uppercase tracking-[0.14em] text-[#383D3A] mb-1">
                    Resident Concierge
                  </p>
                  <p className="text-[#202322]">{AURELMONT_CONTACT.email}</p>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="right" className="lg:col-span-6">
              <div className="grid grid-cols-12 gap-4 items-end">
                <div className="col-span-7 aspect-[4/5] bg-[#E4E0D7] border border-[#C9C5BC] rounded-[4px] overflow-hidden">
                  <img
                    src="/media/editorial/experience-sanctuary-tub.jpg"
                    alt="Sculptural stone soaking tub overlooking tranquil horizon light"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="col-span-5 aspect-[3/4] bg-[#E4E0D7] border border-[#C9C5BC] rounded-[4px] overflow-hidden">
                  <img
                    src="/media/editorial/hospitality-morning.jpg"
                    alt="Quiet morning coffee in a sunlit Aurelmont House residence"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 3. The Hospitality & The Residence — Dark Residence Contrast Band */}
      <section className="ah-obsidian-texture text-[#EEECE6] border-b border-[#383D3A] overflow-x-hidden">
        <div className="relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-20">
          {/* The Hospitality */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <ScrollReveal direction="left" className="lg:col-span-5 order-2 lg:order-1">
              <div className="aspect-[4/5] bg-[#383D3A] border border-[#777C77]/40 rounded-[4px] overflow-hidden">
                <img
                  src="/media/editorial/hospitality-arrival.jpg"
                  alt="Arrival motorcar at the wrought-iron limestone portico of Aurelmont House"
                  loading="lazy"
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </ScrollReveal>

            <ScrollReveal
              direction="right"
              className="lg:col-span-7 order-1 lg:order-2 space-y-5"
            >
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#C9C5BC] font-medium">
                02 · The Hospitality
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#EEECE6] leading-tight">
                Attentive Service Without Intrusion
              </h2>
              <p className="text-sm sm:text-base text-[#C9C5BC] leading-relaxed">
                True hospitality is felt in the quiet details: seamless arrival
                at the portico, rooms prepared with meticulous care, and a team
                that anticipates preferences before they are voiced. Guided by{" "}
                <em>{AURELMONT_BRAND.motto}</em>, every interaction balances
                warmth with discretion.
              </p>
              <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#383D3A] text-xs">
                <div className="space-y-1">
                  <p className="uppercase tracking-[0.14em] text-[#EEECE6]">
                    Dedicated Reception
                  </p>
                  <p className="text-[#C9C5BC] leading-relaxed">
                    24-hour front-desk stewardship for arrivals, stays, and
                    bespoke arrangements.
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="uppercase tracking-[0.14em] text-[#EEECE6]">
                    Housekeeping Craft
                  </p>
                  <p className="text-[#C9C5BC] leading-relaxed">
                    Turnover inspection and fresh linen preparation before every
                    check-in.
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="uppercase tracking-[0.14em] text-[#EEECE6]">
                    Direct Lookup
                  </p>
                  <p className="text-[#C9C5BC] leading-relaxed">
                    Transparent reservation tracking from provisional hold to
                    check-out.
                  </p>
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* The Residence */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center pt-4 border-t border-[#383D3A]">
            <ScrollReveal direction="left" className="lg:col-span-6 space-y-5">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#C9C5BC] font-medium">
                03 · The Residence
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#EEECE6] leading-tight">
                Stone, Timber &amp; Private Suites
              </h2>
              <p className="text-sm sm:text-base text-[#C9C5BC] leading-relaxed">
                Each residence pairs tactile natural materials—hand-finished
                timber, quiet limestone, and breathable linen—with generous
                proportions and acoustic calm. Inspect every suite category in
                detail through our interactive 360° spatial tours prior to
                reserving.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/rooms"
                  className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#EEECE6] text-[#202322] hover:bg-[#C9C5BC] rounded-[4px] transition-colors"
                >
                  Explore Suites &amp; 360° Tours
                </Link>
                <Link
                  href="/book"
                  className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium border border-[#C9C5BC]/60 text-[#EEECE6] hover:bg-[#383D3A] rounded-[4px] transition-colors"
                >
                  Reserve a Residence
                </Link>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="right" className="lg:col-span-6">
              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 aspect-[16/10] bg-[#383D3A] border border-[#777C77]/40 rounded-[4px] overflow-hidden">
                  <img
                    src="/media/editorial/residence-garden-suite.jpg"
                    alt="Warm timber-paneled residence opening onto a private walled garden"
                    loading="lazy"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="col-span-12 aspect-[16/9] bg-[#383D3A] border border-[#777C77]/40 rounded-[4px] overflow-hidden">
                  <img
                    src="/media/editorial/residence-tailored-king.jpg"
                    alt="Tailored king suite with warm bedside lamps and timber paneling"
                    loading="lazy"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 4. The Table & Our Heritage — Light Estate Atmosphere */}
      <section className="ah-stone-texture border-b border-[#C9C5BC] overflow-x-hidden">
        <div className="relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-20">
          {/* The Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <ScrollReveal direction="left" className="lg:col-span-6 order-2 lg:order-1">
              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-7 aspect-[4/5] bg-[#E4E0D7] border border-[#C9C5BC] rounded-[4px] overflow-hidden">
                  <img
                    src="/media/editorial/evening-chandelier.jpg"
                    alt="Crystal chandelier illumination inside the evening dining hall"
                    loading="lazy"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="col-span-5 aspect-[3/4] bg-[#E4E0D7] border border-[#C9C5BC] rounded-[4px] overflow-hidden">
                  <img
                    src="/media/editorial/courtyard-twilight.jpg"
                    alt="Twilight courtyard dining setting by the reflecting pool"
                    loading="lazy"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal
              direction="right"
              className="lg:col-span-6 order-1 lg:order-2 space-y-5"
            >
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#383D3A] font-medium">
                04 · The Table
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#202322] leading-tight">
                Culinary Craft from Courtyard Morning to Candlelit Evening
              </h2>
              <p className="text-sm sm:text-base text-[#383D3A] leading-relaxed">
                Days begin with unhurried breakfast service overlooking the
                courtyard and continue through all-day salon dining and private
                in-residence service. Every plate is prepared fresh to order by
                our kitchen team, whether enjoyed under open skies or beneath
                the evening chandeliers.
              </p>
              <ul className="space-y-2 text-sm text-[#383D3A] border-t border-[#C9C5BC] pt-4">
                <li>· Courtyard Breakfast &amp; Morning Coffee Rituals</li>
                <li>· All-Day Salon Dining &amp; In-Residence Room Service</li>
                <li>· Private Celebratory Dinners &amp; Seasonal Kitchen Menus</li>
              </ul>
            </ScrollReveal>
          </div>

          {/* Our Heritage */}
          <div className="space-y-10 pt-8 border-t border-[#C9C5BC]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <ScrollReveal direction="left" className="lg:col-span-6 space-y-4">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#383D3A] font-medium">
                  05 · Our Heritage · Est. {AURELMONT_BRAND.foundedYear}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-[#202322] leading-tight">
                  Chronology of {AURELMONT_BRAND.estate}
                </h2>
                <p className="text-sm sm:text-base text-[#383D3A] leading-relaxed">
                  Founded as a private neoclassical residence in{" "}
                  {AURELMONT_BRAND.foundedYear}, {AURELMONT_BRAND.name} has
                  preserved its limestone colonnades, vaulted rotundas, and
                  heritage stairways across more than a century—welcoming
                  discerning guests under the enduring principle{" "}
                  <em>{AURELMONT_BRAND.motto}</em>.
                </p>
              </ScrollReveal>

              <ScrollReveal direction="right" className="lg:col-span-6">
                <div className="aspect-[16/10] bg-[#E4E0D7] border border-[#C9C5BC] rounded-[4px] overflow-hidden">
                  <img
                    src="/media/editorial/hero-grand-staircase.jpg"
                    alt="Marble grand staircase and arched balconies of Aurelmont House"
                    loading="lazy"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </ScrollReveal>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {AURELMONT_CHRONOLOGY.map((entry, idx) => (
                <ScrollReveal
                  key={entry.year}
                  direction={idx % 2 === 0 ? "left" : "right"}
                  delayMs={idx * 60}
                >
                  <div className="h-full bg-[#E4E0D7]/70 border border-[#C9C5BC] rounded-[4px] p-5 space-y-2">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[#383D3A] font-medium ah-tabular">
                      {entry.year}
                    </p>
                    <h3 className="font-serif text-lg text-[#202322]">
                      {entry.title}
                    </h3>
                    <p className="text-xs text-[#383D3A] leading-relaxed">
                      {entry.summary}
                    </p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Asymmetric Editorial Picture Gallery with Lightbox */}
      <section className="bg-[#E4E0D7] border-b border-[#C9C5BC] overflow-x-hidden">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-10">
          <ScrollReveal direction="left" className="max-w-2xl space-y-3">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#383D3A] font-medium">
              Visual Study
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#202322] leading-tight">
              Inside {AURELMONT_BRAND.name}
            </h2>
            <p className="text-sm sm:text-base text-[#383D3A] leading-relaxed">
              Light, proportion, and quiet craft across our galleries, suites,
              and courtyards. Select any frame to inspect in full view.
            </p>
          </ScrollReveal>

          <EditorialGallery />
        </div>
      </section>

      {/* 6. Closing Reservation Invitation */}
      <section className="ah-obsidian-texture text-[#EEECE6]">
        <div className="relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-20 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#C9C5BC]">
              Begin Your Sojourn
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#EEECE6]">
              Reserve Your Residence at {AURELMONT_BRAND.name}
            </h2>
            <p className="text-sm text-[#C9C5BC] leading-relaxed">
              Explore live suite availability, transparent PKR tariffs, and
              interactive 360° architectural tours before confirming your
              arrival.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/rooms"
              className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium border border-[#C9C5BC]/70 text-[#EEECE6] hover:bg-[#383D3A] rounded-[4px] transition-colors"
            >
              Explore Rooms
            </Link>
            <Link
              href="/book"
              className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#EEECE6] text-[#202322] hover:bg-[#C9C5BC] rounded-[4px] transition-colors"
            >
              Book Now
            </Link>
          </div>
        </div>
      </section>
    </GuestShell>
  );
}
