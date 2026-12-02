"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AurelmontCompactEmblem } from "@/components/brand/AurelmontCrest";

export interface StaffNavItem {
  href: string;
  label: string;
  active?: boolean;
}

interface StaffShellProps {
  children: React.ReactNode;
  pageTitle: string;
  roleLabel: string;
  staffName: string;
  navItems: StaffNavItem[];
  headerActions?: React.ReactNode;
  onSignOut?: React.ReactNode;
  /** Temporary transition flag for unmigrated dark-slate pages in Phase 20C Step 1 */
  legacyDarkContent?: boolean;
}

/**
 * Shared AURELMONT HOUSE Operational Staff Shell.
 * Features the fixed 240px Deep Navy (#14213D) sidebar on desktop,
 * Warm Ivory (#F7F4EE) workspace, and responsive mobile navigation drawer.
 */
export function StaffShell({
  children,
  pageTitle,
  roleLabel,
  staffName,
  navItems,
  headerActions,
  onSignOut,
  legacyDarkContent = false,
}: StaffShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="aurelmont-theme min-h-screen flex flex-col md:flex-row bg-[#F7F4EE] text-[#1E1D1B]">
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between px-4 h-16 bg-[#14213D] text-[#F7F4EE] border-b border-[#9A7B4F]/30">
        <div className="flex items-center gap-2.5">
          <AurelmontCompactEmblem size={26} />
          <span className="font-serif tracking-[0.14em] text-sm uppercase">
            Aurelmont Operations
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-expanded={sidebarOpen}
          aria-label="Toggle operations navigation"
          className="px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] border border-[#9A7B4F]/50 rounded-[4px] cursor-pointer"
        >
          {sidebarOpen ? "Close" : "Menu"}
        </button>
      </div>

      {/* 240px Deep Navy Operational Sidebar */}
      <aside
        className={`${
          sidebarOpen ? "flex" : "hidden"
        } md:flex w-full md:w-[240px] shrink-0 bg-[#14213D] text-[#F7F4EE] flex-col justify-between border-r border-[#9A7B4F]/25`}
      >
        <div>
          <div className="hidden md:flex items-center gap-3 px-5 py-6 border-b border-[#9A7B4F]/25">
            <AurelmontCompactEmblem size={30} className="shrink-0" />
            <div className="leading-tight">
              <span className="font-serif text-sm tracking-[0.14em] uppercase block">
                Aurelmont House
              </span>
              <span className="text-[10px] tracking-[0.18em] uppercase text-[#D6CEC0]">
                Operations · Est. 1886
              </span>
            </div>
          </div>

          <nav aria-label="Staff Operations Navigation" className="py-4">
            {navItems.map((item) => {
              const isActive =
                item.active !== undefined
                  ? item.active
                  : item.href === "/staff/dashboard"
                  ? pathname === "/staff/dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`block px-5 py-2.5 text-xs uppercase tracking-[0.1em] transition-colors border-l-2 ${
                    isActive
                      ? "border-[#9A7B4F] bg-[#F7F4EE]/10 text-[#F7F4EE] font-medium"
                      : "border-transparent text-[#D6CEC0] hover:text-[#F7F4EE] hover:bg-[#F7F4EE]/5"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-[#9A7B4F]/25 space-y-3">
          <div>
            <p className="text-xs font-medium text-[#F7F4EE]">{staffName}</p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#9A7B4F] mt-0.5">
              {roleLabel}
            </p>
          </div>
          <Link
            href="/"
            className="block w-full text-center py-1.5 px-3 text-[11px] uppercase tracking-[0.1em] text-[#D6CEC0] hover:text-[#F7F4EE] border border-[#9A7B4F]/30 rounded-[4px] transition-colors"
          >
            Guest View
          </Link>
          {onSignOut}
        </div>
      </aside>

      {/* Main Operational Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-5 sm:px-8 border-b border-[#D6CEC0] bg-[#F7F4EE] flex items-center justify-between gap-4">
          <h1 className="font-serif text-xl sm:text-2xl font-normal text-[#1E1D1B] truncate">
            {pageTitle}
          </h1>
          {headerActions && (
            <div className="flex items-center gap-3 shrink-0">{headerActions}</div>
          )}
        </header>

        <main
          className={
            legacyDarkContent
              ? "flex-1 min-w-0 overflow-x-hidden p-5 sm:p-8 bg-slate-950 text-slate-100"
              : "flex-1 min-w-0 overflow-x-hidden p-5 sm:p-8 max-w-[1440px] w-full"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
