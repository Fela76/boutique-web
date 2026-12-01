import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sync = vi.hoisted(() => ({
  syncCatalog: vi.fn<() => Promise<{ products: number }>>(),
}));
vi.mock("./catalog-sync", () => ({
  syncCatalog: sync.syncCatalog,
  CATALOG_SYNCED_AT: "catalog.syncedAt",
}));

import { CATALOG_REFRESH_MS, useCatalogSync } from "./use-catalog-sync";

function setOnline(value: boolean): void {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
}

/** Laisse les promesses en cours se terminer. */
async function flush(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

describe("useCatalogSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sync.syncCatalog.mockReset().mockResolvedValue({ products: 3 });
    setOnline(true);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("copie le catalogue dès l'ouverture, puis toutes les 5 minutes", async () => {
    renderHook(() => useCatalogSync(true));
    await flush();
    expect(sync.syncCatalog).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(CATALOG_REFRESH_MS);
    expect(sync.syncCatalog).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(CATALOG_REFRESH_MS);
    expect(sync.syncCatalog).toHaveBeenCalledTimes(3);
  });

  it("l'intervalle est bien de 5 minutes (SYN-03)", () => {
    expect(CATALOG_REFRESH_MS).toBe(5 * 60 * 1000);
  });

  it("ne fait rien tant que la session n'est pas utilisable", async () => {
    renderHook(() => useCatalogSync(false));
    await vi.advanceTimersByTimeAsync(CATALOG_REFRESH_MS * 2);

    expect(sync.syncCatalog).not.toHaveBeenCalled();
  });

  it("ne fait rien hors ligne : l'ancienne copie reste en place", async () => {
    setOnline(false);
    renderHook(() => useCatalogSync(true));
    await vi.advanceTimersByTimeAsync(CATALOG_REFRESH_MS * 2);

    expect(sync.syncCatalog).not.toHaveBeenCalled();
  });

  it("recopie au retour du réseau", async () => {
    setOnline(false);
    renderHook(() => useCatalogSync(true));
    await flush();
    expect(sync.syncCatalog).not.toHaveBeenCalled();

    setOnline(true);
    window.dispatchEvent(new Event("online"));
    await flush();

    expect(sync.syncCatalog).toHaveBeenCalledTimes(1);
  });

  it("un échec n'interrompt pas les copies suivantes", async () => {
    sync.syncCatalog.mockRejectedValueOnce(new Error("réseau coupé en route"));
    renderHook(() => useCatalogSync(true));
    await flush();

    await vi.advanceTimersByTimeAsync(CATALOG_REFRESH_MS);

    expect(sync.syncCatalog).toHaveBeenCalledTimes(2);
  });

  it("ne lance pas deux copies en même temps", async () => {
    let finish: (value: { products: number }) => void = () => undefined;
    sync.syncCatalog.mockImplementation(
      () => new Promise((resolve) => (finish = resolve)),
    );
    renderHook(() => useCatalogSync(true));
    await flush();

    await vi.advanceTimersByTimeAsync(CATALOG_REFRESH_MS);
    expect(sync.syncCatalog).toHaveBeenCalledTimes(1);

    finish({ products: 1 });
    await flush();
    await vi.advanceTimersByTimeAsync(CATALOG_REFRESH_MS);
    expect(sync.syncCatalog).toHaveBeenCalledTimes(2);
  });

  it("demande au navigateur de ne pas effacer les données de l'appareil (SYN-09)", async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal("navigator", { ...navigator, onLine: true, storage: { persist } });

    renderHook(() => useCatalogSync(true));
    await flush();

    expect(persist).toHaveBeenCalled();
  });

  it("s'arrête au démontage", async () => {
    const view = renderHook(() => useCatalogSync(true));
    await flush();
    view.unmount();

    await vi.advanceTimersByTimeAsync(CATALOG_REFRESH_MS * 3);

    expect(sync.syncCatalog).toHaveBeenCalledTimes(1);
  });
});
