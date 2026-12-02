import React from "react";

interface SkeletonBlockProps {
  className?: string;
}

/**
 * Base warm-stone / champagne skeleton block.
 * Marked aria-hidden so screen readers only announce the parent loading region.
 */
export function SkeletonBlock({ className = "" }: SkeletonBlockProps) {
  return <div aria-hidden="true" className={`ah-skeleton ${className}`} />;
}

export function RoomCardSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading accommodation details"
      className="bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] overflow-hidden"
    >
      <SkeletonBlock className="w-full aspect-[16/10] rounded-none" />
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <SkeletonBlock className="h-3 w-28" />
          <SkeletonBlock className="h-3 w-20" />
        </div>
        <SkeletonBlock className="h-7 w-2/3" />
        <SkeletonBlock className="h-4 w-full" />
        <SkeletonBlock className="h-4 w-4/5" />
        <div className="pt-4 border-t border-[#D6CEC0] flex items-center justify-between">
          <SkeletonBlock className="h-5 w-32" />
          <SkeletonBlock className="h-9 w-32" />
        </div>
      </div>
    </div>
  );
}

export function RoomDetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading suite details"
      className="space-y-8"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SkeletonBlock className="lg:col-span-2 aspect-[16/9] w-full" />
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
          <SkeletonBlock className="aspect-[16/10] w-full" />
          <SkeletonBlock className="aspect-[16/10] w-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          <SkeletonBlock className="h-9 w-1/2" />
          <SkeletonBlock className="h-4 w-full" />
          <SkeletonBlock className="h-4 w-5/6" />
          <SkeletonBlock className="h-4 w-3/4" />
        </div>
        <div className="lg:col-span-4 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4">
          <SkeletonBlock className="h-6 w-1/2" />
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-11 w-full" />
        </div>
      </div>
    </div>
  );
}

export function DashboardKpiSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading operational metrics"
      className="grid grid-cols-2 lg:grid-cols-4 border border-[#D6CEC0] rounded-[4px] bg-[#F7F4EE] divide-y lg:divide-y-0 lg:divide-x divide-[#D6CEC0]"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-5 space-y-3">
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="h-8 w-20" />
          <SkeletonBlock className="h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading table records"
      className="border border-[#D6CEC0] rounded-[4px] bg-[#F7F4EE] overflow-hidden"
    >
      <div className="bg-[#EFEAE0] border-b border-[#D6CEC0] px-4 py-3 grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, c) => (
          <SkeletonBlock key={c} className="h-3 w-20" />
        ))}
      </div>
      <div className="divide-y divide-[#D6CEC0]">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="px-4 py-4 grid gap-4 items-center"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((_, c) => (
              <SkeletonBlock key={c} className="h-4 w-full max-w-[140px]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function GallerySkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading architectural gallery"
      className="grid grid-cols-1 md:grid-cols-3 gap-4"
    >
      <SkeletonBlock className="md:col-span-2 aspect-[16/10] w-full" />
      <div className="grid grid-cols-2 md:grid-cols-1 gap-4">
        <SkeletonBlock className="aspect-[16/10] w-full" />
        <SkeletonBlock className="aspect-[16/10] w-full" />
      </div>
    </div>
  );
}
