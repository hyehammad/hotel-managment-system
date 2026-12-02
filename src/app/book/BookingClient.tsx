"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  submitGuestBooking,
  checkRoomTypeAvailability,
  type BookingResult,
} from "@/app/actions/booking";
import {
  validatePersonName,
  validatePhoneNumber,
  validateEmail,
  sanitizePhoneInput,
} from "@/lib/validation";
import { formatPKR, AURELMONT_CONTACT } from "@/lib/brand";
import {
  BrandAlert,
  BrandBadge,
  BrandButton,
  BrandInput,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";

interface RoomTypeData {
  room_type_id: number;
  name: string;
  description: string | null;
  base_price: number;
  max_adults: number;
  max_children: number;
  bed_type: string | null;
}

export default function BookingClient({
  roomTypes,
  initialRoomTypeId,
}: {
  roomTypes: RoomTypeData[];
  initialRoomTypeId?: number;
}) {
  const [selectedTypeId, setSelectedTypeId] = useState<number>(
    initialRoomTypeId &&
      roomTypes.some((r) => r.room_type_id === initialRoomTypeId)
      ? initialRoomTypeId
      : roomTypes[0]?.room_type_id || 1
  );

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dayAfter = new Date(tomorrow);
  dayAfter.setDate(dayAfter.getDate() + 2);

  const formatDate = (d: Date) => d.toISOString().split("T")[0];

  const [checkInDate, setCheckInDate] = useState<string>(formatDate(tomorrow));
  const [checkOutDate, setCheckOutDate] = useState<string>(formatDate(dayAfter));
  const [adults, setAdults] = useState<number>(1);
  const [children, setChildren] = useState<number>(0);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"M" | "F" | "Other">("M");
  const [nationality, setNationality] = useState("Pakistani");
  const [specialRequests, setSpecialRequests] = useState("");

  const [paymentOption, setPaymentOption] = useState<
    "pay_on_arrival" | "online_card"
  >("pay_on_arrival");
  const [cardholderName, setCardholderName] = useState("");

  const [isPending, startTransition] = useTransition();
  const [availabilityMessage, setAvailabilityMessage] = useState<string | null>(
    null
  );
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedRoomType = roomTypes.find(
    (r) => r.room_type_id === selectedTypeId
  );
  const pricePerNight = selectedRoomType ? selectedRoomType.base_price : 0;

  const d1 = new Date(checkInDate);
  const d2 = new Date(checkOutDate);
  const diffTime = d2.getTime() - d1.getTime();
  const totalNights =
    diffTime > 0 ? Math.ceil(diffTime / (1000 * 60 * 60 * 24)) : 0;
  const estimatedTotal = totalNights * pricePerNight;

  const handleCheckAvailability = () => {
    setErrorMessage(null);
    startTransition(async () => {
      const res = await checkRoomTypeAvailability(
        selectedTypeId,
        checkInDate,
        checkOutDate
      );
      if (res.available) {
        setIsAvailable(true);
        setAvailabilityMessage(
          `Available — ${res.availableCount} residence(s) open for these dates.`
        );
      } else {
        setIsAvailable(false);
        setAvailabilityMessage(
          res.message || "No rooms of this type available for these dates."
        );
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (totalNights <= 0) {
      setErrorMessage("Check-out date must be after check-in date.");
      return;
    }

    const fnVal = validatePersonName(firstName, "First Name", 50);
    if (!fnVal.isValid) {
      setErrorMessage(
        fnVal.error || "Please enter a valid first name without numbers or symbols."
      );
      return;
    }

    const lnVal = validatePersonName(lastName, "Last Name", 50);
    if (!lnVal.isValid) {
      setErrorMessage(
        lnVal.error || "Please enter a valid last name without numbers or symbols."
      );
      return;
    }

    const phoneVal = validatePhoneNumber(phone, "Phone Number", true);
    if (!phoneVal.isValid) {
      setErrorMessage(phoneVal.error || "Phone number must contain digits only.");
      return;
    }

    if (email && email.trim().length > 0) {
      const emVal = validateEmail(email, "Email Address", false);
      if (!emVal.isValid) {
        setErrorMessage(emVal.error || "Please enter a valid email address.");
        return;
      }
    }

    if (paymentOption === "online_card" && cardholderName.trim().length > 0) {
      const chVal = validatePersonName(
        cardholderName,
        "Demo Cardholder Name",
        100
      );
      if (!chVal.isValid) {
        setErrorMessage(
          chVal.error || "Cardholder name must not contain numbers."
        );
        return;
      }
    }

    startTransition(async () => {
      const result = await submitGuestBooking({
        roomTypeId: selectedTypeId,
        checkInDate,
        checkOutDate,
        adults,
        children,
        firstName,
        lastName,
        email,
        phone,
        gender,
        nationality,
        specialRequests,
        paymentOption,
        cardDetails:
          paymentOption === "online_card"
            ? {
                cardholderName: cardholderName.trim() || "DEMO GUEST",
                cardNumberLast4: "4242",
              }
            : undefined,
      });

      if (result.success) {
        setBookingResult(result);
      } else {
        setErrorMessage(result.message || "Failed to submit booking.");
      }
    });
  };

  if (bookingResult && bookingResult.success) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-5 sm:px-8">
        <BrandSurface tone="stone" className="p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2 border-b border-[#D6CEC0] pb-6">
            <BrandBadge status="available">Reservation Submitted</BrandBadge>
            <h1 className="font-serif text-3xl text-[#1E1D1B] mt-2">
              Thank You, {firstName}
            </h1>
            <p className="text-sm text-[#5C574F] max-w-md mx-auto">
              Your reservation request has been recorded provisionally and is
              held for 24 hours pending front-desk confirmation.
            </p>
          </div>

          <div className="bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D6CEC0] pb-3">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#5C574F]">
                Booking Reference
              </span>
              <span className="text-xl font-serif text-[#14213D] ah-tabular">
                {bookingResult.referenceCode}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-xs ah-tabular">
              <div>
                <dt className="text-[#5C574F]">Suite Category</dt>
                <dd className="text-sm font-medium text-[#1E1D1B] mt-0.5">
                  {bookingResult.roomTypeName}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C574F]">Assigned Room</dt>
                <dd className="text-sm font-medium text-[#1E1D1B] mt-0.5">
                  Room {bookingResult.roomNumber}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C574F]">Check-In ({AURELMONT_CONTACT.checkInTime})</dt>
                <dd className="text-sm font-medium text-[#1E1D1B] mt-0.5">
                  {checkInDate}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C574F]">Check-Out ({AURELMONT_CONTACT.checkOutTime})</dt>
                <dd className="text-sm font-medium text-[#1E1D1B] mt-0.5">
                  {checkOutDate}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C574F]">Duration</dt>
                <dd className="text-sm font-medium text-[#1E1D1B] mt-0.5">
                  {bookingResult.totalNights} Night
                  {bookingResult.totalNights && bookingResult.totalNights > 1
                    ? "s"
                    : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C574F]">Estimated Total</dt>
                <dd className="text-sm font-medium text-[#9A7B4F] mt-0.5">
                  {formatPKR(bookingResult.estimatedTotal || 0)}
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-[#D6CEC0] flex items-center justify-between text-xs">
              <span className="text-[#5C574F]">Payment Status</span>
              <BrandBadge status={bookingResult.isPaid ? "available" : "cleaning"}>
                {bookingResult.isPaid
                  ? "Demo Card Recorded (No Real Charge)"
                  : "Pay on Arrival"}
              </BrandBadge>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href={`/lookup?ref=${encodeURIComponent(
                bookingResult.referenceCode || ""
              )}&contact=${encodeURIComponent(phone || email)}`}
              className="px-5 py-2.5 text-xs uppercase tracking-[0.1em] font-medium bg-[#14213D] text-[#F7F4EE] rounded-[4px]"
            >
              View Reservation Status
            </Link>
            <button
              type="button"
              onClick={() => setBookingResult(null)}
              className="px-4 py-2.5 text-xs uppercase tracking-[0.1em] border border-[#D6CEC0] bg-[#F7F4EE] text-[#1E1D1B] rounded-[4px] cursor-pointer"
            >
              New Reservation
            </button>
          </div>
        </BrandSurface>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8">
      <div className="border-b border-[#D6CEC0] pb-6 space-y-2">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F] font-medium">
          Direct Residence Booking
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#1E1D1B]">
          Reserve Your Stay
        </h1>
        <p className="text-sm text-[#5C574F] max-w-2xl">
          Select your suite category, verify live availability, and submit your
          reservation request. All bookings are held provisionally for 24 hours
          awaiting front-desk confirmation.
        </p>
      </div>

      {errorMessage && (
        <BrandAlert tone="error" title="Reservation Notice">
          {errorMessage}
        </BrandAlert>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Suite & Dates */}
          <BrandSurface tone="stone" className="p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              1. Suite Selection &amp; Residency Dates
            </h2>

            <div className="space-y-2">
              <label
                htmlFor="room-type"
                className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C574F] block"
              >
                Suite Category
              </label>
              <select
                id="room-type"
                value={selectedTypeId}
                onChange={(e) => {
                  setSelectedTypeId(Number(e.target.value));
                  setIsAvailable(null);
                  setAvailabilityMessage(null);
                }}
                className="w-full px-3 py-2.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
              >
                {roomTypes.map((rt) => (
                  <option key={rt.room_type_id} value={rt.room_type_id}>
                    {rt.name} — {formatPKR(rt.base_price)} / night (Max{" "}
                    {rt.max_adults} Adults)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <BrandInput
                id="check-in"
                type="date"
                label="Check-In Date"
                value={checkInDate}
                min={formatDate(today)}
                onChange={(e) => {
                  setCheckInDate(e.target.value);
                  setIsAvailable(null);
                  setAvailabilityMessage(null);
                }}
                required
              />
              <BrandInput
                id="check-out"
                type="date"
                label="Check-Out Date"
                value={checkOutDate}
                min={checkInDate}
                onChange={(e) => {
                  setCheckOutDate(e.target.value);
                  setIsAvailable(null);
                  setAvailabilityMessage(null);
                }}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="adults"
                  className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C574F]"
                >
                  Adults
                </label>
                <input
                  id="adults"
                  type="number"
                  min={1}
                  max={selectedRoomType?.max_adults || 4}
                  value={adults}
                  onChange={(e) => setAdults(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-sm text-[#1E1D1B] ah-tabular"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="children"
                  className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C574F]"
                >
                  Children
                </label>
                <input
                  id="children"
                  type="number"
                  min={0}
                  max={selectedRoomType?.max_children ?? 3}
                  value={children}
                  onChange={(e) => setChildren(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-sm text-[#1E1D1B] ah-tabular"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <BrandButton
                type="button"
                variant="secondary"
                onClick={handleCheckAvailability}
                loading={isPending}
              >
                Verify Live Availability
              </BrandButton>

              {availabilityMessage && (
                <span
                  className={`text-xs font-medium ${
                    isAvailable ? "text-[#3F5E4D]" : "text-[#8C3B2B]"
                  }`}
                >
                  {availabilityMessage}
                </span>
              )}
            </div>
          </BrandSurface>

          {/* 2. Guest Information */}
          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              2. Guest Registration Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <BrandInput
                id="first-name"
                label="First Name *"
                placeholder="e.g. Tariq"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
              <BrandInput
                id="last-name"
                label="Last Name *"
                placeholder="e.g. Mahmood"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <BrandInput
                id="phone"
                type="tel"
                label="Phone Number *"
                placeholder="e.g. +923001234567"
                value={phone}
                onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                required
              />
              <BrandInput
                id="email"
                type="email"
                label="Email Address"
                placeholder="guest@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="gender"
                  className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C574F]"
                >
                  Gender
                </label>
                <select
                  id="gender"
                  value={gender}
                  onChange={(e) =>
                    setGender(e.target.value as "M" | "F" | "Other")
                  }
                  className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-sm text-[#1E1D1B]"
                >
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <BrandInput
                id="nationality"
                label="Nationality"
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="special-requests"
                className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C574F]"
              >
                Special Requests (Optional)
              </label>
              <textarea
                id="special-requests"
                rows={3}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Dietary preferences, late arrival, quiet wing request..."
                className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-sm text-[#1E1D1B] placeholder:text-[#5C574F]/60 focus:outline-none focus:border-[#14213D]"
              />
            </div>
          </BrandSurface>

          {/* 3. Settlement Preference */}
          <BrandSurface tone="ivory" className="p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1E1D1B]">
              3. Payment &amp; Settlement Preference
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setPaymentOption("pay_on_arrival")}
                className={`p-4 text-left border rounded-[4px] transition-colors cursor-pointer ${
                  paymentOption === "pay_on_arrival"
                    ? "bg-[#EFEAE0] border-[#14213D]"
                    : "bg-[#F7F4EE] border-[#D6CEC0]"
                }`}
              >
                <p className="text-xs font-medium uppercase tracking-[0.1em] text-[#1E1D1B]">
                  Pay on Arrival
                </p>
                <p className="text-xs text-[#5C574F] mt-1">
                  Settle at reception upon check-in (cash or card).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentOption("online_card")}
                className={`p-4 text-left border rounded-[4px] transition-colors cursor-pointer ${
                  paymentOption === "online_card"
                    ? "bg-[#EFEAE0] border-[#14213D]"
                    : "bg-[#F7F4EE] border-[#D6CEC0]"
                }`}
              >
                <p className="text-xs font-medium uppercase tracking-[0.1em] text-[#1E1D1B]">
                  Online Card (Demo Mode)
                </p>
                <p className="text-xs text-[#5C574F] mt-1">
                  Simulated pre-settlement record — no real card is charged.
                </p>
              </button>
            </div>

            {paymentOption === "online_card" && (
              <div className="p-4 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] space-y-3">
                <p className="text-xs text-[#9A6B2F]">
                  Academic Demo Mode: Simulated card ending in 4242. No real
                  financial transaction is processed.
                </p>
                <BrandInput
                  id="cardholder-name"
                  label="Cardholder Name (Demo)"
                  placeholder="Name on card"
                  value={cardholderName}
                  onChange={(e) => setCardholderName(e.target.value)}
                />
              </div>
            )}
          </BrandSurface>
        </div>

        {/* Summary Sidebar */}
        <aside className="lg:col-span-4 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] p-6 sm:p-8 space-y-5 lg:sticky lg:top-8">
          <h2 className="font-serif text-2xl text-[#1E1D1B] border-b border-[#D6CEC0] pb-3">
            Reservation Summary
          </h2>

          <dl className="space-y-3 text-xs ah-tabular">
            <div className="flex justify-between">
              <dt className="text-[#5C574F]">Suite Category</dt>
              <dd className="font-medium text-[#1E1D1B]">
                {selectedRoomType?.name || "—"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5C574F]">Nightly Tariff</dt>
              <dd className="font-medium text-[#1E1D1B]">
                {formatPKR(pricePerNight)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5C574F]">Duration</dt>
              <dd className="font-medium text-[#1E1D1B]">
                {totalNights} Night{totalNights === 1 ? "" : "s"}
              </dd>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#D6CEC0] text-sm">
              <dt className="font-medium text-[#1E1D1B]">Estimated Total</dt>
              <dd className="font-serif text-xl text-[#9A7B4F]">
                {formatPKR(estimatedTotal)}
              </dd>
            </div>
          </dl>

          <BrandButton
            type="submit"
            variant="primary"
            size="lg"
            loading={isPending}
            className="w-full"
          >
            Submit Reservation Request
          </BrandButton>

          <p className="text-[11px] text-[#5C574F] leading-relaxed">
            By submitting, you agree to our{" "}
            <Link href="/terms" className="underline text-[#14213D]">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline text-[#14213D]">
              Privacy Policy
            </Link>
            .
          </p>
        </aside>
      </form>
    </div>
  );
}
