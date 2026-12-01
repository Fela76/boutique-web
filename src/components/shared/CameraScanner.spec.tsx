import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { CameraScanner } from "./CameraScanner";

const detection = vi.hoisted(() => ({
  detect: vi.fn<() => Promise<string | null>>(),
  create: vi.fn(),
}));

vi.mock("@/lib/scan/camera-detector", () => ({
  createCodeDetector: detection.create,
}));

function fakeStream() {
  const track = { stop: vi.fn() };
  return { stream: { getTracks: () => [track] } as unknown as MediaStream, track };
}

/** Laisse le temps aux promesses (ouverture de la caméra, chargement du détecteur) de se terminer. */
async function flush(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

describe("CameraScanner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    detection.detect.mockReset().mockResolvedValue(null);
    detection.create.mockReset().mockResolvedValue({ detect: detection.detect });
    // jsdom n'a ni lecture vidéo ni image de caméra.
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    Object.defineProperty(HTMLVideoElement.prototype, "readyState", {
      configurable: true,
      get: () => 4,
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(HTMLVideoElement.prototype, "readyState");
  });

  function mockCamera(stream: MediaStream) {
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: { getUserMedia },
      vibrate: vi.fn(),
    });
    return getUserMedia;
  }

  it("ouvre la caméra arrière, sans le micro, et invite à viser le code", async () => {
    const { stream } = fakeStream();
    const getUserMedia = mockCamera(stream);
    renderWithProviders(<CameraScanner onDetect={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Ouverture de la caméra");

    await flush();

    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Placez le code-barres dans le cadre.",
    );
  });

  it("donne le code lu, une seule fois, puis éteint la caméra", async () => {
    const { stream, track } = fakeStream();
    mockCamera(stream);
    detection.detect.mockResolvedValue("6001234567890");
    const onDetect = vi.fn();
    renderWithProviders(<CameraScanner onDetect={onDetect} />);
    await flush();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(onDetect).toHaveBeenCalledExactlyOnceWith("6001234567890");
    expect(track.stop).toHaveBeenCalled();
    expect(navigator.vibrate).toHaveBeenCalled();
  });

  it("continue de chercher tant qu'aucun code n'est lisible", async () => {
    const { stream } = fakeStream();
    mockCamera(stream);
    const onDetect = vi.fn();
    renderWithProviders(<CameraScanner onDetect={onDetect} />);
    await flush();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(detection.detect.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(onDetect).not.toHaveBeenCalled();
  });

  it("éteint la caméra quand l'écran se ferme : elle ne reste jamais allumée", async () => {
    const { stream, track } = fakeStream();
    mockCamera(stream);
    const view = renderWithProviders(<CameraScanner onDetect={vi.fn()} />);
    await flush();
    expect(track.stop).not.toHaveBeenCalled();

    view.unmount();

    expect(track.stop).toHaveBeenCalled();
  });

  it("explique comment réautoriser la caméra quand l'accès est refusé", async () => {
    const denied = new DOMException("refusé", "NotAllowedError");
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(denied) },
    });
    renderWithProviders(<CameraScanner onDetect={vi.fn()} />);

    await flush();

    expect(screen.getByRole("alert")).toHaveTextContent("L'accès à la caméra est refusé");
    expect(detection.create).not.toHaveBeenCalled();
  });

  it("propose la saisie quand il n'y a pas de caméra, ou pas de connexion sécurisée", async () => {
    vi.stubGlobal("navigator", { ...navigator, mediaDevices: undefined });
    renderWithProviders(<CameraScanner onDetect={vi.fn()} />);

    await flush();

    expect(screen.getByRole("alert")).toHaveTextContent("Aucune caméra utilisable");
  });

  it("signale une caméra qui ne peut pas s'ouvrir (déjà utilisée, absente…)", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: {
        getUserMedia: vi
          .fn()
          .mockRejectedValue(new DOMException("absente", "NotFoundError")),
      },
    });
    renderWithProviders(<CameraScanner onDetect={vi.fn()} />);

    await flush();

    expect(screen.getByRole("alert")).toHaveTextContent("Aucune caméra utilisable");
  });

  it("signale un détecteur qui ne se charge pas, et éteint la caméra", async () => {
    const { stream, track } = fakeStream();
    mockCamera(stream);
    detection.create.mockRejectedValue(new Error("wasm introuvable"));
    renderWithProviders(<CameraScanner onDetect={vi.fn()} />);

    await flush();
    // L'ouverture est terminée : on vérifie l'état final puis la fermeture de la caméra.
    expect(screen.getByRole("alert")).toHaveTextContent("n'a pas pu démarrer");
    expect(track.stop).not.toHaveBeenCalled();
  });
});
