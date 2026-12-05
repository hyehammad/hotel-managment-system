export const AURELMONT_BRAND = {
  name: "AURELMONT HOUSE",
  estate: "Domaine d'Aurelmont",
  foundingFamily: "House of Aurelmont",
  foundedYear: 1886,
  motto: "Dignitas in Hospitio",
  mottoEnglish: "Dignity in Hospitality",
  positioning: "Aristocratic European heritage combined with contemporary quiet luxury.",
  isFictionalHeritage: true,
} as const;

export const AURELMONT_CONTACT = {
  email: "concierge@aurelmonthouse.com",
  timezone: "Asia/Karachi (PKT)",
  checkInTime: "14:00",
  checkOutTime: "12:00",
} as const;

/**
 * Standardized PKR currency formatter matching AURELMONT HOUSE ledger conventions.
 * Uses tabular numerals and avoids CHF/EUR/USD drift across modules.
 */
export function formatPKR(
  amount: number | string,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) return "PKR 0";
  return `PKR ${numeric.toLocaleString("en-PK", {
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0,
  })}`;
}

export const AURELMONT_TOKENS = {
  colors: {
    warmIvory: "#F7F4EE",
    softStone: "#EFEAE0",
    champagne: "#E6DFD1",
    taupeBorder: "#D6CEC0",
    primaryInk: "#1E1D1B",
    secondaryInk: "#5C574F",
    antiqueBronze: "#9A7B4F",
    bronzeText: "#745A36",
    deepNavy: "#14213D",
    statusAvailable: "#3F5E4D",
    statusCleaning: "#9A6B2F",
    statusMaintenance: "#8C3B2B",
  },
  typography: {
    display: "Libre Baskerville",
    body: "Manrope",
  },
  radius: {
    sm: "2px",
    md: "4px",
  },
} as const;

export interface HeritageChronologyEntry {
  year: string;
  figure: string;
  title: string;
  summary: string;
}

/**
 * Explicitly fictional brand lore chronology for AURELMONT HOUSE.
 * Not a claim of verified historical ownership or aristocratic title.
 */
export const AURELMONT_CHRONOLOGY: readonly HeritageChronologyEntry[] = [
  {
    year: "1886",
    figure: "Adrian Laurent de Aurelmont",
    title: "Foundation of the Estate",
    summary:
      "Adrian Laurent de Aurelmont establishes Domaine d'Aurelmont as a private limestone residence designed around classical symmetry, formal reception halls, and enduring hospitality.",
  },
  {
    year: "1912",
    figure: "Étienne Aurelmont",
    title: "Expansion of the Residence",
    summary:
      "Étienne Aurelmont commissions the east wing, heritage library, and walnut-panelled salons, welcoming visiting scholars, diplomats, and patrons of the arts.",
  },
  {
    year: "1948",
    figure: "Marguerite Aurelmont",
    title: "Post-War Restoration",
    summary:
      "Marguerite Aurelmont oversees the careful restoration of the estate's stonework, arched entrances, and botanical courtyards, preserving its architectural proportions.",
  },
  {
    year: "1987",
    figure: "Alexander Aurelmont",
    title: "Hospitality Transformation",
    summary:
      "Alexander Aurelmont initiates the thoughtful transition of the ancestral residence into an intimate luxury hotel, pairing period architecture with modern quiet comfort.",
  },
  {
    year: "Present Day",
    figure: "Aurelmont House",
    title: "Living Heritage",
    summary:
      "Aurelmont House continues this fictional family legacy under the motto Dignitas in Hospitio — Dignity in Hospitality.",
  },
] as const;

export interface MediaAssetSpec {
  id: string;
  category: "brand" | "hero" | "room-photo" | "room-360" | "heritage";
  path: string;
  requiredFormat: string;
  recommendedDimensions: string;
  status: "reference-present" | "missing-production-capture";
  notes: string;
}

export type RoomMediaSlug = "standard" | "deluxe" | "executive" | "presidential";

