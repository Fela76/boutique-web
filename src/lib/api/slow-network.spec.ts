import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./errors";
import { serverOrCopy } from "./slow-network";

const never = () => new Promise<string>(() => undefined);
const offline = () =>
  Promise.reject(new ApiError({ status: 0, code: "NETWORK", message: "coupé" }));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("serverOrCopy", () => {
  it("rend la réponse du serveur quand elle arrive à temps", async () => {
    const fallback = vi.fn(() => Promise.resolve("copie"));
    await expect(serverOrCopy(() => Promise.resolve("serveur"), fallback)).resolves.toBe(
      "serveur",
    );
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fallback).not.toHaveBeenCalled();
  });

  it("serveur muet : la copie après le délai", async () => {
    const result = serverOrCopy(never, () => Promise.resolve("copie"), 6_000);
    await vi.advanceTimersByTimeAsync(6_000);
    await expect(result).resolves.toBe("copie");
  });

  it("serveur lent sans copie : on attend sa réponse", async () => {
    const result = serverOrCopy(
      () => new Promise<string>((resolve) => setTimeout(() => resolve("tard"), 20_000)),
      () => Promise.resolve(null),
      6_000,
    );
    await vi.advanceTimersByTimeAsync(20_000);
    await expect(result).resolves.toBe("tard");
  });

  it("serveur injoignable : la copie tout de suite", async () => {
    await expect(serverOrCopy(offline, () => Promise.resolve("copie"))).resolves.toBe(
      "copie",
    );
  });

  it("serveur injoignable sans copie : l'erreur", async () => {
    await expect(
      serverOrCopy(offline, () => Promise.resolve(null)),
    ).rejects.toMatchObject({
      code: "NETWORK",
    });
  });

  it("un refus du serveur n'est pas masqué", async () => {
    await expect(
      serverOrCopy(
        () => Promise.reject(new ApiError({ status: 403, message: "non" })),
        () => Promise.resolve("copie"),
      ),
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe("réponse arrivée après la copie", () => {
  it("la copie est rendue, et la réponse du serveur est quand même lue jusqu'au bout", async () => {
    const received = vi.fn();
    const result = serverOrCopy(
      () =>
        new Promise<string>((resolve) =>
          setTimeout(() => {
            received();
            resolve("tard");
          }, 9_000),
        ),
      () => Promise.resolve("copie"),
      6_000,
    );
    await vi.advanceTimersByTimeAsync(6_000);
    await expect(result).resolves.toBe("copie");
    await vi.advanceTimersByTimeAsync(3_000);
    expect(received).toHaveBeenCalledOnce();
  });
});
