import { describe, expect, it } from "vitest";
import { createWedgeDetector, type WedgeDetector } from "./wedge-detector";

/** Joue une suite de touches, une toutes les `gap` ms, et renvoie le dernier résultat. */
function type(
  detector: WedgeDetector,
  text: string,
  gap: number,
  start = 0,
): { code: string | null; end: number } {
  let at = start;
  let code: string | null = null;
  for (const key of text) {
    code = detector.push(key, at);
    at += gap;
  }
  return { code, end: at };
}

describe("createWedgeDetector", () => {
  it("reconnaît un scan : un code d'un trait, puis Entrée", () => {
    const detector = createWedgeDetector();
    const { end } = type(detector, "6001234567890", 10);

    expect(detector.push("Enter", end)).toBe("6001234567890");
  });

  it("un lecteur Bluetooth un peu plus lent (40 ms) passe aussi", () => {
    const detector = createWedgeDetector();
    const { end } = type(detector, "6001234567890", 40);

    expect(detector.push("Enter", end)).toBe("6001234567890");
  });

  it("une frappe humaine (150 ms entre les touches) n'est jamais un scan", () => {
    const detector = createWedgeDetector();
    const { end } = type(detector, "6001234567890", 150);

    expect(detector.push("Enter", end)).toBeNull();
  });

  it("une saisie rapide mais courte (moins de 4 caractères) n'est pas un scan", () => {
    const detector = createWedgeDetector();
    const { end } = type(detector, "123", 5);

    expect(detector.push("Enter", end)).toBeNull();
  });

  it("Entrée tapée longtemps après le dernier caractère n'est pas un scan", () => {
    const detector = createWedgeDetector();
    const { end } = type(detector, "6001234567890", 10);

    expect(detector.push("Enter", end + 500)).toBeNull();
  });

  it("repart de zéro quand une frappe lente précède le scan", () => {
    const detector = createWedgeDetector();
    type(detector, "ab", 200);
    const { end } = type(detector, "6001234567890", 10, 2000);

    expect(detector.push("Enter", end)).toBe("6001234567890");
  });

  it("les touches Maj, Tab ou flèches ne cassent pas un scan", () => {
    const detector = createWedgeDetector();
    detector.push("6", 0);
    detector.push("Shift", 5);
    detector.push("0", 10);
    detector.push("ArrowLeft", 15);
    detector.push("0", 20);
    detector.push("1", 30);

    expect(detector.push("Enter", 40)).toBe("6001");
  });

  it("peut enchaîner plusieurs scans, chacun indépendant", () => {
    const detector = createWedgeDetector();
    const first = type(detector, "6001111111111", 10);
    expect(detector.push("Enter", first.end)).toBe("6001111111111");

    const second = type(detector, "6002222222222", 10, first.end + 1000);
    expect(detector.push("Enter", second.end)).toBe("6002222222222");
  });

  it("Entrée seule ne donne rien, et reset oublie ce qui est en cours", () => {
    const detector = createWedgeDetector();
    expect(detector.push("Enter", 0)).toBeNull();

    type(detector, "60012345", 10);
    detector.reset();
    expect(detector.push("Enter", 100)).toBeNull();
  });

  it("accepte des seuils personnalisés", () => {
    const detector = createWedgeDetector({ maxGapMs: 200, minLength: 2 });
    const { end } = type(detector, "ab", 150);

    expect(detector.push("Enter", end)).toBe("ab");
  });
});
