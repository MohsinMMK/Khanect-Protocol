import path from "node:path";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://viteplus.dev/guide/monorepo
// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./apps/web/src"),
    },
  },
  build: {
    rollupOptions: {
      input: path.resolve(__dirname, "./apps/web/index.html"),
    },
  },
  fmt: {
    ignorePatterns: [
      "taskplane-tasks/**",
      "migration-plan/**",
      "research/**",
      "context-build/**",
      "progress.md",
    ],
  },
  lint: {
    ignorePatterns: [
      "taskplane-tasks/**",
      "migration-plan/**",
      "research/**",
      "context-build/**",
      "progress.md",
    ],
  },
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
    include: ["apps/**/*.test.ts", "packages/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
  },
});
