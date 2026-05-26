import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createWebShell, describeWorkspace, type WebShellViewModel } from './index.js';

export interface WebDevServerConfig {
  host: string;
  port: number;
}

export interface WebDevRouteRequest {
  method: string;
  url: string;
}

export interface WebDevRouteResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const DEFAULT_WEB_DEV_HOST = '127.0.0.1';
const DEFAULT_WEB_DEV_PORT = 4320;
const LOCALHOST_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

export function assertLocalWebDevHost(host: string): string {
  const normalized = host.trim().toLowerCase();
  if (!LOCALHOST_HOSTS.has(normalized)) {
    throw new Error(`Web dev server only supports localhost hosts; received ${host}`);
  }
  return normalized;
}

export function resolveWebDevServerConfig(env: NodeJS.ProcessEnv = process.env): WebDevServerConfig {
  const host = assertLocalWebDevHost(env.KHANECT_WEB_HOST ?? env.WEB_HOST ?? DEFAULT_WEB_DEV_HOST);
  const port = Number.parseInt(env.KHANECT_WEB_PORT ?? env.WEB_PORT ?? String(DEFAULT_WEB_DEV_PORT), 10);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Web dev server port must be an integer from 1 to 65535; received ${String(env.KHANECT_WEB_PORT ?? env.WEB_PORT)}`);
  }

  return { host, port };
}

export function handleWebDevRequest(request: WebDevRouteRequest): WebDevRouteResponse {
  if (request.method !== 'GET') {
    return jsonResponse(405, { error: 'method_not_allowed', allowedMethods: ['GET'] });
  }

  const path = new URL(request.url, 'http://localhost').pathname;

  if (path === '/health') {
    return jsonResponse(200, {
      status: 'ok',
      service: '@khanect/web',
      mockSafe: true,
      externalServicesRequired: false,
    });
  }

  if (path === '/dev-shell.json') {
    return jsonResponse(200, createWebShell());
  }

  if (path === '/' || path === '/dashboard') {
    return htmlResponse(200, renderLocalDashboardHtml(createWebShell()));
  }

  return jsonResponse(404, {
    error: 'not_found',
    availableRoutes: ['/', '/dashboard', '/dev-shell.json', '/health'],
  });
}

export function renderLocalDashboardHtml(shell: WebShellViewModel = createWebShell()): string {
  const descriptor = describeWorkspace();
  const routeLinks = shell.routes
    .map((route) => `<a href="${escapeHtml(route.href)}" aria-label="${escapeHtml(route.label)} route">${escapeHtml(route.icon)} ${escapeHtml(route.label)}</a>`)
    .join('');
  const metrics = shell.dashboard.metrics
    .map((metric) => `<li><strong>${escapeHtml(metric.value)}</strong><span>${escapeHtml(metric.label)}</span></li>`)
    .join('');
  const websiteCards = shell.dashboard.websiteCards
    .map((card) => `<article><h3>${escapeHtml(card.title)}</h3><p>${escapeHtml(card.description ?? '')}</p></article>`)
    .join('');
  const workflowCards = shell.dashboard.workflowCards
    .map((card) => `<article><h3>${escapeHtml(card.title)}</h3><p>${escapeHtml(card.description ?? '')}</p></article>`)
    .join('');
  const onboardingSteps = shell.onboarding.steps
    .map((step) => `<li data-status="${escapeHtml(step.status)}"><strong>${escapeHtml(step.title)}</strong><span>${escapeHtml(step.description)}</span></li>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Khanect Local Dev Dashboard</title>
  <style>
    :root { color-scheme: light; font-family: Inter, ui-sans-serif, system-ui, sans-serif; background: #f7f6ef; color: #1f241c; }
    body { margin: 0; padding: 2rem; }
    main { max-width: 1120px; margin: 0 auto; display: grid; gap: 1.5rem; }
    header, section { border: 1px solid #d9d5c5; border-radius: 18px; background: #fffdf6; padding: 1.25rem; box-shadow: 0 12px 28px rgba(31, 36, 28, 0.08); }
    nav { display: flex; flex-wrap: wrap; gap: .5rem; }
    nav a { color: #41521f; border: 1px solid #c7d7a1; border-radius: 999px; padding: .45rem .75rem; text-decoration: none; }
    ul.metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: .75rem; padding: 0; list-style: none; }
    ul.metrics li, article, ol li { border: 1px solid #e5e0cf; border-radius: 14px; padding: .8rem; background: #faf8ef; }
    strong { display: block; font-size: 1.1rem; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: .75rem; }
    .safe { color: #52671e; font-weight: 700; }
  </style>
</head>
<body>
  <main>
    <header>
      <p class="safe">${escapeHtml(shell.header.environmentLabel)} · ${descriptor.mockSafe ? 'mock safe' : 'not mock safe'}</p>
      <h1>${escapeHtml(shell.dashboard.title)}</h1>
      <p>${escapeHtml(shell.dashboard.subtitle)}</p>
      <nav>${routeLinks}</nav>
    </header>
    <section aria-labelledby="metrics-heading">
      <h2 id="metrics-heading">Local readiness metrics</h2>
      <ul class="metrics">${metrics}</ul>
    </section>
    <section aria-labelledby="workspace-heading">
      <h2 id="workspace-heading">${escapeHtml(shell.header.workspaceName)}</h2>
      <div class="cards">${websiteCards}${workflowCards}</div>
    </section>
    <section aria-labelledby="onboarding-heading">
      <h2 id="onboarding-heading">${escapeHtml(shell.onboarding.title)}</h2>
      <ol>${onboardingSteps}</ol>
      <p>JSON model available at <code>/dev-shell.json</code>; health check at <code>/health</code>.</p>
    </section>
  </main>
</body>
</html>`;
}

export function createWebDevServer(): Server {
  return createServer((request: IncomingMessage, response: ServerResponse) => {
    const routeResponse = handleWebDevRequest({
      method: request.method ?? 'GET',
      url: request.url ?? '/',
    });

    response.writeHead(routeResponse.statusCode, routeResponse.headers);
    response.end(routeResponse.body);
  });
}

export async function startWebDevServer(config: WebDevServerConfig = resolveWebDevServerConfig()): Promise<Server> {
  const server = createWebDevServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, () => {
      server.off('error', reject);
      resolve();
    });
  });
  return server;
}

function htmlResponse(statusCode: number, body: string): WebDevRouteResponse {
  return {
    statusCode,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    },
    body,
  };
}

function jsonResponse(statusCode: number, payload: unknown): WebDevRouteResponse {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: `${JSON.stringify(payload, null, 2)}\n`,
  };
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

if (import.meta.url === new URL(process.argv[1] ?? '', 'file:').href) {
  const config = resolveWebDevServerConfig();
  const server = await startWebDevServer(config);
  console.log(`Khanect web dev surface listening at http://${config.host}:${config.port}`);

  const stop = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
