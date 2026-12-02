"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export function HeroBookingBar() {
  const router = useRouter();
  const today = new Date().toISOString().split("T")[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];

  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(tomorrow);
  const [guests, setGuests] = useState("2");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      guests,
    });
    router.push(`/book?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Check suite availability"
      className="w-full max-w-4xl bg-[#F7F4EE]/95 backdrop-blur-sm border border-[#D6CEC0] rounded-[4px] p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end shadow-sm"
    >
      <div className="flex flex-col gap-1">
        <label
          htmlFor="hero-checkin"
          className="text-[10px] uppercase tracking-[0.14em] text-[#5C574F] font-medium"
        >
          Arrival
        </label>
        <input
          id="hero-checkin"
          type="date"
          value={checkIn}
          min={today}
          onChange={(e) => setCheckIn(e.target.value)}
          className="px-2.5 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor="hero-checkout"
          className="text-[10px] uppercase tracking-[0.14em] text-[#5C574F] font-medium"
        >
          Departure
        </label>
        <input
          id="hero-checkout"
          type="date"
          value={checkOut}
          min={checkIn}
          onChange={(e) => setCheckOut(e.target.value)}
          className="px-2.5 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor="hero-guests"
          className="text-[10px] uppercase tracking-[0.14em] text-[#5C574F] font-medium"
        >
          Guests
        </label>
        <select
          id="hero-guests"
          value={guests}
          onChange={(e) => setGuests(e.target.value)}
          className="px-2.5 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
        >
          <option value="1">1 Guest</option>
          <option value="2">2 Guests</option>
          <option value="3">3 Guests</option>
          <option value="4">4 Guests</option>
        </select>
      </div>

      <button
        type="submit"
        className="w-full px-4 py-2.5 text-xs uppercase tracking-[0.12em] font-medium bg-[#14213D] text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors cursor-pointer"
      >
        Check Availability
      </button>
    </form>
  );
}
