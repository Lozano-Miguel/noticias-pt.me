import { describe, test, expect, vi, beforeEach } from "vitest";
import { fetchArticles, runArticleFetchEffect } from "../ArticleFeed.jsx";

// A fetch mock that never settles until the test explicitly resolves/rejects
// the pending request, so overlapping-request races can be simulated
// deterministically. Also honours AbortSignal like the real fetch does.
function makeControllableFetch() {
  const pending = [];
  const fetchMock = vi.fn((url, options = {}) => {
    const { signal } = options;
    return new Promise((resolve, reject) => {
      pending.push({ url, resolve, reject });
      if (signal) {
        signal.addEventListener("abort", () => {
          const err = new Error("The operation was aborted");
          err.name = "AbortError";
          reject(err);
        });
      }
    });
  });
  return { fetchMock, pending };
}

describe("ArticleFeed fetchArticles abort handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("does not touch state when the request is aborted", async () => {
    const { fetchMock } = makeControllableFetch();
    global.fetch = fetchMock;
    const setArticlesState = vi.fn();
    const setLoading = vi.fn();

    const controller = new AbortController();
    const promise = fetchArticles({
      activeCategories: [],
      activeSources: [],
      searchQuery: "",
      setArticlesState,
      setLoading,
      signal: controller.signal,
    });

    controller.abort();
    await promise;

    // setLoading(true) still fires at the start of the request, but the
    // aborted request must not overwrite state or flip loading back off
    // (a newer, non-aborted request owns that responsibility).
    expect(setLoading).toHaveBeenCalledWith(true);
    expect(setLoading).not.toHaveBeenCalledWith(false);
    expect(setArticlesState).not.toHaveBeenCalled();
  });

  test("aborting a superseded request prevents it from clobbering the latest one", async () => {
    const { fetchMock, pending } = makeControllableFetch();
    global.fetch = fetchMock;
    const setArticlesState = vi.fn();
    const setLoading = vi.fn();

    // Request A (e.g. user clicks category chip "País")
    const controllerA = new AbortController();
    const promiseA = fetchArticles({
      activeCategories: ["País"],
      activeSources: [],
      searchQuery: "",
      setArticlesState,
      setLoading,
      signal: controllerA.signal,
    });

    // User quickly clicks chip "Economia" before A resolves; the effect
    // cleanup aborts A before starting B.
    controllerA.abort();

    const controllerB = new AbortController();
    const promiseB = fetchArticles({
      activeCategories: ["Economia"],
      activeSources: [],
      searchQuery: "",
      setArticlesState,
      setLoading,
      signal: controllerB.signal,
    });

    const bArticles = [{ url: "https://example.com/economia" }];
    // B resolves first...
    pending[1].resolve({ ok: true, json: async () => bArticles });
    // ...and A's underlying network response arrives late, after B. Because
    // A was aborted, this must never reach setArticlesState.
    const aArticles = [{ url: "https://example.com/pais" }];
    pending[0].resolve({ ok: true, json: async () => aArticles });

    await Promise.all([promiseA, promiseB]);

    expect(setArticlesState).toHaveBeenCalledTimes(1);
    expect(setArticlesState).toHaveBeenCalledWith(bArticles);
  });
});

describe("ArticleFeed runArticleFetchEffect mount/filter behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("skips the fetch on the initial mount run", () => {
    global.fetch = vi.fn();
    const isFirstRunRef = { current: true };
    const setArticlesState = vi.fn();
    const setLoading = vi.fn();
    const setPage = vi.fn();

    const cleanup = runArticleFetchEffect({
      isFirstRunRef,
      activeCategories: [],
      activeSources: [],
      searchQuery: "",
      setArticlesState,
      setLoading,
      setPage,
    });

    expect(global.fetch).not.toHaveBeenCalled();
    expect(setPage).not.toHaveBeenCalled();
    expect(setLoading).not.toHaveBeenCalled();
    expect(isFirstRunRef.current).toBe(false);
    // The mount-run cleanup must be a callable no-op.
    expect(() => cleanup()).not.toThrow();
  });

  test("fetches normally on subsequent filter changes after the mount run", () => {
    const { fetchMock } = makeControllableFetch();
    global.fetch = fetchMock;
    const isFirstRunRef = { current: true };
    const setArticlesState = vi.fn();
    const setLoading = vi.fn();
    const setPage = vi.fn();

    // First run: mount, no fetch.
    runArticleFetchEffect({
      isFirstRunRef,
      activeCategories: [],
      activeSources: [],
      searchQuery: "",
      setArticlesState,
      setLoading,
      setPage,
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // Second run: user changed a filter.
    runArticleFetchEffect({
      isFirstRunRef,
      activeCategories: ["Desporto"],
      activeSources: [],
      searchQuery: "",
      setArticlesState,
      setLoading,
      setPage,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(setPage).toHaveBeenCalledWith(1);
  });

  test("aborts the in-flight request when the effect re-runs before it resolves", async () => {
    const { fetchMock, pending } = makeControllableFetch();
    global.fetch = fetchMock;
    const isFirstRunRef = { current: false }; // already past mount
    const setArticlesState = vi.fn();
    const setLoading = vi.fn();
    const setPage = vi.fn();

    const cleanupA = runArticleFetchEffect({
      isFirstRunRef,
      activeCategories: ["País"],
      activeSources: [],
      searchQuery: "",
      setArticlesState,
      setLoading,
      setPage,
    });

    // React runs the previous effect's cleanup before the next run.
    cleanupA();

    runArticleFetchEffect({
      isFirstRunRef,
      activeCategories: ["Economia"],
      activeSources: [],
      searchQuery: "",
      setArticlesState,
      setLoading,
      setPage,
    });

    const bArticles = [{ url: "https://example.com/economia" }];
    pending[1].resolve({ ok: true, json: async () => bArticles });
    const aArticles = [{ url: "https://example.com/pais" }];
    pending[0].resolve({ ok: true, json: async () => aArticles });

    // Flush pending microtasks so both fetchArticles calls settle.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(setArticlesState).toHaveBeenCalledTimes(1);
    expect(setArticlesState).toHaveBeenCalledWith(bArticles);
  });
});
