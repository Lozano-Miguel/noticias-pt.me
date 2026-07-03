import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";

// Mock the db module
vi.mock("../db.js", () => {
  return {
    default: vi.fn(async () => {}),
  };
});

describe("fetchAndSaveEco", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("passes AbortSignal.timeout(10_000) to the fetch call", async () => {
    // Spy on AbortSignal.timeout to verify it's called with 10_000
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");

    // Mock fetch with a spy to capture the arguments
    const mockFetch = vi.fn(async () => ({
      json: async () => [],
    }));
    global.fetch = mockFetch;

    // Import after setting up mocks
    const fetchAndSaveEco = (await import("../fetchEco.js")).default;

    // Call the function
    await fetchAndSaveEco();

    // Verify AbortSignal.timeout was called with 10_000
    expect(timeoutSpy).toHaveBeenCalledWith(10_000);

    // Verify fetch was called with the timeout signal
    expect(mockFetch).toHaveBeenCalledWith(
      "https://eco.sapo.pt/wp-json/eco/v1/items",
      {
        signal: expect.any(AbortSignal),
      }
    );

    timeoutSpy.mockRestore();
  });

  test("catches abort errors when fetch times out", async () => {
    const abortError = new DOMException("The operation was aborted", "AbortError");

    // Mock fetch to reject with the abort signal
    global.fetch = vi.fn(() => Promise.reject(abortError));

    // Spy on console.error
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    // Import after setting up mocks
    const fetchAndSaveEco = (await import("../fetchEco.js")).default;

    // Call the function and wait for it to complete
    await fetchAndSaveEco();

    // Should have logged the error
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "fetchAndSaveEco error:",
      "The operation was aborted"
    );

    consoleErrorSpy.mockRestore();
  });

  test("completes without hanging when fetch never resolves with timeout signal", async () => {
    // Use fake timers to avoid real wall-clock waits
    vi.useFakeTimers();

    const abortError = new DOMException("The operation was aborted", "AbortError");

    // Create a controller to simulate the timeout behavior
    let timeoutSignal;
    const originalTimeout = AbortSignal.timeout;
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const controller = new AbortController();
      // Abort immediately when timers advance (simulating the timeout firing)
      setTimeout(() => controller.abort(), 0);
      return controller.signal;
    });

    // Mock fetch to simulate a hanging connection that respects abort signal
    global.fetch = vi.fn(
      (url, options) =>
        new Promise((resolve, reject) => {
          // If abort signal is provided, listen for abort event
          if (options?.signal) {
            options.signal.addEventListener("abort", () => {
              reject(abortError);
            });
          }
          // Never resolve, simulating a hang
        })
    );

    // Spy on console.error to check for timeout errors
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    // Import after setting up mocks
    const fetchAndSaveEco = (await import("../fetchEco.js")).default;

    // Start the function
    const resultPromise = fetchAndSaveEco();

    // Advance fake timers to trigger the mocked AbortSignal.timeout
    await vi.advanceTimersByTimeAsync(10_000);

    // Wait for the function to complete
    await resultPromise;

    // Function should have logged the abort error
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "fetchAndSaveEco error:",
      "The operation was aborted"
    );

    consoleErrorSpy.mockRestore();
  });
});
