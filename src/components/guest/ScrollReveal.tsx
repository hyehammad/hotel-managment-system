"use client";

import React, { useEffect, useRef, useState } from "react";
import { readMotionState, subscribeMotionState } from "@/lib/motion-control";

interface ScrollRevealProps {
  children: React.ReactNode;
  direction?: "left" | "right" | "up";
  delayMs?: number;
  className?: string;
}

/**
 * Subtle compositor-only scroll reveal that alternates entrances from left/right,
 * respects prefers-reduced-motion, and never leaves content hidden if IO is unavailable.
 */
export function ScrollReveal({
  children,
  direction = "up",
  delayMs = 0,
  className = "",
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const initial = readMotionState();
    if (mq.matches || initial.disabled || initial.paused || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      setArmed(false);
      return;
    }

    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) {
      setVisible(true);
      setArmed(false);
      return;
    }

    setArmed(true);
    setVisible(false);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    const unsub = subscribeMotionState((state) => {
      if (state.paused || state.disabled) {
        setVisible(true);
        setArmed(false);
        observer.disconnect();
      }
    });
    return () => {
      observer.disconnect();
      unsub();
    };
  }, []);

  const hiddenTransform =
    direction === "left"
      ? "-translate-x-6"
      : direction === "right"
      ? "translate-x-6"
      : "translate-y-4";

  return (
    <div
      ref={ref}
      style={armed && delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`transition-transform duration-700 ease-out ${
        !armed || visible ? "translate-x-0 translate-y-0" : hiddenTransform
      } ${className}`}
    >
      {children}
    </div>
  );
}
