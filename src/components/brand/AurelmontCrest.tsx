import React from "react";

interface CrestProps {
  className?: string;
  size?: number;
}

/**
 * Standalone Heraldic Crest of AURELMONT HOUSE.
 * Preserves the supplied crest composition: heraldic shield in Deep Navy (#14213D),
 * rising sun over mountain peaks, reflective water, and oak branches in Antique Bronze (#9A7B4F).
 */
export function AurelmontCrestMark({ className = "", size = 48 }: CrestProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Aurelmont House Heraldic Crest"
    >
      {/* Left Oak Branch */}
      <path
        d="M32 96 C20 82, 16 62, 22 40 M22 78 L14 72 M20 64 L12 56 M22 50 L16 42 M26 86 L34 84"
        stroke="#9A7B4F"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Right Oak Branch */}
      <path
        d="M88 96 C100 82, 104 62, 98 40 M98 78 L106 72 M100 64 L108 56 M98 50 L104 42 M94 86 L86 84"
        stroke="#9A7B4F"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Coronet / Crest Crown */}
      <path
        d="M44 26 L46 16 L54 21 L60 12 L66 21 L74 16 L76 26 Z"
        fill="#E6DFD1"
        stroke="#9A7B4F"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Heraldic Shield */}
      <path
        d="M34 32 H86 V64 C86 83 60 96 60 96 C60 96 34 83 34 64 V32 Z"
        fill="#14213D"
        stroke="#9A7B4F"
        strokeWidth="2.2"
      />
      <path
        d="M38 36 H82 V63 C82 79 60 91 60 91 C60 91 38 79 38 63 V36 Z"
        stroke="#9A7B4F"
        strokeWidth="0.9"
        strokeOpacity="0.65"
      />

      {/* Rising Sun & Rays */}
      <circle cx="60" cy="54" r="8" fill="#E6DFD1" stroke="#9A7B4F" strokeWidth="1.2" />
      <path
        d="M60 40 V43 M49 44 L51 46 M71 44 L69 46 M44 54 H48 M72 54 H76 M47 49 L50 51 M73 49 L70 51"
        stroke="#9A7B4F"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Mountain Silhouette */}
      <path
        d="M39 67 L53 54 L61 61 L69 53 L81 67 Z"
        fill="#14213D"
        stroke="#9A7B4F"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* Reflective Water */}
      <path
        d="M44 73 H76 M48 77.5 H72 M53 82 H67"
        stroke="#9A7B4F"
        strokeWidth="1.3"
        strokeLinecap="round"
      />

      {/* Motto Scroll */}
      <path
        d="M30 98 C45 104, 75 104, 90 98 L87 106 C73 111, 47 111, 33 106 Z"
        fill="#EFEAE0"
        stroke="#9A7B4F"
        strokeWidth="1.3"
      />
    </svg>
  );
}

/**
 * Compact Shield Emblem for Navigation, Favicon & Small Interfaces.
 */
export function AurelmontCompactEmblem({ className = "", size = 28 }: CrestProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Aurelmont House Emblem"
    >
      <path
        d="M8 6 H32 V21 C32 30 20 36 20 36 C20 36 8 30 8 21 V6 Z"
        fill="#14213D"
        stroke="#9A7B4F"
        strokeWidth="1.8"
      />
      <circle cx="20" cy="17" r="4" fill="#E6DFD1" stroke="#9A7B4F" strokeWidth="1" />
      <path
        d="M11 24 L17 18 L21 21 L25 17 L29 24 Z"
        fill="#14213D"
        stroke="#9A7B4F"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M14 28 H26 M16 31 H24"
        stroke="#9A7B4F"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface WordmarkProps {
  className?: string;
  showSubtitle?: boolean;
  tone?: "dark" | "light";
}

/**
 * Refined AURELMONT HOUSE Wordmark.
 */
export function AurelmontWordmark({
  className = "",
  showSubtitle = false,
  tone = "dark",
}: WordmarkProps) {
  const titleColor = tone === "light" ? "text-[#F7F4EE]" : "text-[#1E1D1B]";
  const subColor = tone === "light" ? "text-[#D6CEC0]" : "text-[#5C574F]";

  return (
    <div className={`inline-flex flex-col leading-none ${className}`}>
      <span
        className={`font-serif tracking-[0.18em] text-base sm:text-lg font-medium uppercase ${titleColor}`}
      >
        Aurelmont House
      </span>
      {showSubtitle && (
        <span
          className={`font-sans text-[10px] tracking-[0.22em] uppercase mt-1 ${subColor}`}
        >
          Est. 1886 · Dignitas in Hospitio
        </span>
      )}
    </div>
  );
}

/**
 * Horizontal Logo Lockup combining Compact Emblem + Wordmark.
 */
export function AurelmontHorizontalLogo({
  className = "",
  showSubtitle = false,
  tone = "dark",
}: WordmarkProps) {
  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <AurelmontCompactEmblem size={32} className="shrink-0" />
      <AurelmontWordmark showSubtitle={showSubtitle} tone={tone} />
    </div>
  );
}
