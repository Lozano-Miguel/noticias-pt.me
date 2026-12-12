import { describe, test, expect } from "vitest";
import {
  isValidEditionDate,
  editionDateLabels,
  firstSentence,
  formatCount,
} from "../arquivoFormat.js";

describe("isValidEditionDate", () => {
  test("accepts a real YYYY-MM-DD date", () => {
    expect(isValidEditionDate("2026-12-11")).toBe(true);
    expect(isValidEditionDate("2028-02-29")).toBe(true); // leap day
  });

  test("rejects impossible dates, other shapes and non-strings", () => {
    for (const bad of ["2026-02-30", "2027-02-29", "2026-7-6", "abc", "", null, undefined, "2026-12-11x", 20261211]) {
      expect(isValidEditionDate(bad)).toBe(false);
    }
  });
});

describe("editionDateLabels", () => {
  test("gives every pt-PT label the pages need for a Friday in December", () => {
    expect(editionDateLabels("2026-12-11")).toEqual({
      weekdayLong: "Sexta-feira",
      weekdayShort: "sex",
      day: 11,
      monthLong: "dezembro",
      monthShort: "dez",
      year: 2026,
      monthKey: "2026-12",
      monthHeading: "Dezembro de 2026",
      title: "Sexta-feira, 11 de dezembro",
      short: "11 dez",
      full: "sexta-feira, 11 de dezembro de 2026",
    });
  });

  test("keeps accents in short weekdays and handles weekend days", () => {
    expect(editionDateLabels("2026-12-12").weekdayShort).toBe("sáb");
    expect(editionDateLabels("2026-12-12").weekdayLong).toBe("Sábado");
    expect(editionDateLabels("2026-12-07").weekdayLong).toBe("Segunda-feira");
  });

  test("never shifts the day, even for a date that crosses midnight in UTC+1", () => {
    // 2026-03-29 is the DST change day in Lisbon; the label must still say 29.
    expect(editionDateLabels("2026-03-29").day).toBe(29);
    expect(editionDateLabels("2026-07-06").monthShort).toBe("jul");
  });
});

describe("firstSentence", () => {
  test("cuts at the first sentence end followed by a space", () => {
    expect(firstSentence("O IPMA emitiu aviso. Chove muito.")).toBe("O IPMA emitiu aviso.");
    expect(firstSentence("Quem ganhou? O Benfica.")).toBe("Quem ganhou?");
  });

  test("does not cut inside numbers and returns the whole text when there is no end", () => {
    expect(firstSentence("Subiu 2.5% em novembro")).toBe("Subiu 2.5% em novembro");
    expect(firstSentence("  Só uma frase.  ")).toBe("Só uma frase.");
  });
});

describe("formatCount", () => {
  test("groups thousands the pt-PT way", () => {
    expect(formatCount(18494).replace(/\s/g, " ")).toBe("18 494"); // pt-PT uses U+202F
    expect(formatCount(8905)).toBe("8905"); // pt-PT doesn't group 4-digit numbers
  });
});
