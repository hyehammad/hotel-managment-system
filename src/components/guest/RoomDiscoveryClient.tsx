"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { formatPKR } from "@/lib/brand";
import { BrandBadge, BrandEmptyState } from "@/components/ui/BrandPrimitives";

export interface DiscoveryRoomType {
  room_type_id: number;
  name: string;
  description: string | null;
  base_price: number;
  max_adults: number;
  max_children: number;
  bed_type: string | null;
  availableCount: number;
  totalCount: number;
  amenities: string[];
}

type SortOrder = "price_asc" | "price_desc" | "capacity_desc";

export function RoomDiscoveryClient({
  roomTypes,
}: {
  roomTypes: DiscoveryRoomType[];
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [sortOrder, setSortOrder] = useState<SortOrder>("price_asc");

  const categories = useMemo(() => {
    const names = roomTypes.map((r) => r.name);
    return ["All", ...names];
  }, [roomTypes]);

  const filteredRooms = useMemo(() => {
    const list =
      selectedCategory === "All"
        ? [...roomTypes]
        : roomTypes.filter((r) => r.name === selectedCategory);

    list.sort((a, b) => {
      if (sortOrder === "price_asc") return a.base_price - b.base_price;
      if (sortOrder === "price_desc") return b.base_price - a.base_price;
      return (
        b.max_adults + b.max_children - (a.max_adults + a.max_children)
      );
    });
    return list;
  }, [roomTypes, selectedCategory, sortOrder]);

  return (
    <div className="space-y-8">
      {/* Filter & Sort Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#D6CEC0]">
        <div
          role="tablist"
          aria-label="Filter suites by category"
          className="flex flex-wrap items-center gap-2"
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 text-xs uppercase tracking-[0.1em] rounded-[4px] border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                    : "bg-[#EFEAE0] text-[#5C574F] border-[#D6CEC0] hover:text-[#1E1D1B] hover:bg-[#E6DFD1]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor="room-sort"
            className="text-[11px] uppercase tracking-[0.12em] text-[#5C574F]"
          >
            Sort By
          </label>
          <select
            id="room-sort"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as SortOrder)}
            className="px-3 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
          >
            <option value="price_asc">Tariff: Low to High</option>
            <option value="price_desc">Tariff: High to Low</option>
            <option value="capacity_desc">Guest Capacity</option>
          </select>
        </div>
      </div>

      {/* Room Grid */}
      {filteredRooms.length === 0 ? (
        <BrandEmptyState
          title="No Accommodations Match This Filter"
          description="Select another suite category to view available residences at Domaine d'Aurelmont."
          action={
            <button
              type="button"
              onClick={() => setSelectedCategory("All")}
              className="px-4 py-2 text-xs uppercase tracking-[0.1em] bg-[#14213D] text-[#F7F4EE] rounded-[4px] cursor-pointer"
            >
              Show All Suites
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {filteredRooms.map((rt) => (
            <article
              key={rt.room_type_id}
              className="bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] flex flex-col justify-between overflow-hidden"
            >
              {/* Architectural Media Slot (explicitly indicates pending still capture) */}
              <div className="relative aspect-[16/10] bg-[#E6DFD1] border-b border-[#D6CEC0] flex flex-col items-center justify-center px-6 text-center">
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#9A7B4F] font-medium">
                  Aurelmont Residence · {rt.bed_type || "Signature Suite"}
                </span>
                <p className="font-serif text-2xl text-[#1E1D1B] mt-2">
                  {rt.name}
                </p>
                <p className="text-[11px] text-[#5C574F] mt-1">
                  Architectural photography pending upload
                </p>

                <div className="absolute top-4 right-4">
                  <BrandBadge
                    status={rt.availableCount > 0 ? "available" : "maintenance"}
                  >
                    {rt.availableCount > 0
                      ? `${rt.availableCount} Available`
                      : "Waitlist / Full"}
                  </BrandBadge>
                </div>
              </div>

              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-serif text-2xl text-[#1E1D1B]">
                      {rt.name}
                    </h3>
                    <span className="text-sm font-medium text-[#9A7B4F] ah-tabular shrink-0">
                      {formatPKR(rt.base_price)} / night
                    </span>
                  </div>

                  <p className="text-sm text-[#5C574F] leading-relaxed">
                    {rt.description ||
                      "Appointed with limestone architectural proportions, tailored linens, and dedicated 24-hour residence service."}
                  </p>

                  <div className="pt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#5C574F] ah-tabular">
                    <span>
                      Capacity: {rt.max_adults} Adults
                      {rt.max_children > 0
                        ? `, ${rt.max_children} Children`
                        : ""}
                    </span>
                    {rt.bed_type && <span>Bedding: {rt.bed_type}</span>}
                    <span>Total Residences: {rt.totalCount}</span>
                  </div>

                  {rt.amenities.length > 0 && (
                    <div className="pt-2 flex flex-wrap gap-1.5">
                      {rt.amenities.slice(0, 5).map((amenity) => (
                        <span
                          key={amenity}
                          className="px-2 py-0.5 text-[11px] bg-[#F7F4EE] border border-[#D6CEC0] rounded-[2px] text-[#5C574F]"
                        >
                          {amenity}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-5 border-t border-[#D6CEC0] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/rooms/${rt.room_type_id}`}
                      className="px-4 py-2 text-xs uppercase tracking-[0.1em] font-medium bg-[#F7F4EE] text-[#1E1D1B] border border-[#D6CEC0] hover:bg-[#E6DFD1] rounded-[4px] transition-colors"
                    >
                      Suite Details
                    </Link>
                    <Link
                      href={`/rooms/${rt.room_type_id}/tour`}
                      className="px-3.5 py-2 text-xs uppercase tracking-[0.1em] font-medium text-[#9A7B4F] hover:text-[#1E1D1B] border border-transparent hover:border-[#D6CEC0] rounded-[4px] transition-colors"
                    >
                      360° Tour
                    </Link>
                  </div>

                  <Link
                    href={`/book?type=${rt.room_type_id}`}
                    className="px-5 py-2 text-xs uppercase tracking-[0.1em] font-medium bg-[#14213D] text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors"
                  >
                    Reserve Stay
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
