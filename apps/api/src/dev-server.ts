import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { describeWorkspace } from "./descriptor.js";

export interface ApiDevServerConfig {
  host: string;
  port: number;
}

export interface ApiDevRouteRequest {
  method: string;
  url: string;
}

export interface ApiDevRouteResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const DEFAULT_API_DEV_HOST = "127.0.0.1";
const DEFAULT_API_DEV_PORT = 4310;
const LOCALHOST_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export function assertLocalApiDevHost(host: string): string {
  const normalized = host.trim().toLowerCase();
  if (!LOCALHOST_HOSTS.has(normalized)) {
    throw new Error(`API dev server only supports localhost hosts; received ${host}`);
  }
  return normalized;
}

export function resolveApiDevServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): ApiDevServerConfig {
  const host = assertLocalApiDevHost(env.KHANECT_API_HOST ?? env.API_HOST ?? DEFAULT_API_DEV_HOST);
  const port = Number.parseInt(
    env.KHANECT_API_PORT ?? env.API_PORT ?? String(DEFAULT_API_DEV_PORT),
    10,
  );

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(
      `API dev server port must be an integer from 1 to 65535; received ${String(env.KHANECT_API_PORT ?? env.API_PORT)}`,
    );
  }

  return { host, port };
}

export function handleApiDevRequest(request: ApiDevRouteRequest): ApiDevRouteResponse {
  if (request.method !== "GET") {
    return jsonResponse(405, { error: "method_not_allowed", allowedMethods: ["GET"] });
  }

  const path = new URL(request.url, "http://localhost").pathname;

  if (path === "/health") {
    return jsonResponse(200, {
      status: "ok",
      service: "@khanect/api",
      mockSafe: true,
      externalServicesRequired: false,
    });
  }

  if (path === "/api/descriptor") {
    return jsonResponse(200, describeWorkspace());
  }

  if (path === "/api/demo") {
    return jsonResponse(200, {
      descriptor: describeWorkspace(),
      routes: [
        { method: "GET", path: "/health", description: "Dev-server health check" },
        { method: "GET", path: "/api/descriptor", description: "Mock-safe API descriptor" },
        {
          method: "GET",
          path: "/api/demo",
          description: "Static demo payload for local development",
        },
      ],
      demoWorkspace: {
        id: "workspace_demo",
        name: "Khanect Demo Workspace",
        readiness: "ready_local",
      },
      safety: {
        localhostOnly: true,
        mockDataOnly: true,
        externalServicesRequired: false,
        credentialsRequired: false,
      },
    });
  }

  return jsonResponse(404, {
    error: "not_found",
    availableRoutes: ["/health", "/api/descriptor", "/api/demo"],
  });
}

export function createApiDevServer(): Server {
  return createServer((request: IncomingMessage, response: ServerResponse) => {
    const routeResponse = handleApiDevRequest({
      method: request.method ?? "GET",
      url: request.url ?? "/",
    });

    response.writeHead(routeResponse.statusCode, routeResponse.headers);
    response.end(routeResponse.body);
  });
}

export async function startApiDevServer(
  config: ApiDevServerConfig = resolveApiDevServerConfig(),
): Promise<Server> {
  const server = createApiDevServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, config.host, () => {
      server.off("error", reject);
      resolve();
    });
  });
  return server;
}

function jsonResponse(statusCode: number, payload: unknown): ApiDevRouteResponse {
  return {
    statusCode,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
    body: `${JSON.stringify(payload, null, 2)}\n`,
  };
}

if (import.meta.url === new URL(process.argv[1] ?? "", "file:").href) {
  const config = resolveApiDevServerConfig();
  const server = await startApiDevServer(config);
  console.log(`Khanect API dev server listening at http://${config.host}:${config.port}`);

  const stop = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
