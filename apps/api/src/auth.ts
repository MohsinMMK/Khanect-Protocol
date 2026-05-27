import {
  AuthError,
  assertTenantAccess,
  authenticateRequest,
  auditAuthEvent,
  toAuthErrorResponse,
  type AuthenticatedRequestLike,
  type OwnedResource,
  type TenantContext,
} from "@khanect/auth";
import { InMemoryAuditSink, type AuditLog, type JsonObject } from "@khanect/shared";

export interface ApiAuthResult {
  context: TenantContext;
  audit: AuditLog;
}

export interface ProtectedResourceResult<TResource extends OwnedResource> extends ApiAuthResult {
  resource: TResource;
}

export const apiAuditSink = new InMemoryAuditSink();

export function requireApiAuth(request: AuthenticatedRequestLike): ApiAuthResult {
  const context = authenticateRequest(request);
  const audit = apiAuditSink.write(
    auditAuthEvent(context, {
      resourceType: "api_session",
      resourceId: context.ownerUserId,
      action: "auth.session.validated",
      severity: "info",
      metadata: { auth_method: context.session.authMethod, token: context.session.tokenId },
    }),
  );
  return { context, audit };
}

export function requireOwnedResource<TResource extends OwnedResource>(
  request: AuthenticatedRequestLike,
  resource: TResource,
  action: string,
): ProtectedResourceResult<TResource> {
  const { context } = requireApiAuth(request);
  try {
    assertTenantAccess(context, resource, action);
    const audit = apiAuditSink.write(
      auditAuthEvent(context, {
        resourceType: "tenant_resource",
        resourceId: resource.project_id ?? resource.owner_user_id,
        action,
        severity: "info",
        metadata: { outcome: "allowed", owner_user_id: resource.owner_user_id },
      }),
    );
    return { context, audit, resource };
  } catch (error) {
    if (error instanceof AuthError) {
      apiAuditSink.write(
        auditAuthEvent(context, {
          resourceType: "tenant_resource",
          resourceId: resource.project_id ?? resource.owner_user_id,
          action,
          severity: "warning",
          metadata: { outcome: "denied", ...error.auditMetadata },
        }),
      );
    }
    throw error;
  }
}

export function apiAuthErrorResponse(error: unknown): {
  status: number;
  body: { error: { code: string; message: string; metadata: JsonObject } };
} {
  return toAuthErrorResponse(error);
}
