import { defineConfig } from "vitest/config";

// Pure-logic tests only: node environment, localStorage is mocked in
// the storage tests. Keeps the suite light and fast.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
