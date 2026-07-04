import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import sql from "../db.js";
import { parsePoints, getOrCreateSummary } from "../summarize.js";

describe("parsePoints", () => {
  test("parses a JSON string into an array", () => {
    const input = JSON.stringify([{ text: "a", url: null }]);
    expect(parsePoints(input)).toEqual([{ text: "a", url: null }]);
  });

  test("returns an array input unchanged", () => {
    const input = [{ text: "b", url: "https://example.com" }];
    expect(parsePoints(input)).toEqual(input);
  });

  test("returns an empty array for invalid JSON", () => {
    expect(parsePoints("not json")).toEqual([]);
  });

  test("returns an empty array for falsy input", () => {
    expect(parsePoints(null)).toEqual([]);
    expect(parsePoints(undefined)).toEqual([]);
    expect(parsePoints("")).toEqual([]);
  });
});

// Integration test against the real local Postgres (same setup as
// getOrCreateSummary.race.test.js), verifying that points are actually
// stored as jsonb via sql.json() and round-trip as a real array/object
// shape, not a JSON-encoded string.
describe("getOrCreateSummary points jsonb round-trip", () => {
  let fetchSpy;

  beforeEach(async () => {
    await sql`delete from summaries where created_at >= now() - interval '3 hours'`;
    await sql`delete from articles where url = 'https://example.com/jsonb-test-article'`;
    await sql`
      insert into articles (title, source, url, published_at)
      values ('Artigo de teste de jsonb', 'Test Source', 'https://example.com/jsonb-test-article', now())
    `;

    fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async () => ({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: "1. Primeiro ponto de teste.\n2. Segundo ponto.",
            },
          },
        ],
      }),
    }));
  });

  afterEach(async () => {
    fetchSpy.mockRestore();
    await sql`delete from summaries where created_at >= now() - interval '3 hours'`;
    await sql`delete from articles where url = 'https://example.com/jsonb-test-article'`;
  });

  test("stores points as real jsonb, not a stringified array", async () => {
    const jsonSpy = vi.spyOn(sql, "json");

    const result = await getOrCreateSummary();

    // Pins the actual line under test (summarize.js wraps the insert value
    // with sql.json(points)) so this test fails if that wrapper is removed,
    // not just when the jsonb round-trip happens to break.
    expect(jsonSpy).toHaveBeenCalledWith(result.points);
    jsonSpy.mockRestore();

    expect(Array.isArray(result.points)).toBe(true);
    expect(result.points.length).toBeGreaterThan(0);

    const rows = await sql`
      select * from summaries where created_at >= now() - interval '3 hours'
    `;
    expect(rows.length).toBe(1);

    // postgres.js decodes a jsonb column into a parsed JS value already, so
    // if sql.json() wasn't used on insert (or the column somehow held a
    // plain string) this would come back as a string instead of an array.
    expect(typeof rows[0].points).not.toBe("string");
    expect(Array.isArray(rows[0].points)).toBe(true);
    expect(rows[0].points[0]).toMatchObject({
      text: expect.any(String),
    });
    expect(rows[0].points).toEqual(result.points);
  });
});

// Integration test against the real local Postgres, verifying that a
// malformed/empty Groq payload produces a clear, explicit error instead of
// an unhandled TypeError from destructuring result.choices[0].message.content.
describe("getOrCreateSummary with a malformed Groq response", () => {
  let fetchSpy;

  beforeEach(async () => {
    await sql`delete from summaries where created_at >= now() - interval '3 hours'`;
    await sql`delete from articles where url = 'https://example.com/malformed-groq-test-article'`;
    await sql`
      insert into articles (title, source, url, published_at)
      values ('Artigo de teste de resposta inválida', 'Test Source', 'https://example.com/malformed-groq-test-article', now())
    `;
  });

  afterEach(async () => {
    fetchSpy.mockRestore();
    await sql`delete from summaries where created_at >= now() - interval '3 hours'`;
    await sql`delete from articles where url = 'https://example.com/malformed-groq-test-article'`;
  });

  test("empty choices array throws a clear, explicit error", async () => {
    fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async () => ({
      ok: true,
      json: async () => ({ choices: [] }),
    }));

    await expect(getOrCreateSummary()).rejects.toThrow(
      "Groq returned an empty response",
    );
  });

  test("completely empty payload throws a clear, explicit error", async () => {
    fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async () => ({
      ok: true,
      json: async () => ({}),
    }));

    await expect(getOrCreateSummary()).rejects.toThrow(
      "Groq returned an empty response",
    );
  });
});
