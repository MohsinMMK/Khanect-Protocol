/**
 * Mock-first hosted runtime isolation primitives.
 *
 * Implements the controls required for the `hosted_runtime_controls`
 * release audit gate. All real production isolation (separate process,
 * network namespace, secret manager, KMS, hardware attestation) remains
 * deferred; this module provides the surface area and proof-of-execution
 * tests that will bind to real production infrastructure in hosted mode.
 *
 * Source: NIST SP 800-53 Rev. 5 controls
 *   - SC-7  Boundary Protection
 *   - AC-4  Information Flow Enforcement
 *   - SC-28 Protection of Information at Rest
 *   - CP-2  Contingency Plan (kill switch + rollback)
 *   - AU-2  Auditable Events
 *
 * Source: Docker security best practices
 *   - https://docs.docker.com/engine/security/
 *   - https://docs.docker.com/engine/network/
 *
 * Source: OWASP SSRF Prevention (network policy enforcement)
 *   - https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
 */

import { randomUUID } from "node:crypto";
import { validateUrl, type UrlSafetyResult } from "@khanect/security";

export interface IssuedRequest {
  id: string;
  startedAt: string;
  completedAt?: string;
  toolName: string;
  callerId: string;
  outcome: "success" | "rejected_paused" | "rejected_policy" | "rejected_error";
  detail: string;
}

export interface KillSwitchEvent {
  id: string;
  at: string;
  actor: string;
  action: "pause" | "resume";
  reason: string;
  drillDurationMs?: number;
}

export interface SecretVersion {
  version: number;
  value: string;
  rotatedAt: string;
  actor: string;
}

export interface RollbackEvidence {
  operation: string;
  resource: string;
  fromVersion: number;
  toVersion: number;
  performedAt: string;
  performedBy: string;
  verifiedAt?: string;
}

export interface NetworkPolicyDecision {
  allowed: boolean;
  reason: string;
  decisionAt: string;
  target: string;
}

export interface HostedRuntimeSnapshot {
  status: "operational" | "paused";
  pauseReason: string | null;
  pausedAt: string | null;
  pausedBy: string | null;
  issuedRequestCount: number;
  rejectedWhilePaused: number;
  rejectedByPolicy: number;
  killSwitchEventCount: number;
  oldestPendingRollback: string | null;
  networkPolicyVersion: number;
}

export interface HostedRuntimeOptions {
  now?: () => Date;
  idGenerator?: () => string;
  networkPolicy?: NetworkPolicy;
  secretManager?: SecretManager;
}

/**
 * Network policy for egress from hosted MCP runtime. Uses the
 * @khanect/security URL safety validator to apply OWASP SSRF blocklists,
 * with an additional optional host allowlist for tenant-specific policy.
 */
export class NetworkPolicy {
  private readonly allowedHostnames: ReadonlySet<string>;
  private readonly now: () => Date;
  private version = 1;

  constructor(
    allowedHostnames: ReadonlySet<string> = new Set(),
    now: () => Date = () => new Date(),
  ) {
    this.allowedHostnames = allowedHostnames;
    this.now = now;
  }

  decide(target: string): NetworkPolicyDecision {
    const decision: NetworkPolicyDecision = {
      allowed: false,
      reason: "not yet evaluated",
      decisionAt: this.now().toISOString(),
      target,
    };
    if (this.allowedHostnames.size > 0) {
      let parsedHost: string;
      try {
        parsedHost = new URL(target).hostname.toLowerCase();
      } catch {
        decision.reason = "target is not a parseable URL";
        return decision;
      }
      if (!this.allowedHostnames.has(parsedHost)) {
        decision.reason = `host ${parsedHost} not in allowlist`;
        return decision;
      }
    }
    const result: UrlSafetyResult = validateUrl(target);
    if (!result.valid) {
      decision.reason = result.reason ?? "URL safety check failed";
      return decision;
    }
    decision.allowed = true;
    decision.reason = "passed URL safety and host allowlist";
    return decision;
  }

