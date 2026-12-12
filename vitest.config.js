import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./vitest.setup.js"],
    // .claude/ holds Claude Code worktrees: full copies of the repo whose
    // tests would otherwise run (and fail) alongside the real ones.
    exclude: [...configDefaults.exclude, ".claude/**"],
    // Several test files are integration tests against the same real
    // Postgres `summaries`/`articles` tables (see lib/__tests__/summarize.test.js,
    // getOrCreateSummary.race.test.js). Running test files in parallel lets
    // one file's inserts satisfy another file's "empty cache" assumption
    // mid-test, producing non-deterministic failures. Disabling file
    // parallelism serializes them so the shared DB state stays predictable.
    fileParallelism: false,
  },
});
