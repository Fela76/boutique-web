// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { IMAGE_MAX_LENGTH, fitSize, imageFileToDataUrl } from "./resize-image";

describe("fitSize", () => {
  it("réduit le grand côté à 512 px en gardant les proportions", () => {
    expect(fitSize(2048, 1024)).toEqual({ width: 512, height: 256 });
    expect(fitSize(600, 1200)).toEqual({ width: 256, height: 512 });
  });

  it("n'agrandit jamais une petite image", () => {
    expect(fitSize(100, 50)).toEqual({ width: 100, height: 50 });
  });
});

/** Un faux canevas : le poids de l'image dépend de la qualité demandée et de sa taille. */
function fakeCanvas(options: { webp: boolean; kbAtFullQuality: number }) {
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ fillRect: vi.fn(), drawImage: vi.fn(), fillStyle: "" }),
    toDataURL: (type: string, quality: number) => {
      const effective = type === "image/webp" && !options.webp ? "image/png" : type;
      const chars = Math.round(
        options.kbAtFullQuality *
          1000 *
          quality *
          ((canvas.width * canvas.height) / (512 * 512)),
      );
      return `data:${effective};base64,${"A".repeat(chars)}`;
    },
  };
  return canvas;
}

function stubBrowser(
  canvas: ReturnType<typeof fakeCanvas>,
  size = { width: 3000, height: 2000 },
) {
  const close = vi.fn();
  vi.stubGlobal("createImageBitmap", async () => ({ ...size, close }));
  const real = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag: string) =>
    tag === "canvas" ? (canvas as unknown as HTMLCanvasElement) : real(tag),
  );
  return close;
}

describe("imageFileToDataUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const photo = new File(["x"], "p.jpg", { type: "image/jpeg" });

  it("refuse un fichier qui n'est pas une image", async () => {
    expect(
      await imageFileToDataUrl(new File(["x"], "a.txt", { type: "text/plain" })),
    ).toBeNull();
  });

  it("produit du webp de 512 px au plus et 60 Ko au plus quand le navigateur le sait", async () => {
    const canvas = fakeCanvas({ webp: true, kbAtFullQuality: 120 });
    const close = stubBrowser(canvas);
    const url = await imageFileToDataUrl(photo);
    expect(url).toMatch(/^data:image\/webp;base64,/);
    expect(url?.length).toBeLessThanOrEqual(IMAGE_MAX_LENGTH);
    expect(Math.max(canvas.width, canvas.height)).toBeLessThanOrEqual(512);
    expect(close).toHaveBeenCalled();
  });

  it("retombe sur du jpeg quand le webp n'existe pas", async () => {
    stubBrowser(fakeCanvas({ webp: false, kbAtFullQuality: 120 }));
    expect(await imageFileToDataUrl(photo)).toMatch(/^data:image\/jpeg;base64,/);
  });

  it("réduit encore la taille quand la qualité ne suffit pas", async () => {
    const canvas = fakeCanvas({ webp: true, kbAtFullQuality: 400 });
    stubBrowser(canvas);
    const url = await imageFileToDataUrl(photo);
    expect(url).not.toBeNull();
    expect(canvas.width).toBeLessThan(512);
  });

  it("rend null si rien ne tient dans 60 Ko", async () => {
    stubBrowser(fakeCanvas({ webp: true, kbAtFullQuality: 5000 }));
    expect(await imageFileToDataUrl(photo)).toBeNull();
  });
});
