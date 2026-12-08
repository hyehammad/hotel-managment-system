"use client";

export interface MotionControlState {
  paused: boolean;
  disabled: boolean;
}

const DISABLED_STORAGE_KEY = "ah_motion_disabled";
const MOTION_EVENT = "ah-motion-change";

export function readMotionState(): MotionControlState {
  if (typeof window === "undefined") {
    return { paused: false, disabled: false };
  }
  const prefersReduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let storedDisabled = false;
  try {
    storedDisabled = window.localStorage.getItem(DISABLED_STORAGE_KEY) === "true";
  } catch {
    storedDisabled = false;
  }

  const root = document.documentElement;
  const paused = root.dataset.ahMotionPaused === "true";
  const disabled = root.dataset.ahMotionDisabled === "true" || storedDisabled || prefersReduced;
  return { paused: paused || disabled, disabled };
}

export function applyGlobalMotionState(next: MotionControlState): void {
  if (typeof window === "undefined") return;
  const root = document.documentElement;

  if (next.paused || next.disabled) {
    root.dataset.ahMotionPaused = "true";
  } else {
    delete root.dataset.ahMotionPaused;
  }

  if (next.disabled) {
    root.dataset.ahMotionDisabled = "true";
  } else {
    delete root.dataset.ahMotionDisabled;
  }

  try {
    window.localStorage.setItem(DISABLED_STORAGE_KEY, next.disabled ? "true" : "false");
  } catch {
    // Ignore storage errors in restricted contexts
  }

  // Pause or resume all <video> elements across the page without fetching new resources
  const videos = document.querySelectorAll("video");
  videos.forEach((video) => {
    try {
      if (next.paused || next.disabled) {
        video.pause();
      } else {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {});
        }
      }
    } catch {
      // Ignore media playback errors
    }
  });

  window.dispatchEvent(new CustomEvent<MotionControlState>(MOTION_EVENT, { detail: next }));
}

export function subscribeMotionState(cb: (state: MotionControlState) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<MotionControlState>;
    cb(custom.detail ?? readMotionState());
  };
  window.addEventListener(MOTION_EVENT, handler);
  return () => window.removeEventListener(MOTION_EVENT, handler);
}
