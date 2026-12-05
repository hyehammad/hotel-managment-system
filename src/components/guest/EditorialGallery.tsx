"use client";

import React, { useEffect, useRef, useState } from "react";
import { ScrollReveal } from "./ScrollReveal";

export interface GalleryFrame {
  id: string;
  src: string;
  alt: string;
  caption: string;
  category: string;
  layoutClass: string;
  aspectClass: string;
}

const GALLERY_FRAMES: GalleryFrame[] = [
  {
    id: "corridor",
    src: "/media/editorial/heritage-corridor.jpg",
    alt: "Chandeliered limestone gallery corridor with herringbone parquet flooring",
    caption: "The Upper Gallery — Herringbone oak and classical brass chandeliers",
    category: "Our Heritage",
    layoutClass: "md:col-span-5 md:row-span-2",
    aspectClass: "aspect-[3/4] md:aspect-auto md:h-full min-h-[360px]",
  },
  {
    id: "courtyard-twilight",
    src: "/media/editorial/courtyard-twilight.jpg",
    alt: "Twilight courtyard and reflecting pool framed by whitewashed colonnades",
    caption: "Twilight Courtyard — Evening reflections beside the dining terrace",
    category: "The Table",
    layoutClass: "md:col-span-7",
    aspectClass: "aspect-[16/10]",
  },
  {
    id: "sanctuary-tub",
    src: "/media/editorial/experience-sanctuary-tub.jpg",
    alt: "Sculptural stone soaking tub overlooking tranquil horizon light",
    caption: "Private Sanctuary — Stillness and natural horizon light",
    category: "The Experience",
    layoutClass: "md:col-span-4",
    aspectClass: "aspect-square",
  },
  {
    id: "dome",
    src: "/media/editorial/heritage-dome.jpg",
    alt: "Coffered classical dome ceiling with central daylight oculus",
    caption: "The Rotunda Oculus — Coffered stonework from 1886",
    category: "Our Heritage",
    layoutClass: "md:col-span-3",
    aspectClass: "aspect-[3/4] md:aspect-square",
  },
  {
    id: "garden-suite",
    src: "/media/editorial/residence-garden-suite.jpg",
    alt: "Warm timber-paneled suite opening onto a private walled garden",
    caption: "Garden Residence — Teak millwork opening onto private greenery",
    category: "The Residence",
    layoutClass: "md:col-span-7",
    aspectClass: "aspect-[16/10]",
  },
  {
    id: "arrival",
    src: "/media/editorial/hospitality-arrival.jpg",
    alt: "Chauffeured arrival motorcar at the wrought-iron entrance portico",
    caption: "Discreet Arrival — Private portico welcome at Aurelmont House",
    category: "The Hospitality",
    layoutClass: "md:col-span-5",
    aspectClass: "aspect-[4/5]",
  },
  {
    id: "terrace",
    src: "/media/editorial/experience-terrace.jpg",
    alt: "Open-air terrace daybeds overlooking quiet mountain ridges at dusk",
    caption: "Ridge Terrace — Late afternoon quiet above the valley",
    category: "The Experience",
    layoutClass: "md:col-span-4",
    aspectClass: "aspect-[4/3]",
  },
  {
    id: "stair-detail",
    src: "/media/editorial/heritage-stair-detail.jpg",
    alt: "Guest descending carved timber balustrade staircase",
    caption: "Carved Balustrade — Hand-finished walnut stairways",
    category: "Our Heritage",
    layoutClass: "md:col-span-4",
    aspectClass: "aspect-[4/3]",
  },
  {
    id: "linen-suite",
    src: "/media/editorial/residence-linen-suite.jpg",
    alt: "Linen-draped residence bedroom bathed in soft garden daylight",
    caption: "Linen & Daylight — Restrained textures across every suite",
    category: "The Residence",
    layoutClass: "md:col-span-4",
    aspectClass: "aspect-[4/3]",
  },
];

