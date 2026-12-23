import { afterEach, describe, expect, it, vi } from "vitest";
import { isServedImage, prefetchProductImages } from "./image-prefetch";

const ID = "11111111-1111-4111-8111-111111111111";

describe("prefetchProductImages", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ne reconnaît que les photos servies par l'API", () => {
    expect(isServedImage(`/api/products/${ID}/image?v=abc`)).toBe(true);
    expect(isServedImage("https://res.cloudinary.com/x.webp")).toBe(false);
    expect(isServedImage("data:image/png;base64,AAAA")).toBe(false);
    expect(isServedImage(null)).toBe(false);
  });

  it("télécharge chaque photo une fois, et ignore les autres", async () => {
    const fetchMock = vi.fn(async () => new Response("x"));
    vi.stubGlobal("fetch", fetchMock);
    const a = `/api/products/${ID}/image?v=a`;
    prefetchProductImages([
      a,
      a,
      null,
      "https://x/y.png",
      `/api/products/${ID}/image?v=b`,
    ]);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it("une photo qui échoue ne casse rien", async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error("hors ligne");
    });
    vi.stubGlobal("fetch", fetchMock);
    prefetchProductImages([`/api/products/${ID}/image?v=a`]);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
  });
});