  addAllowedHostname(hostname: string): void {
    (this.allowedHostnames as Set<string>).add(hostname.toLowerCase());
    this.version += 1;
  }

  removeAllowedHostname(hostname: string): void {
    (this.allowedHostnames as Set<string>).delete(hostname.toLowerCase());
    this.version += 1;
  }

  getVersion(): number {
    return this.version;
  }
}

/**
 * In-memory mock secret manager with rotation history. Stand-in for
 * real KMS/secret-manager integration. Versions are retained so the
 * runtime can roll back to a known-good secret.
 *
 * In production: replace with Vault, AWS Secrets Manager, GCP Secret
 * Manager, or cloud KMS-backed secret store. The interface here is
 * the contract that any real implementation must satisfy.
 */
export class SecretManager {
  private readonly versions = new Map<string, SecretVersion[]>();
  private readonly now: () => Date;
  private readonly idGenerator: () => string;

  constructor(now: () => Date = () => new Date(), idGenerator: () => string = randomUUID) {
    this.now = now;
    this.idGenerator = idGenerator;
  }

  set(name: string, value: string, actor = "system"): void {
    const list = this.versions.get(name) ?? [];
    const nextVersion: SecretVersion = {
      version: list.length + 1,
      value,
      rotatedAt: this.now().toISOString(),
      actor,
    };
    list.push(nextVersion);
    this.versions.set(name, list);
  }

  get(name: string): string | undefined {
    return this.versions.get(name)?.at(-1)?.value;
  }

  rollback(name: string, targetVersion: number, actor: string): RollbackEvidence | undefined {
    const list = this.versions.get(name);
    if (!list) return undefined;
    const target = list.find((v) => v.version === targetVersion);
    if (!target) return undefined;
    const evidence: RollbackEvidence = {
      operation: "rollback",
      resource: name,
      fromVersion: list.at(-1)!.version,
      toVersion: targetVersion,
      performedAt: this.now().toISOString(),
      performedBy: actor,
    };
    // Insert a new version that re-applies the target value to keep
    // a monotonic version chain. This models "rotation to known-good".
    list.push({
      version: list.length + 1,
      value: target.value,
      rotatedAt: evidence.performedAt,
      actor: `${actor}:rollback-to-v${targetVersion}`,
    });
    return evidence;
  }

  listVersions(name: string): readonly SecretVersion[] {
    return this.versions.get(name) ?? [];
  }

  count(): number {
    return this.versions.size;
  }
}

/**
 * Hosted runtime control plane with kill switch, audit trail, and
 * rollback evidence. Mock-first: the "isolation" is enforced at the
 * application layer, not via process/network namespaces. In hosted
 * production, the same interface would back onto real isolation.
 */
export class HostedRuntime {
  private status: "operational" | "paused" = "operational";
  private pauseReason: string | null = null;
  private pausedAt: string | null = null;
  private pausedBy: string | null = null;
  private readonly issuedRequests: IssuedRequest[] = [];
  private readonly killSwitchEvents: KillSwitchEvent[] = [];
  private readonly now: () => Date;
  private readonly idGenerator: () => string;
  private readonly networkPolicy: NetworkPolicy;
  private readonly secretManager: SecretManager;
  private pausedAtMs: number | null = null;
  private readonly rollbacks: RollbackEvidence[] = [];

  constructor(options: HostedRuntimeOptions = {}) {
    this.now = options.now ?? (() => new Date());
    this.idGenerator = options.idGenerator ?? randomUUID;
    this.networkPolicy = options.networkPolicy ?? new NetworkPolicy(new Set(), this.now);
    this.secretManager = options.secretManager ?? new SecretManager(this.now, this.idGenerator);
  }

  // ── Kill switch (per NIST CP-2) ───────────────────────────────────

  isPaused(): boolean {
    return this.status === "paused";
  }