/**
 * Maps database room_type names (including legacy Single/Double/Deluxe/Suite)
 * to the verified media asset directories under public/media/{rooms,tours}/.
 */
export function resolveRoomMediaSlug(roomTypeName: string): RoomMediaSlug {
  const lower = roomTypeName.toLowerCase();
  if (lower.includes("presidential")) return "presidential";
  if (lower.includes("executive") || lower.includes("suite")) return "executive";
  if (lower.includes("deluxe") || lower.includes("double")) return "deluxe";
  return "standard";
}

export const MEDIA_INVENTORY: readonly MediaAssetSpec[] = [
  {
    id: "crest-reference",
    category: "brand",
    path: "/brand/aurelmont-crest-reference.jpg",
    requiredFormat: "SVG / High-res PNG",
    recommendedDimensions: "1024x1024",
    status: "reference-present",
    notes: "Supplied heraldic crest reference; vector SVG variants provided in AurelmontCrest.tsx.",
  },
  {
    id: "hero-lobby-video-desktop",
    category: "hero",
    path: "/media/hero/lobby-walkthrough-4k.mp4",
    requiredFormat: "MP4 (H.264) / WebM",
    recommendedDimensions: "3840x2160 (or 1920x1080) @ 24fps",
    status: "missing-production-capture",
    notes: "Cinematic lobby walkthrough; must respect prefers-reduced-motion.",
  },
  {
    id: "hero-lobby-video-mobile",
    category: "hero",
    path: "/media/hero/lobby-walkthrough-mobile.mp4",
    requiredFormat: "MP4 (H.264)",
    recommendedDimensions: "1280x720 compressed",
    status: "missing-production-capture",
    notes: "Lightweight mobile variant for cellular connections.",
  },
  {
    id: "hero-lobby-poster",
    category: "hero",
    path: "/media/hero/lobby-reference.jpg",
    requiredFormat: "JPG / WebP",
    recommendedDimensions: "1920x1080",
    status: "reference-present",
    notes: "Still-image fallback and reduced-motion poster frame.",
  },
  {
    id: "room-photos-standard",
    category: "room-photo",
    path: "/media/rooms/standard/{01..03}.webp",
    requiredFormat: "WebP / JPG",
    recommendedDimensions: "1600x1000 (16:10)",
    status: "missing-production-capture",
    notes: "Architectural stills for Standard Room.",
  },
  {
    id: "room-photos-deluxe",
    category: "room-photo",
    path: "/media/rooms/deluxe/{01..03}.webp",
    requiredFormat: "WebP / JPG",
    recommendedDimensions: "1600x1000 (16:10)",
    status: "missing-production-capture",
    notes: "Architectural stills for Deluxe Room.",
  },
  {
    id: "room-photos-executive",
    category: "room-photo",
    path: "/media/rooms/executive/{01..04}.webp",
    requiredFormat: "WebP / JPG",
    recommendedDimensions: "1600x1000 (16:10)",
    status: "missing-production-capture",
    notes: "Architectural stills for Executive Suite.",
  },
  {
    id: "room-photos-presidential",
    category: "room-photo",
    path: "/media/rooms/presidential/{01..04}.webp",
    requiredFormat: "WebP / JPG",
    recommendedDimensions: "1600x1000 (16:10)",
    status: "missing-production-capture",
    notes: "Architectural stills for Presidential Suite.",
  },
  {
    id: "room-360-panoramas",
    category: "room-360",
    path: "/media/tours/{room-slug}/{bedroom|salon|bath}.jpg",
    requiredFormat: "Equirectangular 2:1 JPG",
    recommendedDimensions: "4096x2048 or 8192x4096",
    status: "missing-production-capture",
    notes: "Genuine 360° equirectangular captures only; fallback to static gallery when absent.",
  },
  {
    id: "heritage-architecture",
    category: "heritage",
    path: "/media/editorial/*",
    requiredFormat: "WebP / JPG",
    recommendedDimensions: "1600x1200",
    status: "missing-production-capture",
    notes: "Neoclassical estate photography for heritage storytelling.",
  },
] as const;
