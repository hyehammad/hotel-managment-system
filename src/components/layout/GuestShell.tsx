"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AurelmontHorizontalLogo,
  AurelmontCrestMark,
} from "@/components/brand/AurelmontCrest";
import { AURELMONT_BRAND, AURELMONT_CONTACT } from "@/lib/brand";

interface GuestShellProps {
  children: React.ReactNode;
  transparentHeader?: boolean;
  /** Temporary transition flag for unmigrated dark-slate pages in Phase 20C Step 1 */
  legacyDarkContent?: boolean;
}

const GUEST_NAV_LINKS = [
  { href: "/rooms", label: "Suites & Rooms" },
  { href: "/lookup", label: "Reservations" },
  { href: "/staff/login", label: "Staff Portal" },
];

export function GuestShell({
  children,
  transparentHeader = false,
  legacyDarkContent = false,
}: GuestShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="aurelmont-theme min-h-screen flex flex-col bg-[#EEECE6] text-[#202322]">
      <header
        className={
          transparentHeader
            ? "w-full z-30 border-b border-[#C9C5BC]/30 bg-[#202322]/90 text-[#EEECE6]"
            : "w-full z-30 border-b border-[#C9C5BC] bg-[#EEECE6] text-[#202322]"
        }
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="focus-visible:outline-2 focus-visible:outline-[#C9C5BC]">
            <AurelmontHorizontalLogo
              tone={transparentHeader ? "light" : "dark"}
              showSubtitle
            />
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary Guest Navigation"
            className="hidden md:flex items-center gap-8"
          >
            {GUEST_NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-xs uppercase tracking-[0.12em] font-medium hover:text-[#C9C5BC] transition-colors"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/book"
              className={`px-4 py-2 text-xs uppercase tracking-[0.12em] font-medium rounded-[4px] border transition-colors ${
                transparentHeader
                  ? "border-[#C9C5BC] text-[#EEECE6] hover:bg-[#EEECE6] hover:text-[#202322]"
                  : "bg-[#202322] border-[#202322] text-[#EEECE6] hover:bg-[#383D3A]"
              }`}
            >
              Reserve Stay
            </Link>
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="md:hidden px-3 py-1.5 text-xs uppercase tracking-[0.12em] border border-[#D6CEC0] rounded-[4px] cursor-pointer"
          >
            {mobileMenuOpen ? "Close" : "Menu"}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Guest Navigation"
            className="md:hidden border-t border-[#D6CEC0] bg-[#EFEAE0] text-[#1E1D1B] px-5 py-4 space-y-3"
          >
            {GUEST_NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-xs uppercase tracking-[0.12em] font-medium border-b border-[#D6CEC0]/60"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/book"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-center py-2.5 bg-[#14213D] text-[#F7F4EE] text-xs uppercase tracking-[0.12em] font-medium rounded-[4px]"
            >
              Reserve Stay
            </Link>
          </nav>
        )}
      </header>

      <main
        className={
          legacyDarkContent
            ? "flex-1 bg-slate-950 text-slate-100"
            : "flex-1"
        }
      >
        {children}
      </main>

      <footer className="border-t border-[#D6CEC0] bg-[#EFEAE0] text-[#1E1D1B]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="flex items-start gap-4">
            <AurelmontCrestMark size={48} className="shrink-0" />
            <div>
              <p className="font-serif text-lg tracking-[0.14em] uppercase">
                {AURELMONT_BRAND.name}
              </p>
              <p className="text-xs text-[#5C574F] mt-1">
                {AURELMONT_BRAND.estate} · Est. {AURELMONT_BRAND.foundedYear} (Fictional Heritage)
              </p>
              <p className="text-xs italic text-[#745A36] mt-1">
                {AURELMONT_BRAND.motto} — {AURELMONT_BRAND.mottoEnglish}
              </p>
              <p className="text-[11px] text-[#5C574F] mt-2">
                {AURELMONT_CONTACT.email} · {AURELMONT_CONTACT.timezone}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:justify-end gap-6 text-xs uppercase tracking-[0.1em] text-[#5C574F]">
            <Link href="/rooms" className="hover:text-[#1E1D1B]">
              Suites & Rooms
            </Link>
            <Link href="/lookup" className="hover:text-[#1E1D1B]">
              Reservation Lookup
            </Link>
            <Link href="/terms" className="hover:text-[#1E1D1B]">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-[#1E1D1B]">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
