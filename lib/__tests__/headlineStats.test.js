import { describe, test, expect } from "vitest";
import { extractNames } from "../headlineStats.js";

describe("extractNames", () => {
  test("counts a name that starts a title when it also appears mid-title elsewhere", () => {
    expect(extractNames(["Montenegro anuncia plano", "Reunião com Montenegro adiada"])).toEqual([
      { name: "Montenegro", count: 2 },
    ]);
  });

  test("does not count an ordinary first word", () => {
    expect(extractNames(["Chuva forte em Lisboa"])).toEqual([{ name: "Lisboa", count: 1 }]);
  });

  test("counts acronyms even at the start of a title", () => {
    expect(extractNames(["PSD propõe greve no SNS"])).toEqual([
      { name: "PSD", count: 1 },
      { name: "SNS", count: 1 },
    ]);
  });

  test("treats the word after a colon like a first word and drops stoplisted words", () => {
    expect(extractNames(["Vídeo: Portugal vence em Paris"])).toEqual([{ name: "Paris", count: 1 }]);
  });

  test("strips surrounding punctuation and quotes", () => {
    expect(extractNames(["Marcelo diz «Não» a Ventura, outra vez"])).toEqual([{ name: "Ventura", count: 1 }]);
  });

  test("counts a name once per title", () => {
    expect(extractNames(["Benfica e Benfica"])).toEqual([{ name: "Benfica", count: 1 }]);
  });

  test("keeps accents and sorts by count, then alphabetically", () => {
    expect(extractNames(["A Orçamento B", "C Orçamento D", "E Ávila F", "G Braga H"]).map((n) => n.name)).toEqual([
      "Orçamento",
      "Ávila",
      "Braga",
    ]);
  });

  test("returns at most `limit` names", () => {
    const letters = (i) => String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
    const titles = Array.from({ length: 60 }, (_, i) => `x Nome${letters(i)} y`); // "Nomeaa", "Nomeab", …
    expect(extractNames(titles)).toHaveLength(50);
    expect(extractNames(titles, 5)).toHaveLength(5);
  });

  test("ignores empty or missing titles", () => {
    expect(extractNames(["", null, undefined, "Greve em Coimbra"])).toEqual([{ name: "Coimbra", count: 1 }]);
  });
});
