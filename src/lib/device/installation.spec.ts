// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { getInstallationId, resetInstallationCache } from "./installation";

const KEY = "boutik.installation";

async function wipeIndexedDb(): Promise<void> {
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase("boutik-installation");
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}

describe("getInstallationId", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await wipeIndexedDb();
    resetInstallationCache();
  });

  it("en crée un à la première ouverture, au bon format", async () => {
    const id = await getInstallationId();
    expect(id).toMatch(/^[A-Za-z0-9-]{16,64}$/);
    expect(window.localStorage.getItem(KEY)).toBe(id);
  });

  it("rend toujours le même, d'un appel à l'autre et d'un chargement à l'autre", async () => {
    const first = await getInstallationId();
    expect(await getInstallationId()).toBe(first);
    resetInstallationCache();
    expect(await getInstallationId()).toBe(first);
  });

  it("le retrouve dans IndexedDB si localStorage est vidé, et le remet", async () => {
    const first = await getInstallationId();
    window.localStorage.clear();
    resetInstallationCache();
    expect(await getInstallationId()).toBe(first);
    expect(window.localStorage.getItem(KEY)).toBe(first);
  });

  it("le retrouve dans localStorage si IndexedDB est vidé", async () => {
    const first = await getInstallationId();
    await wipeIndexedDb();
    resetInstallationCache();
    expect(await getInstallationId()).toBe(first);
  });

  it("ignore une valeur abîmée et en refait une", async () => {
    window.localStorage.setItem(KEY, "x");
    const id = await getInstallationId();
    expect(id).not.toBe("x");
    expect(id).toMatch(/^[A-Za-z0-9-]{16,64}$/);
  });
});
