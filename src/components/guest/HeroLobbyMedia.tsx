"use client";

import React, { useEffect, useState } from "react";

interface HeroLobbyMediaProps {
  posterSrc?: string;
  mobilePosterSrc?: string;
  desktopVideoSrc?: string;
  mobileVideoSrc?: string;
  alt?: string;
}

/**
 * Responsive Hero Media component for AURELMONT HOUSE.
 * Supports 1080p desktop and portrait mobile lobby walkthrough video,
 * respects prefers-reduced-motion, and falls back cleanly to the
 * poster image when video assets are unavailable.
 */
export function HeroLobbyMedia({
  posterSrc = "/media/hero/lobby-walkthrough-poster.jpg",
  mobilePosterSrc = "/media/hero/lobby-walkthrough-mobile-poster.jpg",
  desktopVideoSrc = "/media/hero/lobby-walkthrough.mp4",
  mobileVideoSrc = "/media/hero/lobby-walkthrough-mobile.mp4",
  alt = "AURELMONT HOUSE limestone lobby and reception sanctuary",
}: HeroLobbyMediaProps) {
  const [useStillFallback, setUseStillFallback] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setUseStillFallback(true);
    }
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setUseStillFallback(true);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <div className="relative w-full h-[540px] sm:h-[620px] lg:h-[680px] overflow-hidden bg-[#14213D] border-b border-[#D6CEC0]">
      {useStillFallback ? (
        <picture className="w-full h-full block">
          <source srcSet={posterSrc} media="(min-width: 768px)" />
          <img
            src={mobilePosterSrc}
            alt={alt}
            className="w-full h-full object-cover object-center"
          />
        </picture>
      ) : (
        <video
          className="w-full h-full object-cover object-center"
          poster={posterSrc}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={alt}
          onError={() => setUseStillFallback(true)}
        >
          <source src={desktopVideoSrc} type="video/mp4" media="(min-width: 768px)" />
          <source src={mobileVideoSrc} type="video/mp4" />
        </video>
      )}

      {/* Subtle architectural scrim for editorial text legibility (no harsh gradients) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[#14213D]/55 pointer-events-none"
      />
    </div>
  );
}
