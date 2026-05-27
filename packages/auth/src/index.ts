import type { AuditLog, JsonObject, KhanectId, User } from "@khanect/shared";
import { buildAuditLog, redactJsonValue, type AuditLogInput } from "@khanect/shared";

export type AuthErrorCode = "AUTH_REQUIRED" | "FORBIDDEN" | "INTERNAL_ERROR";

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly status: 401 | 403;
  readonly auditMetadata: JsonObject;

  constructor(
    code: AuthErrorCode,
    message: string,
    status: 401 | 403,
    auditMetadata: JsonObject = {},
  ) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.status = status;
    this.auditMetadata = auditMetadata;
  }
}

export interface MockSession {
  tokenId: string;
  userId: KhanectId<"user">;
  email: string;
  status: User["status"];
  issuedAt: string;
  expiresAt: string;
  authMethod: "mock_bearer";
  scopes: readonly string[];
}

export interface TenantContext {
  ownerUserId: KhanectId<"user">;
  workspaceId?: string | null;
  projectId?: KhanectId<"project"> | null;
  session: MockSession;
  requestId: string;
}

export interface OwnedResource {
  owner_user_id: KhanectId<"user">;
  project_id?: KhanectId<"project"> | null;
  workspace_id?: string | null;
}

export interface AuthenticatedRequestLike {
  headers?: Record<string, string | string[] | undefined>;
  requestId?: string;
  now?: Date;
}

export interface MockSessionOptions {
  now?: Date;
  ttlMs?: number;
  users?: Record<string, Partial<User> & { id: KhanectId<"user">; email: string }>;
}

const DEFAULT_TTL_MS = 60 * 60 * 1000;

export function parseMockBearerSession(
  header: string | undefined,
  options: MockSessionOptions = {},
): MockSession {
  if (!header)
    throw new AuthError("AUTH_REQUIRED", "Authentication required.", 401, {
      reason: "missing_authorization",
    });
  const match = /^Bearer\s+mock_([a-zA-Z0-9_-]+)(?:\.exp_(\d+))?$/.exec(header.trim());
  if (!match)
    throw new AuthError("AUTH_REQUIRED", "Authentication required.", 401, {
      reason: "invalid_authorization_scheme",
    });

  const subject = match[1];
  const expiresAtMs = match[2];
  if (!subject)
    throw new AuthError("AUTH_REQUIRED", "Authentication required.", 401, {
      reason: "invalid_authorization_subject",
    });
  const now = options.now ?? new Date();
  const expiresAt = expiresAtMs
    ? new Date(Number(expiresAtMs))
    : new Date(now.getTime() + (options.ttlMs ?? DEFAULT_TTL_MS));
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) {
    throw new AuthError("AUTH_REQUIRED", "Authentication required.", 401, {
      reason: "expired_session",
    });
  }

  const userOverride = options.users?.[subject];
  const userId = userOverride?.id ?? (`usr_${subject}` as KhanectId<"user">);
  const status = userOverride?.status ?? "active";
  if (status !== "active")
    throw new AuthError("FORBIDDEN", "User is not allowed.", 403, {
      reason: "inactive_user",
      user_id: userId,
    });

  return {
    tokenId: `mock_${subject}`,
    userId,
    email: userOverride?.email ?? `${subject}@mock.khanect.local`,
    status,
    issuedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    authMethod: "mock_bearer",
    scopes: Object.freeze(["api:read", "api:write", "audit:write"]),
  };
}

export function authenticateRequest(
  request: AuthenticatedRequestLike,
  options: MockSessionOptions = {},
): TenantContext {
  const authorization = firstHeader(request.headers, "authorization");
  const parseOptions: MockSessionOptions = { ...options };
  const effectiveNow = request.now ?? options.now;
  if (effectiveNow) parseOptions.now = effectiveNow;
  const session = parseMockBearerSession(authorization, parseOptions);
  return {
    ownerUserId: session.userId,
    workspaceId: null,
    projectId: null,
    session,
    requestId: request.requestId ?? "req_mock",
  };
}

export function assertTenantAccess(
  context: TenantContext,
  resource: OwnedResource,
  action = "access",
): void {
  if (resource.owner_user_id !== context.ownerUserId) {
    throw new AuthError("FORBIDDEN", "Access denied.", 403, {
      reason: "cross_tenant_denied",
      action,
      actor_user_id: context.ownerUserId,
      resource_owner_user_id: resource.owner_user_id,
      project_id: resource.project_id ?? null,
    });
  }
  if (
    resource.workspace_id &&
    context.workspaceId &&
    resource.workspace_id !== context.workspaceId
  ) {
    throw new AuthError("FORBIDDEN", "Access denied.", 403, {
      reason: "workspace_denied",
      action,
      workspace_id: resource.workspace_id,
    });
  }
}

export function canAccessTenantResource(context: TenantContext, resource: OwnedResource): boolean {
  try {
    assertTenantAccess(context, resource);
    return true;
  } catch (error) {
    if (error instanceof AuthError) return false;
    throw error;
  }
}

export function auditAuthEvent(
  context: TenantContext | null,
  input: Omit<AuditLogInput, "actorUserId" | "requestId">,
): AuditLog {
  return buildAuditLog({
    ...input,
    actorUserId: context?.ownerUserId ?? null,
    requestId: context?.requestId ?? null,
    metadata: redactJsonValue(input.metadata ?? {}) as JsonObject,
  });
}

export function toAuthErrorResponse(error: unknown): {
  status: number;
  body: { error: { code: AuthErrorCode; message: string; metadata: JsonObject } };
} {
  if (error instanceof AuthError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          metadata: redactJsonValue(error.auditMetadata) as JsonObject,
        },
      },
    };
  }
  return {
    status: 500,
    body: { error: { code: "INTERNAL_ERROR", message: "Unexpected auth failure.", metadata: {} } },
  };
}

function firstHeader(
  headers: AuthenticatedRequestLike["headers"],
  key: string,
): string | undefined {
  if (!headers) return undefined;
  const match = Object.entries(headers).find(
    ([header]) => header.toLowerCase() === key.toLowerCase(),
  );
  const value = match?.[1];
  return Array.isArray(value) ? value[0] : value;
}
