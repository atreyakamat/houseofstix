import { afterEach, describe, expect, it, vi } from "vitest";
import { isShopEvent, shopStallEvents, shopUrl, stallsToEvents } from "@/lib/shop-stalls";

vi.mock("server-only", () => ({}));

describe("shop stalls on the calendar", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("turns the shop's stalls into read-only stall events", () => {
    const events = stallsToEvents([{ id: "s1", name: "Sunday stall", date: "2026-12-27", venue: "Mapusa market" }, { id: 2 }, null]);
    expect(events).toEqual([{ id: "shop-s1", date: "2026-12-27", title: "Sunday stall", kind: "stall", place: "Mapusa market", source: "shop" }]);
    expect(isShopEvent(events[0].id)).toBe(true);
    expect(stallsToEvents("nope")).toEqual([]);
  });

  it("uses the live shop by default, https only, and can be switched off", () => {
    expect(shopUrl({})).toBe("https://shop.stixnvibes.com");
    expect(shopUrl({ SHOP_URL: "off" })).toBeNull();
    expect(shopUrl({ SHOP_URL: "http://evil.example" })).toBeNull();
    expect(shopUrl({ SHOP_URL: "http://localhost:3000" })).toBe("http://localhost:3000");
  });

  it("shows nothing, not an error, when the shop can't be reached", async () => {
    vi.stubEnv("SHOP_URL", "https://shop.example");
    const down = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await shopStallEvents(down as unknown as typeof fetch, 1)).toEqual([]);
    const ok = vi.fn(async () => Response.json({ stalls: [{ id: "s1", name: "Fest", date: "2026-12-30" }] }));
    expect(await shopStallEvents(ok as unknown as typeof fetch, 2)).toHaveLength(1);
    // Cached: a second read within 5 minutes doesn't call the shop again.
    await shopStallEvents(ok as unknown as typeof fetch, 3);
    expect(ok).toHaveBeenCalledTimes(1);
  });
});