  pause(actor: string, reason: string): KillSwitchEvent {
    this.status = "paused";
    this.pauseReason = reason;
    this.pausedAt = this.now().toISOString();
    this.pausedBy = actor;
    this.pausedAtMs = this.now().getTime();
    const event: KillSwitchEvent = {
      id: this.idGenerator(),
      at: this.pausedAt,
      actor,
      action: "pause",
      reason,
    };
    this.killSwitchEvents.push(event);
    return event;
  }

  resume(actor: string, reason: string): KillSwitchEvent {
    const event: KillSwitchEvent = {
      id: this.idGenerator(),
      at: this.now().toISOString(),
      actor,
      action: "resume",
      reason,
    };
    if (this.pausedAtMs !== null) {
      event.drillDurationMs = this.now().getTime() - this.pausedAtMs;
    }
    this.killSwitchEvents.push(event);
    this.status = "operational";
    this.pauseReason = null;
    this.pausedAt = null;
    this.pausedBy = null;
    this.pausedAtMs = null;
    return event;
  }

  getKillSwitchEvents(): readonly KillSwitchEvent[] {
    return this.killSwitchEvents;
  }

  // ── Request gating (kill switch + policy) ───────────────────────

  /**
   * Issue a tool call. Returns a synthetic envelope. In hosted production
   * this would dispatch to the real MCP runtime; here we model only the
   * control-plane decisions (pause, policy) and the audit trail.
   */
  issueRequest(input: { toolName: string; callerId: string; target?: string }): IssuedRequest {
    const request: IssuedRequest = {
      id: this.idGenerator(),
      startedAt: this.now().toISOString(),
      toolName: input.toolName,
      callerId: input.callerId,
      outcome: "success",
      detail: "completed",
    };
    if (this.status === "paused") {
      request.outcome = "rejected_paused";
      request.detail = `rejected: runtime paused (${this.pauseReason ?? "no reason"})`;
      request.completedAt = this.now().toISOString();
      this.issuedRequests.push(request);
      return request;
    }
    if (input.target !== undefined) {
      const decision = this.networkPolicy.decide(input.target);
      if (!decision.allowed) {
        request.outcome = "rejected_policy";
        request.detail = `rejected: ${decision.reason}`;
        request.completedAt = this.now().toISOString();
        this.issuedRequests.push(request);
        return request;
      }
    }
    request.completedAt = this.now().toISOString();
    this.issuedRequests.push(request);
    return request;
  }

  // ── Rollback evidence ───────────────────────────────────────────

  rollbackSecret(name: string, targetVersion: number, actor: string): RollbackEvidence | undefined {
    const evidence = this.secretManager.rollback(name, targetVersion, actor);
    if (evidence) this.rollbacks.push(evidence);
    return evidence;
  }

  getRollbackEvidence(): readonly RollbackEvidence[] {
    return this.rollbacks;
  }

  // ── Snapshots (per AU-2 / AU-3 auditability) ────────────────────

  snapshot(): HostedRuntimeSnapshot {
    const rejectedWhilePaused = this.issuedRequests.filter(
      (req) => req.outcome === "rejected_paused",
    ).length;
    const rejectedByPolicy = this.issuedRequests.filter(
      (req) => req.outcome === "rejected_policy",
    ).length;
    const oldestRollback = this.rollbacks[0]?.performedAt ?? null;
    return {
      status: this.status,
      pauseReason: this.pauseReason,
      pausedAt: this.pausedAt,
      pausedBy: this.pausedBy,
      issuedRequestCount: this.issuedRequests.length,
      rejectedWhilePaused,
      rejectedByPolicy,
      killSwitchEventCount: this.killSwitchEvents.length,
      oldestPendingRollback: oldestRollback,
      networkPolicyVersion: this.networkPolicy.getVersion(),
    };
  }

  getIssuedRequests(): readonly IssuedRequest[] {
    return this.issuedRequests;
  }

  getNetworkPolicy(): NetworkPolicy {
    return this.networkPolicy;
  }

  getSecretManager(): SecretManager {
    return this.secretManager;
  }
}
