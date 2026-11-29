import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts", "apps/api/src/**/*.test.ts"],
    globalSetup: ["apps/api/src/test-setup.ts"],
    testTimeout: 20_000,
  },
});
