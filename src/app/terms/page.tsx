import type { Metadata } from "next";
import Link from "next/link";
import { GuestShell } from "@/components/layout/GuestShell";
import { BrandAlert, BrandSurface } from "@/components/ui/BrandPrimitives";
import { AURELMONT_BRAND, AURELMONT_CONTACT } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Terms & Conditions | AURELMONT HOUSE",
  description:
    "Demonstration Terms & Conditions for AURELMONT HOUSE reservations, check-in/out, payments, and guest responsibilities.",
};

const SECTIONS = [
  {
    title: "1. Introduction",
    paragraphs: [
      "Welcome to AURELMONT HOUSE. By accessing our website, making a reservation, or using our hotel services, you agree to these Terms & Conditions.",
    ],
  },
  {
    title: "2. Reservations",
    bullets: [
      "Reservations are subject to availability and hotel approval.",
      "A reservation remains pending until confirmed by the hotel.",
      "Pending reservations must be reviewed within 24 hours.",
      "Guests will receive a confirmation notification once their booking is approved.",
      "Guests must provide accurate contact and reservation information.",
    ],
  },
  {
    title: "3. Check-in and Check-out",
    bullets: [
      "Guests must provide valid identification at check-in.",
      `Standard check-in (${AURELMONT_CONTACT.checkInTime}) and check-out (${AURELMONT_CONTACT.checkOutTime}, ${AURELMONT_CONTACT.timezone}) times will be communicated during booking.`,
      "Early check-in and late check-out are subject to availability.",
      "The hotel reserves the right to verify reservation details before providing room access.",
    ],
  },
  {
    title: "4. Payments",
    bullets: [
      "Online card payments and payment at the hotel are supported.",
      "Online payments must be successfully processed to qualify as paid.",
      "Guests selecting payment at the hotel must settle outstanding amounts during check-in.",
      "Additional charges may apply for services, dining, damages or other requested facilities.",
      "All applicable charges will be communicated to guests.",
    ],
  },
  {
    title: "5. Cancellations and Refunds",
    bullets: [
      "Cancellation eligibility depends on the cancellation terms associated with the reservation.",
      "Refunds are subject to the applicable booking conditions.",
      "Approved refunds will be processed through the appropriate payment method.",
      "Processing times may vary depending on the payment provider.",
      "Non-refundable reservations, where explicitly identified, are not eligible for standard cancellation refunds.",
    ],
  },
  {
    title: "6. Guest Responsibilities",
    intro: "Guests agree to:",
    bullets: [
      "Respect hotel property, staff and other guests.",
      "Follow hotel rules and safety instructions.",
      "Avoid unauthorized activities within hotel premises.",
      "Be responsible for damage caused by themselves or their visitors.",
      "Provide accurate information when making reservations.",
    ],
  },
  {
    title: "7. Hotel Rights",
    intro: "AURELMONT HOUSE reserves the right to:",
    bullets: [
      "Refuse or cancel reservations in cases of fraud or policy violations.",
      "Restrict access to facilities where necessary for safety.",
      "Modify service availability when operationally necessary.",
      "Recover reasonable costs associated with guest-caused property damage.",
    ],
  },
  {
    title: "8. Privacy",
    paragraphs: [
      "Guest information is handled according to our Privacy Policy. Access to personal information is restricted to authorized purposes associated with hotel operations.",
    ],
  },
  {
    title: "9. Website Information",
    paragraphs: [
      "We make reasonable efforts to ensure that room descriptions, photographs, prices and availability are accurate. Actual room appearance and service availability may vary.",
    ],
  },
  {
    title: "10. Changes to These Terms",
    paragraphs: [
      "These Terms & Conditions may be updated periodically. The latest version will be published on our website.",
    ],
  },
  {
    title: "11. Contact",
    paragraphs: [
      `For reservation questions, cancellations or general assistance, contact ${AURELMONT_BRAND.name} reception at ${AURELMONT_CONTACT.email}.`,
    ],
  },
];

export default function TermsPage() {
  return (
    <GuestShell>
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
        <div className="border-b border-[#D6CEC0] pb-6 space-y-2">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#745A36] font-medium">
            {AURELMONT_BRAND.name} · Legal &amp; Guest Terms
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B]">
            Terms &amp; Conditions
          </h1>
          <p className="text-xs text-[#5C574F]">
            Last Updated: December 2, 2026 · {AURELMONT_BRAND.estate} · All tariffs published in PKR.
          </p>
        </div>

        <div className="space-y-5">
          {SECTIONS.map((sec, idx) => (
            <BrandSurface
              key={sec.title}
              tone={idx === 0 ? "stone" : "ivory"}
              className="p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-serif text-2xl text-[#1E1D1B]">{sec.title}</h2>
              {sec.intro && (
                <p className="text-sm text-[#5C574F] leading-relaxed">{sec.intro}</p>
              )}
              {sec.paragraphs?.map((p) => (
                <p key={p} className="text-sm text-[#5C574F] leading-relaxed">
                  {p}
                </p>
              ))}
              {sec.bullets && (
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#5C574F] leading-relaxed">
                  {sec.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </BrandSurface>
          ))}
        </div>

        <BrandAlert tone="warning" title="12. Demo Disclaimer">
          This document is a demonstration policy for the AURELMONT HOUSE
          hotel-management-system project. Cancellation windows, refund
          eligibility, check-in times, charges and other operational conditions
          must be confirmed by hotel management before production use.
        </BrandAlert>

        <div className="pt-4 border-t border-[#D6CEC0] flex items-center justify-between text-xs">
          <Link href="/privacy" className="text-[#14213D] underline underline-offset-4">
            View Privacy Policy →
          </Link>
          <Link href="/book" className="text-[#745A36] underline underline-offset-4">
            Return to Booking
          </Link>
        </div>
      </div>
    </GuestShell>
  );
}
