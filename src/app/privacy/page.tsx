import type { Metadata } from "next";
import Link from "next/link";
import { GuestShell } from "@/components/layout/GuestShell";
import { BrandAlert, BrandSurface } from "@/components/ui/BrandPrimitives";
import { AURELMONT_BRAND, AURELMONT_CONTACT } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Privacy Policy | AURELMONT HOUSE",
  description:
    "Demonstration Privacy Policy explaining how AURELMONT HOUSE collects, uses, and safeguards guest reservation data.",
};

export default function PrivacyPage() {
  return (
    <GuestShell>
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
        <div className="border-b border-[#D6CEC0] pb-6 space-y-2">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F] font-medium">
            {AURELMONT_BRAND.name} · Guest Data Stewardship
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B]">
            Privacy Policy
          </h1>
          <p className="text-xs text-[#5C574F]">
            Last Updated: December 2, 2026 · {AURELMONT_BRAND.estate}
          </p>
        </div>

        <div className="space-y-5">
          <BrandSurface tone="stone" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">1. Introduction</h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              At AURELMONT HOUSE, we respect the privacy of our guests and visitors.
              This Privacy Policy explains how personal information is collected,
              used, stored and protected when using our website and hotel services.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              2. Information We Collect
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Depending on the services used, we may collect:
            </p>
            <div className="space-y-3 text-sm text-[#5C574F]">
              <div>
                <h3 className="font-medium text-[#1E1D1B]">Guest Information</h3>
                <ul className="list-disc pl-5 space-y-1 mt-1">
                  <li>Full name</li>
                  <li>Email address</li>
                  <li>Phone number</li>
                  <li>Identification information where required</li>
                </ul>
              </div>
              <div>
                <h3 className="font-medium text-[#1E1D1B]">Reservation Information</h3>
                <ul className="list-disc pl-5 space-y-1 mt-1">
                  <li>Reservation reference</li>
                  <li>Room selection</li>
                  <li>Check-in and check-out dates</li>
                  <li>Number of guests</li>
                  <li>Special requests</li>
                  <li>Reservation status</li>
                </ul>
              </div>
              <div>
                <h3 className="font-medium text-[#1E1D1B]">Payment Information</h3>
                <ul className="list-disc pl-5 space-y-1 mt-1">
                  <li>Payment status</li>
                  <li>Transaction reference</li>
                  <li>Payment method</li>
                  <li>Invoice and refund records</li>
                </ul>
                <p className="mt-1.5 leading-relaxed">
                  Sensitive payment credentials should be handled by authorized
                  payment providers rather than stored directly by the hotel.
                </p>
              </div>
              <div>
                <h3 className="font-medium text-[#1E1D1B]">Technical Information</h3>
                <ul className="list-disc pl-5 space-y-1 mt-1">
                  <li>Browser and device information</li>
                  <li>Website interaction information</li>
                  <li>Basic access logs</li>
                  <li>Security-related activity</li>
                </ul>
              </div>
            </div>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              3. How We Use Information
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Guest information may be used to:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-[#5C574F]">
              <li>Process and manage reservations.</li>
              <li>Confirm bookings and communicate reservation updates.</li>
              <li>Manage check-in and check-out.</li>
              <li>Process payments, invoices and refunds.</li>
              <li>Respond to guest inquiries.</li>
              <li>Coordinate housekeeping and hotel services.</li>
              <li>Maintain website security.</li>
              <li>Improve our services and guest experience.</li>
            </ul>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              4. Email Communications
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              We may use guest-provided email addresses to send:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-[#5C574F]">
              <li>Reservation confirmations.</li>
              <li>Booking status updates.</li>
              <li>Payment notifications.</li>
              <li>Important hotel announcements.</li>
              <li>Responses to customer inquiries.</li>
            </ul>
            <p className="text-sm text-[#5C574F] leading-relaxed pt-1">
              Promotional communications, where offered, should be handled
              separately with appropriate consent and unsubscribe options.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              5. Payment Security
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Online payments may be processed through third-party payment
              providers. AURELMONT HOUSE does not intend to store complete card
              numbers, CVV codes or other sensitive card credentials in its
              hotel-management database. Payment processing is subject to the
              relevant provider&apos;s privacy and security practices.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              6. Information Sharing
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Personal information may be shared with:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-[#5C574F]">
              <li>Authorized hotel employees who require it for their responsibilities.</li>
              <li>Payment processors for transaction handling.</li>
              <li>Email and notification providers.</li>
              <li>Technical service providers supporting hotel operations.</li>
              <li>Relevant authorities where legally required.</li>
            </ul>
            <p className="text-sm text-[#5C574F] leading-relaxed pt-1">
              We do not intend to sell guest personal information to third parties.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              7. Data Retention
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Personal information is retained only for as long as reasonably
              necessary for reservation and hotel operations, accounting and
              financial records, security and fraud prevention, resolving disputes,
              and applicable legal obligations. Retention periods should be
              established according to the hotel&apos;s actual legal and operational
              requirements.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              8. Data Security
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              We implement reasonable technical and organizational safeguards
              intended to protect personal information against unauthorized access,
              disclosure, alteration and loss. Access to guest information should be
              limited according to employee roles and operational responsibilities.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              9. Guest Rights
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Subject to applicable law, guests may request access to their
              personal information, correction of inaccurate information, deletion
              of information where legally permissible, information about how their
              data is used, and withdrawal of consent where processing relies on
              consent. Requests may be submitted through the hotel&apos;s official
              contact channels.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">10. Cookies</h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Our website may use cookies or similar technologies to maintain
              essential website functionality, support authentication and sessions,
              remember relevant preferences, and understand website usage. Where
              required, visitors will be provided with appropriate cookie controls.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              11. Third-Party Services
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Our website may rely on external services for payment processing,
              hosting, analytics and communication. These providers may have
              separate privacy policies and data-handling practices.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              12. Policy Updates
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              This Privacy Policy may be updated periodically. The latest version
              will be available on our website.
            </p>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-2">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">13. Contact</h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              For privacy-related questions or personal information requests,
              contact {AURELMONT_BRAND.name} at{" "}
              <span className="text-[#14213D] font-medium">
                {AURELMONT_CONTACT.email}
              </span>
              .
            </p>
          </BrandSurface>
        </div>

        <BrandAlert tone="warning" title="14. Demo Disclaimer">
          This Privacy Policy is a demonstration document for the AURELMONT HOUSE
          hotel-management-system project. Actual data-processing practices,
          third-party providers, retention periods, contact details and applicable
          legal requirements must be verified before production deployment.
        </BrandAlert>

        <div className="pt-4 border-t border-[#D6CEC0] flex items-center justify-between text-xs">
          <Link href="/terms" className="text-[#14213D] underline underline-offset-4">
            ← Terms &amp; Conditions
          </Link>
          <Link href="/book" className="text-[#9A7B4F] underline underline-offset-4">
            Return to Booking
          </Link>
        </div>
      </div>
    </GuestShell>
  );
}
