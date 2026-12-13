import { describe, test, expect } from "vitest";
import { editionMetadata } from "../editionMetadata.js";

const edition = (overrides = {}) => ({
  date: "2026-12-11",
  points: [{ text: "O Parlamento aprovou o Orçamento do Estado para 2027.", url: null, outlet: null }],
  content: "",
  indexable: true,
  ...overrides,
});

describe("editionMetadata", () => {
  test("titles the page with the full pt-PT date and points the canonical at the edition", () => {
    const meta = editionMetadata(edition());
    expect(meta.title).toBe("Resumo do Dia — sexta-feira, 11 de dezembro de 2026 · Notícias PT");
    expect(meta.description).toBe("O Parlamento aprovou o Orçamento do Estado para 2027.");
    expect(meta.alternates.canonical).toBe("/arquivo/2026-12-11");
    expect(meta.openGraph).toMatchObject({ type: "article", url: "https://noticias-pt.me/arquivo/2026-12-11" });
  });

  test("an indexable edition sets no robots rule", () => {
    expect(editionMetadata(edition()).robots).toBeUndefined();
  });

  test("an edition without numbers is kept out of Google but its links are followed", () => {
    expect(editionMetadata(edition({ indexable: false })).robots).toEqual({ index: false, follow: true });
  });

  test("a long first point is cut at a word boundary under 155 characters", () => {
    const long = "Palavra ".repeat(40).trim(); // 319 characters
    const { description } = editionMetadata(edition({ points: [{ text: long, url: null, outlet: null }] }));
    expect(description.length).toBeLessThanOrEqual(155);
    expect(description.endsWith("…")).toBe(true);
    expect(description).not.toMatch(/\s…$/);
    expect(long.startsWith(description.slice(0, -1))).toBe(true);
  });

  test("falls back to the summary text when there are no points", () => {
    const meta = editionMetadata(edition({ points: [], content: "Resumo antigo. Segunda frase." }));
    expect(meta.description).toBe("Resumo antigo.");
  });

  test("an unknown edition gets the plain arquivo title", () => {
    expect(editionMetadata(null)).toEqual({ title: "Arquivo — Notícias PT" });
  });
});
