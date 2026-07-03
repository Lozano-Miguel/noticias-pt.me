import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";

describe("db module", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    // Clear the module cache before each test
    vi.resetModules();
  });

  afterEach(() => {
    // Restore the original value
    if (originalDatabaseUrl) {
      process.env.DATABASE_URL = originalDatabaseUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
  });

  test("throws an error if DATABASE_URL is not set", async () => {
    // Clear the environment variable
    delete process.env.DATABASE_URL;

    // Attempt to import the module and expect it to throw
    await expect(async () => {
      await import("../db.ts");
    }).rejects.toThrow("Missing required environment variable: DATABASE_URL");
  });

  test("does not throw when DATABASE_URL is set", async () => {
    // Set a valid-looking DATABASE_URL
    process.env.DATABASE_URL =
      "postgres://user:password@localhost:5432/testdb";

    // This should not throw during import
    // Note: it may fail when trying to actually connect, but that's not part of this test
    let moduleImported = false;
    try {
      await import("../db.ts");
      moduleImported = true;
    } catch (error: any) {
      // Check if the error is about connection, not about missing DATABASE_URL
      if (
        error.message &&
        error.message.includes("Missing required environment variable")
      ) {
        throw error; // Re-throw if it's the DATABASE_URL error
      }
    }

    // The module should have been imported without throwing the env var error
    expect(moduleImported).toBe(true);
  });
});
