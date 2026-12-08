"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AURELMONT_BRAND } from "@/lib/brand";
import {
  applyGlobalMotionState,
  readMotionState,
  subscribeMotionState,
} from "@/lib/motion-control";

interface HeroSlide {
  id: "video" | "photo";
  eyebrow: string;
  headline: string;
  subheadline: string;
  label: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "video",
    eyebrow: `${AURELMONT_BRAND.estate} · Est. ${AURELMONT_BRAND.foundedYear} · ${AURELMONT_BRAND.motto}`,
    headline: "A Legacy Beyond Time.",
    subheadline:
      "An intimate limestone residence shaped by natural daylight, unhurried hospitality, and enduring architectural calm.",
    label: "The Arrival Hall",
  },
  {
    id: "photo",
    eyebrow: `Architectural Sanctuary · ${AURELMONT_BRAND.name}`,
    headline: "Crafted for Meaningful Stays.",
    subheadline:
      "From quiet morning rituals to milestone celebrations, every salon and suite is composed for unhurried living.",
    label: "The Grand Staircase",
  },
];

const SLIDE_INTERVAL_MS = 6000;

export function HeroShowcaseSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [motionDisabled, setMotionDisabled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoFallback, setVideoFallback] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const navConn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const slowConnection = Boolean(
      navConn?.saveData || navConn?.effectiveType === "slow-2g" || navConn?.effectiveType === "2g"
    );

    const initial = readMotionState();
    if (mq.matches || initial.disabled || slowConnection) {
      setReducedMotion(mq.matches);
      setMotionDisabled(initial.disabled || mq.matches);
      setIsPaused(initial.paused || initial.disabled || mq.matches);
      setVideoFallback(true);
      applyGlobalMotionState({
        paused: initial.paused || initial.disabled || mq.matches,
        disabled: initial.disabled || mq.matches,
      });
    }

    const onChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
      if (e.matches) {
        setMotionDisabled(true);
        setIsPaused(true);
        setVideoFallback(true);
        applyGlobalMotionState({ paused: true, disabled: true });
      }
    };
    mq.addEventListener("change", onChange);
    const unsub = subscribeMotionState((state) => {
      setIsPaused(state.paused);
      setMotionDisabled(state.disabled);
      if (state.disabled) setVideoFallback(true);
    });
    return () => {
      mq.removeEventListener("change", onChange);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (isPaused || reducedMotion || motionDisabled) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, reducedMotion, motionDisabled]);

  const handleTogglePlayPause = () => {
    if (motionDisabled) {
      // Re-enable motion when user explicitly presses Play
      setMotionDisabled(false);
      setIsPaused(false);
      if (!reducedMotion) setVideoFallback(false);
      applyGlobalMotionState({ paused: false, disabled: false });
      return;
    }
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    applyGlobalMotionState({ paused: nextPaused, disabled: false });
  };

  const handleToggleDisableMotion = () => {
    const nextDisabled = !motionDisabled;
    setMotionDisabled(nextDisabled);
    setIsPaused(nextDisabled);
    if (nextDisabled) {
      setVideoFallback(true);
    } else if (!reducedMotion) {
      setVideoFallback(false);
    }
    applyGlobalMotionState({ paused: nextDisabled, disabled: nextDisabled });
  };

  const currentSlide = HERO_SLIDES[activeIndex];
  const isPhotoActive = currentSlide.id === "photo";

  return (
    <section
      aria-label="Aurelmont House Hero Showcase"
      className="relative w-full h-[580px] sm:h-[650px] lg:h-[740px] overflow-hidden bg-[#202322] border-b border-[#383D3A]"
    >
      {/* Slide 1 Layer: Lobby Walkthrough Video */}
      <div
        aria-hidden={isPhotoActive}
        className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
          isPhotoActive ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        {videoFallback ? (
          <picture className="w-full h-full block">
            <source
              srcSet="/media/hero/lobby-walkthrough-poster.jpg"
              media="(min-width: 768px)"
            />
            <img
              src="/media/hero/lobby-walkthrough-mobile-poster.jpg"
              alt="AURELMONT HOUSE limestone lobby and reception sanctuary"
              className="w-full h-full object-cover object-center"
            />
          </picture>
        ) : (
          <video
            ref={videoRef}
            className="w-full h-full object-cover object-center"
            poster="/media/hero/lobby-walkthrough-poster.jpg"
            autoPlay={!isPaused && !motionDisabled}
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="AURELMONT HOUSE limestone lobby and reception sanctuary"
            onError={() => setVideoFallback(true)}
            onAbort={() => setVideoFallback(true)}
          >
            <source
              src="/media/hero/lobby-walkthrough.mp4"
              type="video/mp4"
              media="(min-width: 768px)"
            />
            <source src="/media/hero/lobby-walkthrough-mobile.mp4" type="video/mp4" />
          </video>
        )}
      </div>

      {/* Slide 2 Layer: Photographic Grand Staircase Banner (enters from RIGHT) */}
      <div
        aria-hidden={!isPhotoActive}
        className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
          isPhotoActive ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <img
          key={isPhotoActive ? "photo-active" : "photo-idle"}
          src="/media/editorial/hero-grand-staircase.jpg"
          alt="Grand marble staircase and chandeliered reception hall at Aurelmont House"
          className={`w-full h-full object-cover object-center ${
            isPhotoActive ? "ah-hero-img-enter" : ""
          }`}
        />
      </div>

      {/* Layered Obsidian architectural scrim for calm legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#202322]/85 via-[#202322]/55 to-[#202322]/25 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#202322]/75 via-transparent to-[#202322]/30 pointer-events-none"
      />

      {/* Editorial Foreground Content (enters from LEFT on slide change) */}
      <div className="relative z-10 h-full max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col justify-between pt-24 pb-8 sm:pb-12">
        <div className="my-auto max-w-2xl">
          <div
            key={currentSlide.id}
            className={`space-y-5 text-[#EEECE6] ${
              isPhotoActive ? "ah-hero-text-enter" : ""
            }`}
          >
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#C9C5BC] font-medium">
              {currentSlide.eyebrow}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.75rem] font-normal leading-[1.08] tracking-[-0.015em] text-[#EEECE6]">
              {currentSlide.headline}
            </h1>
            <p className="text-sm sm:text-base lg:text-lg text-[#EEECE6]/90 leading-relaxed max-w-xl">
              {currentSlide.subheadline}
            </p>

            <div className="pt-3 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                href="/rooms"
                className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#EEECE6] text-[#202322] border border-[#EEECE6] hover:bg-[#C9C5BC] hover:border-[#C9C5BC] rounded-[4px] transition-colors"
              >
                Explore Suites
              </Link>
              <Link
                href="/book"
                className="px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#202322]/85 text-[#EEECE6] border border-[#C9C5BC]/70 hover:bg-[#383D3A] rounded-[4px] transition-colors"
              >
                Reserve a Stay
              </Link>
              <Link
                href="/lookup"
                className="px-3 py-3 text-xs uppercase tracking-[0.14em] font-medium text-[#C9C5BC] hover:text-[#EEECE6] underline underline-offset-4 transition-colors"
              >
                Reservation Lookup
              </Link>
            </div>
          </div>
        </div>

        {/* Subtle Slide Indicators & Pause/Play Control */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#C9C5BC]/25 pt-4 text-[#EEECE6]">
          <div className="flex items-center gap-4">
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#C9C5BC] ah-tabular">
              0{activeIndex + 1} / 0{HERO_SLIDES.length}
            </span>
            <span className="text-xs text-[#EEECE6]/85 hidden sm:inline">
              {currentSlide.label}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2" role="group" aria-label="Hero slides">
              {HERO_SLIDES.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Show slide ${idx + 1}: ${slide.label}`}
                    aria-current={isActive ? "true" : undefined}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      isActive
                        ? "w-10 bg-[#EEECE6]"
                        : "w-5 bg-[#C9C5BC]/45 hover:bg-[#C9C5BC]/80"
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleTogglePlayPause}
              aria-pressed={isPaused}
              aria-label={isPaused ? "Play all animations and media" : "Pause all animations and media"}
              className="px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] border border-[#C9C5BC]/50 rounded-[4px] bg-[#202322]/70 text-[#EEECE6] hover:bg-[#383D3A] transition-colors cursor-pointer"
            >
              {isPaused ? "Play" : "Pause"}
            </button>
            <button
              type="button"
              onClick={handleToggleDisableMotion}
              aria-pressed={motionDisabled}
              aria-label={motionDisabled ? "Enable animations and video" : "Disable animations and video completely"}
              className="px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] border border-[#C9C5BC]/40 rounded-[4px] bg-[#202322]/70 text-[#C9C5BC] hover:text-[#EEECE6] hover:bg-[#383D3A] transition-colors cursor-pointer"
            >
              {motionDisabled ? "Motion Off" : "Disable Motion"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
