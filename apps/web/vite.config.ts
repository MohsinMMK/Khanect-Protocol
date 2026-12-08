import path from "node:path";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite-plus";

import { createPreviewShell } from "./src/lib/preview-shell.ts";

function khanectPreviewRoutes(): Plugin {
  const route = (url: string | undefined) => new URL(url ?? "/", "http://localhost").pathname;
  const sendJson = (
    response: {
      statusCode?: number;
      setHeader: (name: string, value: string) => void;
      end: (body: string) => void;
    },
    statusCode: number,
    payload: unknown,
  ) => {
    response.statusCode = statusCode;
    response.setHeader("content-type", "application/json; charset=utf-8");
    response.setHeader("cache-control", "no-store");
    response.end(`${JSON.stringify(payload, null, 2)}\n`);
  };
  const middleware = (
    request: { url?: string },
    response: {
      statusCode?: number;
      setHeader: (name: string, value: string) => void;
      end: (body: string) => void;
    },
    next: () => void,
  ) => {
    const pathname = route(request.url);

    if (pathname === "/health") {
      sendJson(response, 200, {
        status: "ok",
        service: "@khanect/web",
        mockSafe: true,
        externalServicesRequired: false,
      });
      return;
    }

    if (pathname === "/dev-shell.json") {
      sendJson(response, 200, createPreviewShell());
      return;
    }

    next();
  };

  return {
    name: "khanect-preview-routes",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
  },
  plugins: [react(), tailwindcss(), khanectPreviewRoutes()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: path.resolve(__dirname, "../../dist/apps/web"),
    emptyOutDir: true,
  },
});
