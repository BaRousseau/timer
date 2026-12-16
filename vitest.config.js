import { defineConfig } from "vitest/config";

// Separate from vite.config.js: unit tests need neither the PWA plugin nor root "src".
export default defineConfig({
  test: { include: ["tests/unit/**/*.test.js"] },
});
