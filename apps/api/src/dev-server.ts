import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { describeWorkspace } from "./descriptor.js";
import { createKhanectResourceApi, type ApiMethod, type ApiResponse } from "./resources.js";

export interface ApiDevServerConfig {
  host: string;
  port: number;
}

export interface ApiDevRouteRequest {
  method: string;
  url: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface ApiDevRouteResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const DEFAULT_API_DEV_HOST = "127.0.0.1";
const DEFAULT_API_DEV_PORT = 4310;
const LOCALHOST_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const RESOURCE_API_PREFIX = "/api/resources";
const LOCAL_WEB_ORIGIN = "http://localhost:5173";
const MAX_REQUEST_BODY_BYTES = 1024 * 1024;
const BODY_TOO_LARGE = Symbol("body_too_large");
const BODY_READ_FAILED = Symbol("body_read_failed");
const resourceApi = createKhanectResourceApi({ enableLocalMockWorkerEndpoint: true });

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

export async function handleApiDevRequest(
  request: ApiDevRouteRequest,
): Promise<ApiDevRouteResponse> {
  const parsedUrl = new URL(request.url, "http://localhost");
  const path = parsedUrl.pathname;

  if (path === RESOURCE_API_PREFIX || path.startsWith(`${RESOURCE_API_PREFIX}/`)) {
    const origin = request.headers?.origin;
    if (origin && origin !== LOCAL_WEB_ORIGIN) return originNotAllowedResponse();
    if (request.method === "OPTIONS") return preflightResponse();
    if (!isResourceMethod(request.method)) return resourceMethodNotAllowedResponse();
    if (
      request.body !== undefined &&
      isMutationMethod(request.method) &&
      !isJsonContentType(request.headers?.["content-type"])
    ) {
      return unsupportedMediaTypeResponse();
    }

    return resourceApiResponse(
      await resourceApi.handle({
        method: request.method,
        path: path.slice(RESOURCE_API_PREFIX.length) || "/",
        body: request.body,
        query: Object.fromEntries(parsedUrl.searchParams.entries()),
        headers: request.headers ?? { authorization: "Bearer mock_alice" },
        requestId: "req_api_dev",
        now: new Date(),
      }),
    );
  }

  if (request.method !== "GET") {
    return methodNotAllowedResponse(["GET"]);
  }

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
  return createServer(async (request: IncomingMessage, response: ServerResponse) => {
    try {
      const method = request.method ?? "GET";
      const url = request.url ?? "/";
      const headers = readHeaders(request);
      const earlyResponse = incomingResourceRequestRejection(method, url, headers);
      if (earlyResponse) {
        request.resume();
        writeRouteResponse(response, earlyResponse);
        return;
      }

      const body = await readJsonBody(request);
      const routeResponse =
        body === BODY_TOO_LARGE
          ? payloadTooLargeResponse()
          : body === BODY_READ_FAILED
            ? badRequestResponse()
            : await handleApiDevRequest({ method, url, body, headers });

      writeRouteResponse(response, routeResponse);
    } catch {
      writeRouteResponse(response, badRequestResponse());
    }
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

function isResourceMethod(method: string): method is ApiMethod {
  return method === "GET" || method === "POST" || method === "PATCH" || method === "DELETE";
}

function isMutationMethod(method: ApiMethod): method is "POST" | "PATCH" {
  return method === "POST" || method === "PATCH";
}

function isJsonContentType(value: string | undefined): boolean {
  return value?.split(";", 1)[0]?.trim().toLowerCase() === "application/json";
}

function resourceMethodNotAllowedResponse(): ApiDevRouteResponse {
  return methodNotAllowedResponse(["GET", "POST", "PATCH", "DELETE", "OPTIONS"]);
}

function originNotAllowedResponse(): ApiDevRouteResponse {
  return jsonResponse(403, { error: "origin_not_allowed" });
}

function unsupportedMediaTypeResponse(): ApiDevRouteResponse {
  return jsonResponse(415, { error: "content_type_required", required: "application/json" });
}

function payloadTooLargeResponse(): ApiDevRouteResponse {
  return jsonResponse(413, { error: "payload_too_large", maxBytes: MAX_REQUEST_BODY_BYTES });
}

function badRequestResponse(): ApiDevRouteResponse {
  return jsonResponse(400, { error: "request_body_unreadable" });
}

function writeRouteResponse(response: ServerResponse, routeResponse: ApiDevRouteResponse): void {
  if (response.writableEnded || response.destroyed) return;
  response.writeHead(routeResponse.statusCode, routeResponse.headers);
  response.end(routeResponse.body);
}

function incomingResourceRequestRejection(
  method: string,
  requestUrl: string,
  headers: Record<string, string>,
): ApiDevRouteResponse | undefined {
  const path = new URL(requestUrl, "http://localhost").pathname;
  if (path !== RESOURCE_API_PREFIX && !path.startsWith(`${RESOURCE_API_PREFIX}/`)) return undefined;
  if (headers.origin && headers.origin !== LOCAL_WEB_ORIGIN) return originNotAllowedResponse();
  if (
    isResourceMethod(method) &&
    isMutationMethod(method) &&
    hasIncomingBody(headers) &&
    !isJsonContentType(headers["content-type"])
  ) {
    return unsupportedMediaTypeResponse();
  }
  return undefined;
}

function hasIncomingBody(headers: Record<string, string>): boolean {
  const contentLength = Number.parseInt(headers["content-length"] ?? "0", 10);
  return contentLength > 0 || Boolean(headers["transfer-encoding"]);
}

function methodNotAllowedResponse(allowedMethods: string[]): ApiDevRouteResponse {
  return jsonResponse(
    405,
    { error: "method_not_allowed", allowedMethods },
    { allow: allowedMethods.join(", ") },
  );
}

function resourceApiResponse(response: ApiResponse): ApiDevRouteResponse {
  return jsonResponse(response.status, response.body, response.headers);
}

function preflightResponse(): ApiDevRouteResponse {
  return {
    statusCode: 204,
    headers: corsHeaders({
      "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
      "access-control-allow-headers": "authorization,content-type,idempotency-key",
      "access-control-max-age": "600",
    }),
    body: "",
  };
}

function jsonResponse(
  statusCode: number,
  payload: unknown,
  headers: Record<string, string> = {},
): ApiDevRouteResponse {
  return {
    statusCode,
    headers: corsHeaders({
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    }),
    body: `${JSON.stringify(payload, null, 2)}\n`,
  };
}

function corsHeaders(headers: Record<string, string>): Record<string, string> {
  return {
    "access-control-allow-origin": LOCAL_WEB_ORIGIN,
    "access-control-allow-credentials": "false",
    ...headers,
  };
}

async function readJsonBody(
  request: IncomingMessage,
): Promise<unknown | typeof BODY_TOO_LARGE | typeof BODY_READ_FAILED> {
  if (request.method === "GET" || request.method === "HEAD") return undefined;

  const chunks: Buffer[] = [];
  let size = 0;
  let tooLarge = false;
  try {
    for await (const chunk of request) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > MAX_REQUEST_BODY_BYTES) {
        tooLarge = true;
        continue;
      }
      chunks.push(buffer);
    }
  } catch {
    return BODY_READ_FAILED;
  }
  if (tooLarge) return BODY_TOO_LARGE;
  if (chunks.length === 0) return undefined;

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return undefined;

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

function readHeaders(request: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(request.headers)) {
    if (typeof value === "string") headers[key] = value;
  }
  if (!headers.authorization) headers.authorization = "Bearer mock_alice";
  return headers;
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