export function EditorialGallery() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const openLightbox = (idx: number) => {
    setSelectedIndex(idx);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  const closeLightbox = () => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
    setSelectedIndex(null);
  };

  const showPrev = () => {
    setSelectedIndex((prev) =>
      prev === null ? 0 : (prev - 1 + GALLERY_FRAMES.length) % GALLERY_FRAMES.length
    );
  };

  const showNext = () => {
    setSelectedIndex((prev) =>
      prev === null ? 0 : (prev + 1) % GALLERY_FRAMES.length
    );
  };

  useEffect(() => {
    if (selectedIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        showPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        showNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIndex]);

  const activeFrame = selectedIndex !== null ? GALLERY_FRAMES[selectedIndex] : null;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 auto-rows-auto">
        {GALLERY_FRAMES.map((frame, idx) => (
          <ScrollReveal
            key={frame.id}
            direction={idx % 2 === 0 ? "left" : "right"}
            delayMs={(idx % 3) * 80}
            className={frame.layoutClass}
          >
            <button
              type="button"
              onClick={() => openLightbox(idx)}
              aria-label={`Open gallery image: ${frame.caption}`}
              className={`group relative w-full ${frame.aspectClass} overflow-hidden rounded-[4px] border border-[#C9C5BC] bg-[#E4E0D7] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202322]`}
            >
              <img
                src={frame.src}
                alt={frame.alt}
                loading="lazy"
                className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#202322]/80 via-[#202322]/15 to-transparent opacity-80 group-hover:opacity-95 transition-opacity duration-500"
              />
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#C9C5BC]">
                    {frame.category}
                  </p>
                  <p className="text-xs sm:text-sm text-[#EEECE6] font-normal leading-snug">
                    {frame.caption}
                  </p>
                </div>
                <span className="shrink-0 text-[10px] uppercase tracking-[0.16em] text-[#EEECE6] border border-[#C9C5BC]/50 px-2.5 py-1 rounded-[2px] bg-[#202322]/60 opacity-85 group-hover:opacity-100 transition-opacity">
                  View
                </span>
              </div>
            </button>
          </ScrollReveal>
        ))}
      </div>

      {/* Native Modal Lightbox */}
      <dialog
        ref={dialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-labelledby="ah-gallery-lightbox-title"
        onClose={() => setSelectedIndex(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            closeLightbox();
          }
        }}
        className="m-auto w-[94vw] max-w-5xl rounded-[4px] border border-[#383D3A] bg-[#202322] p-0 text-[#EEECE6] shadow-2xl"
      >
        {activeFrame && (
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-[#383D3A] px-5 py-3.5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C9C5BC]">
                  {activeFrame.category} ·{" "}
                  <span className="ah-tabular">
                    {(selectedIndex ?? 0) + 1} / {GALLERY_FRAMES.length}
                  </span>
                </p>
                <h3
                  id="ah-gallery-lightbox-title"
                  className="font-serif text-base sm:text-lg text-[#EEECE6]"
                >
                  {activeFrame.caption}
                </h3>
              </div>
              <button
                type="button"
                autoFocus
                onClick={closeLightbox}
                aria-label="Close gallery lightbox"
                className="px-3 py-1.5 text-xs uppercase tracking-[0.14em] border border-[#777C77] rounded-[4px] text-[#EEECE6] hover:bg-[#383D3A] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="relative bg-[#202322] flex items-center justify-center p-4 sm:p-6">
              <img
                src={activeFrame.src}
                alt={activeFrame.alt}
                className="max-h-[70vh] w-auto max-w-full object-contain rounded-[2px]"
              />
            </div>

            <div className="flex items-center justify-between border-t border-[#383D3A] px-5 py-3 text-xs">
              <button
                type="button"
                onClick={showPrev}
                className="px-4 py-2 uppercase tracking-[0.14em] border border-[#383D3A] rounded-[4px] text-[#EEECE6] hover:bg-[#383D3A] transition-colors cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={showNext}
                className="px-4 py-2 uppercase tracking-[0.14em] border border-[#383D3A] rounded-[4px] text-[#EEECE6] hover:bg-[#383D3A] transition-colors cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
