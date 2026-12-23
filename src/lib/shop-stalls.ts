import "server-only";
import type { CalEvent } from "./calendar";

/**
 * Stalls come from the shop (the one place they are entered: shop admin →
 * Stalls). The calendar shows them read-only next to its own events.
 * Public data only: the shop's catalogue lists upcoming stalls with name,
 * date, venue and college. Off when SHOP_URL is "off".
 */

export const SHOP_PREFIX = "shop-";
const CACHE_MS = 5 * 60_000;
let cache: { at: number; events: CalEvent[] } | null = null;

type ShopStall = { id: string; name: string; date: string; venue?: string };

export function shopUrl(env: Record<string, string | undefined> = process.env): string | null {
  const raw = (env.SHOP_URL ?? "https://shop.stixnvibes.com").trim();
  if (!raw || raw === "off") return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.hostname === "localhost" ? u.origin : null;
  } catch {
    return null;
  }
}

/** Shop stalls as calendar events. Pure, so it can be tested. */
export function stallsToEvents(stalls: unknown): CalEvent[] {
  if (!Array.isArray(stalls)) return [];
  return stalls
    .filter((s): s is ShopStall => !!s && typeof s.id === "string" && typeof s.name === "string" && typeof s.date === "string")
    .map((s) => ({
      id: `${SHOP_PREFIX}${s.id}`,
      date: s.date.slice(0, 10),
      title: s.name.slice(0, 120),
      kind: "stall" as const,
      ...(typeof s.venue === "string" && s.venue ? { place: s.venue.slice(0, 160) } : {}),
      source: "shop",
    }));
}

/** Upcoming shop stalls, cached for 5 minutes. Empty (never an error) when the shop can't be reached. */
export async function shopStallEvents(fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<CalEvent[]> {
  const origin = shopUrl();
  if (!origin) return [];
  if (cache && now - cache.at < CACHE_MS) return cache.events;
  try {
    const res = await fetchImpl(`${origin}/api/app/shop`, { signal: AbortSignal.timeout(5000), redirect: "error" });
    if (!res.ok) return cache?.events ?? [];
    const body = (await res.json()) as { stalls?: unknown };
    const events = stallsToEvents(body.stalls);
    cache = { at: now, events };
    return events;
  } catch {
    return cache?.events ?? [];
  }
}

export const isShopEvent = (id: string) => id.startsWith(SHOP_PREFIX);
