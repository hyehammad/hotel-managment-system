import { headers } from "next/headers";

interface Bucket {
  timestamps: number[];
}

const store = new Map<string, Bucket>();

/**
 * Extracts best-effort client IP from trusted proxy headers (Railway).
 * Uses the rightmost x-forwarded-for entry (appended by the edge proxy)
 * to prevent trivial client-side header spoofing.
 */
export async function getClientIp(): Promise<string> {
  try {
    const h = await headers();
    const fwd = h.get("x-forwarded-for");
    let candidate = "";
    if (fwd) {
      const parts = fwd.split(",").map((p) => p.trim()).filter(Boolean);
      candidate = parts[parts.length - 1] ?? "";
    }
    if (!candidate) {
      candidate = h.get("x-real-ip")?.trim() || "";
    }
    if (candidate && candidate.length <= 64 && /^[0-9a-fA-F:.]+$/.test(candidate)) {
      return candidate;
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * In-memory sliding-window rate limiter (zero external dependencies).
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);

  // Opportunistic cleanup to prevent unbounded map growth
  if (store.size > 5000) {
    for (const [k, b] of store.entries()) {
      if (b.timestamps.every((t) => t <= cutoff)) store.delete(k);
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}
