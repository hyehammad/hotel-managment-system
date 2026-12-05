"use client";

import { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import { lookupGuestBooking } from "@/app/actions/booking";
import { formatPKR, AURELMONT_CONTACT } from "@/lib/brand";
import {
  BrandAlert,
  BrandBadge,
  BrandButton,
  BrandInput,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";

export default function LookupClient({
  initialRef,
  initialContact,
}: {
  initialRef?: string;
  initialContact?: string;
}) {
  const [refInput, setRefInput] = useState(initialRef || "");
  const [contactInput, setContactInput] = useState(initialContact || "");
  const [isPending, startTransition] = useTransition();
  const [bookingData, setBookingData] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const performLookup = (ref: string, contact: string) => {
    if (!ref.trim() || !contact.trim()) return;
    setErrorMessage(null);
    startTransition(async () => {
      const res = await lookupGuestBooking(ref, contact);
      if (res.success && res.booking) {
        setBookingData(res.booking);
      } else {
        setBookingData(null);
        setErrorMessage(res.message || "No matching reservation found.");
      }
    });
  };

  useEffect(() => {
    if (initialRef && initialContact) {
      performLookup(initialRef, initialContact);
    }
  }, [initialRef, initialContact]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(refInput, contactInput);
  };

  const statusBadge = (status: string) => {
    if (status === "confirmed" || status === "checked_in") {
      return (
        <BrandBadge status="available">
          {status === "checked_in" ? "Currently Checked In" : "Confirmed"}
        </BrandBadge>
      );
    }
    if (status === "pending") {
      return <BrandBadge status="cleaning">Pending Staff Approval</BrandBadge>;
    }
    if (status === "cancelled" || status === "expired") {
      return (
        <BrandBadge status="maintenance">
          {status === "expired" ? "Hold Expired" : "Cancelled"}
        </BrandBadge>
      );
    }
    return <BrandBadge status="neutral">{status.replace("_", " ")}</BrandBadge>;
  };

  return (
    <div className="max-w-3xl mx-auto py-12 px-5 sm:px-8 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#745A36] font-medium">
          Guest Self-Service
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B]">
          Find Your Reservation
        </h1>
        <p className="text-sm text-[#5C574F] max-w-lg mx-auto">
          Enter your booking reference and the phone number or email address
          recorded on your reservation.
        </p>
      </div>

      <BrandSurface tone="stone" className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BrandInput
              id="booking-ref"
              label="Booking Reference *"
              placeholder="e.g. RES-0001 or 1"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              required
            />
            <BrandInput
              id="contact-input"
              label="Contact Email or Phone *"
              placeholder="e.g. +92300... or email"
              value={contactInput}
              onChange={(e) => setContactInput(e.target.value)}
              required
            />
          </div>

          <BrandButton
            type="submit"
            variant="primary"
            size="lg"
            loading={isPending}
            className="w-full"
          >
            Search Reservation
          </BrandButton>
        </form>
      </BrandSurface>

      {errorMessage && (
        <BrandAlert tone="error" title="Record Not Found">
          {errorMessage}
        </BrandAlert>
      )}

      {bookingData && (
        <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D6CEC0] pb-5">
            <div>
              <span className="text-[10px] uppercase tracking-[0.14em] text-[#5C574F] block">
                Reference Code
              </span>
              <h2 className="font-serif text-2xl text-[#14213D] ah-tabular">
                {bookingData.referenceCode}
              </h2>
              <p className="text-xs text-[#5C574F] mt-1">
                Guest: <strong className="text-[#1E1D1B]">{bookingData.guest.name}</strong>
              </p>
            </div>
            <div>{statusBadge(bookingData.status)}</div>
          </div>

          {bookingData.status === "pending" && (
            <BrandAlert
              tone="warning"
              title="Awaiting Staff Confirmation (24-Hour Approval Window)"
            >
              Your room is temporarily held. Front-desk staff will review and
              confirm your reservation within 24 hours of submission.
            </BrandAlert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] space-y-1.5 ah-tabular">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#745A36] font-medium">
                Stay Schedule
              </p>
              <p className="text-[#1E1D1B]">
                Check-in: <strong>{bookingData.checkInDate}</strong> (
                {AURELMONT_CONTACT.checkInTime})
              </p>
              <p className="text-[#1E1D1B]">
                Check-out: <strong>{bookingData.checkOutDate}</strong> (
                {AURELMONT_CONTACT.checkOutTime})
              </p>
              <p className="text-[#5C574F]">
                Duration: {bookingData.room.totalNights} Night
                {bookingData.room.totalNights > 1 ? "s" : ""}
              </p>
            </div>

            <div className="p-4 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] space-y-1.5 ah-tabular">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#745A36] font-medium">
                Suite Assignment
              </p>
              <p className="text-[#1E1D1B]">
                Category: <strong>{bookingData.room.typeName}</strong>
              </p>
              <p className="text-[#1E1D1B]">
                Room Number: <strong>{bookingData.room.roomNumber}</strong>
              </p>
              <p className="text-[#5C574F]">
                Guests: {bookingData.adults} Adult
                {bookingData.adults > 1 ? "s" : ""}
                {bookingData.children > 0
                  ? `, ${bookingData.children} Child`
                  : ""}
              </p>
            </div>
          </div>

          <div className="p-4 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] flex items-center justify-between ah-tabular">
            <div>
              <span className="text-[11px] uppercase tracking-[0.12em] text-[#5C574F] block">
                Rate Per Night Snapshot
              </span>
              <span className="text-sm font-medium text-[#1E1D1B]">
                {formatPKR(bookingData.room.ratePerNight)} / night
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] uppercase tracking-[0.12em] text-[#5C574F] block">
                Total Estimated Amount
              </span>
              <span className="font-serif text-xl text-[#745A36]">
                {formatPKR(bookingData.room.totalEstimated)}
              </span>
            </div>
          </div>

          {bookingData.payments && bookingData.payments.length > 0 && (
            <div className="border-t border-[#D6CEC0] pt-5 space-y-2.5">
              <h3 className="text-[11px] uppercase tracking-[0.14em] text-[#5C574F] font-medium">
                Recorded Payment Records (Academic Demo)
              </h3>
              {bookingData.payments.map((p: any) => {
                const isOnlineDemo =
                  p.method === "online" ||
                  (p.transactionRef &&
                    (p.transactionRef.startsWith("SIM-") ||
                      p.transactionRef.startsWith("ONL-")));
                return (
                  <div
                    key={p.paymentId}
                    className="p-3 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] flex items-center justify-between text-xs ah-tabular"
                  >
                    <div>
                      <span className="font-medium text-[#1E1D1B]">
                        {isOnlineDemo
                          ? "Simulated Online Payment (Demo)"
                          : `${p.method.replace("_", " ")} Payment`}
                      </span>
                      <span className="text-[11px] text-[#5C574F] block">
                        {new Date(p.paidAt).toLocaleDateString()}
                        {p.transactionRef && ` · Ref: ${p.transactionRef}`}
                        {isOnlineDemo && " (Academic Demo — No Real Card Charged)"}
                      </span>
                    </div>
                    <span className="font-medium text-[#3F5E4D]">
                      {formatPKR(p.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {bookingData.specialRequests && (
            <div className="p-3 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] text-xs text-[#5C574F]">
              <strong className="text-[#1E1D1B] block mb-1">
                Special Requests:
              </strong>
              {bookingData.specialRequests}
            </div>
          )}

          <div className="border-t border-[#D6CEC0] pt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <Link
              href="/book"
              className="text-[#14213D] font-medium underline underline-offset-4 hover:text-[#9A7B4F]"
            >
              Book Another Stay →
            </Link>
            <span className="text-[#5C574F]">
              Need changes? Contact {AURELMONT_CONTACT.email}.
            </span>
          </div>
        </BrandSurface>
      )}
    </div>
  );
}
