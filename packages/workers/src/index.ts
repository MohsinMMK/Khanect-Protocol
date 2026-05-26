import { analyzeRepositoryFixture, extractUrlEvidence, type RepositoryAnalysisFixture, type UrlExtractionFixture } from '@khanect/analyzers';
import {
  SCAN_STAGES,
  createMockId,
  type JsonObject,
  type KhanectId,
  type Scan,
  type ScanEvent,
  type ScanStage,
} from '@khanect/shared';
import { type InMemoryKhanectStore, type TenantContext } from '@khanect/storage';

export const WORKERS_DESCRIPTOR = {
  name: '@khanect/workers',
  summary: 'mock worker leases and deterministic scan lifecycle transitions',
  layer: 'worker package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof WORKERS_DESCRIPTOR;

export interface MockWorkerLease {
  scanId: KhanectId<'scan'>;
  workerId: string;
  leaseExpiresAt: string;
  stage: ScanStage;
  retryCount: number;
}

export interface MockWorkerAnalysisFixtures {
  urls?: Readonly<Record<string, UrlExtractionFixture>>;
  repositories?: Readonly<Record<string, RepositoryAnalysisFixture>>;
}

export interface MockWorkerAdvanceOptions {
  analysisFixtures?: MockWorkerAnalysisFixtures;
}

export interface MockWorkerOptions {
  store: InMemoryKhanectStore;
  tenant: TenantContext;
  workerId?: string;
  now?: () => Date;
  leaseMs?: number;
  analysisFixtures?: MockWorkerAnalysisFixtures;
}

export const DETERMINISTIC_SCAN_STAGES: readonly ScanStage[] = [
  'url_extracting',
  'repo_analyzing',
  'workflow_mapping',
  'openapi_generating',
  'mcp_generating',
  'patch_packaging',
  'browser_verifying',
  'report_generating',
  'completed',
] as const;

export function describeWorkspace(): KhanectDescriptor {
  return WORKERS_DESCRIPTOR;
}

export class MockScanWorker {
  readonly #store: InMemoryKhanectStore;
  readonly #tenant: TenantContext;
  readonly #workerId: string;
  readonly #now: () => Date;
  readonly #leaseMs: number;
  readonly #analysisFixtures: MockWorkerAnalysisFixtures;
  #eventSequence = 0;

  constructor(options: MockWorkerOptions) {
    this.#store = options.store;
    this.#tenant = options.tenant;
    this.#workerId = options.workerId ?? 'worker_mock';
    this.#now = options.now ?? (() => new Date());
    this.#leaseMs = options.leaseMs ?? 30_000;
    this.#analysisFixtures = options.analysisFixtures ?? {};
  }

  leaseNextScan(): MockWorkerLease | null {
    const scan = this.#store
      .list(this.#tenant, 'scans')
      .filter((candidate) => candidate.status === 'queued' || (candidate.status === 'running' && candidate.worker_id === this.#workerId))
      .sort((a, b) => priorityRank(b.priority) - priorityRank(a.priority) || a.created_at.localeCompare(b.created_at))[0];

    if (!scan) return null;
    const now = this.isoNow();
    const stage = scan.stage === 'queued' ? 'url_extracting' : scan.stage;
    const leased = this.#store.update(this.#tenant, 'scans', scan.id, {
      status: 'running',
      stage,
      worker_id: this.#workerId,
      started_at: scan.started_at ?? now,
      updated_at: now,
      progress: { ...scan.progress, stage, percent: stagePercent(stage), lease_expires_at: this.leaseExpiresAt(now) },
    });
    this.appendEvent(leased, 'info', 'scan.lease_claimed', `Mock worker ${this.#workerId} claimed scan lease.`, { lease_ms: this.#leaseMs });
    return { scanId: leased.id, workerId: this.#workerId, leaseExpiresAt: String(leased.progress.lease_expires_at), stage: leased.stage, retryCount: leased.retry_count };
  }

  heartbeat(scanId: KhanectId<'scan'>): Scan {
    const scan = this.requireLeasedScan(scanId);
    const now = this.isoNow();
    const updated = this.#store.update(this.#tenant, 'scans', scan.id, {
      updated_at: now,
      progress: { ...scan.progress, heartbeat_at: now, lease_expires_at: this.leaseExpiresAt(now) },
    });
    this.appendEvent(updated, 'debug', 'scan.heartbeat', `Mock worker ${this.#workerId} heartbeat.`, {});
    return updated;
  }

  advance(scanId: KhanectId<'scan'>, options: MockWorkerAdvanceOptions = {}): Scan {
    const scan = this.requireLeasedScan(scanId);
    const nextStage = nextDeterministicStage(scan.stage);
    const now = this.isoNow();
    const analysisMetadata = this.analysisMetadataFor(scan.id, scan.stage, options.analysisFixtures);
    const patch: Partial<Scan> = {
      stage: nextStage,
      updated_at: now,
      progress: { ...scan.progress, stage: nextStage, percent: stagePercent(nextStage), ...analysisMetadata.progress },
      metadata: { ...scan.metadata, ...analysisMetadata.scanMetadata },
    };
    if (nextStage === 'completed') {
      patch.status = 'completed';
      patch.readiness = 'ready_local';
      patch.completed_at = now;
      patch.worker_id = null;
    }
    const updated = this.#store.update(this.#tenant, 'scans', scan.id, patch);
    this.appendEvent(updated, 'info', nextStage === 'completed' ? 'scan.completed' : 'scan.stage_changed', `Scan stage changed to ${nextStage}.`, { stage: nextStage, ...analysisMetadata.eventMetadata });
    return updated;
  }

  fail(scanId: KhanectId<'scan'>, message: string, metadata: JsonObject = {}): Scan {
    const scan = this.requireLeasedScan(scanId);
    const now = this.isoNow();
    const failed = this.#store.update(this.#tenant, 'scans', scan.id, {
      status: 'failed',
      stage: 'failed',
      failure: { message, ...metadata },
      updated_at: now,
      completed_at: now,
      worker_id: null,
      progress: { ...scan.progress, stage: 'failed', percent: stagePercent('failed') },
    });
    this.appendEvent(failed, 'error', 'scan.failed', message, metadata);
    return failed;
  }

  retry(scanId: KhanectId<'scan'>): Scan {
    const scan = this.#store.get(this.#tenant, 'scans', scanId);
    if (!scan) throw new Error(`Scan not found: ${scanId}`);
    const now = this.isoNow();
    const queued = this.#store.update(this.#tenant, 'scans', scan.id, {
      status: 'queued',
      stage: 'queued',
      retry_count: scan.retry_count + 1,
      worker_id: null,
      failure: null,
      started_at: null,
      completed_at: null,
      updated_at: now,
      progress: { ...scan.progress, stage: 'queued', percent: 0, retry_queued_at: now },
    });
    this.appendEvent(queued, 'warning', 'scan.retry_queued', 'Scan retry queued after mock failure.', { retry_count: queued.retry_count });
    return queued;
  }

  private requireLeasedScan(scanId: KhanectId<'scan'>): Scan {
    const scan = this.#store.get(this.#tenant, 'scans', scanId);
    if (!scan) throw new Error(`Scan not found: ${scanId}`);
    if (scan.worker_id !== this.#workerId || scan.status !== 'running') throw new Error(`Scan lease unavailable for ${this.#workerId}: ${scanId}`);
    return scan;
  }

  private appendEvent(scan: Scan, level: ScanEvent['level'], eventType: string, message: string, metadata: JsonObject): ScanEvent {
    this.#eventSequence += 1;
    const event: ScanEvent = {
      id: createMockId('scanEvent', `worker_${this.#eventSequence}`),
      scan_id: scan.id,
      project_id: scan.project_id,
      website_id: scan.website_id,
      workflow_id: scan.workflow_id,
      stage: scan.stage,
      level,
      event_type: eventType,
      message,
      metadata,
      duration_ms: null,
      retry_count: scan.retry_count,
      request_id: scan.request_id ?? null,
      created_at: this.isoNow(),
    };
    return this.#store.create({ ...this.#tenant, projectId: scan.project_id }, 'scan_events', event);
  }

  private analysisMetadataFor(scanId: KhanectId<'scan'>, stage: ScanStage, override: MockWorkerAnalysisFixtures | undefined): { progress: JsonObject; scanMetadata: JsonObject; eventMetadata: JsonObject } {
    const fixtures = mergeAnalysisFixtures(this.#analysisFixtures, override);
    if (stage === 'url_extracting') {
      const fixture = fixtures.urls?.[scanId];
      if (!fixture) return { progress: { url_evidence: { status: 'fixture_missing', evidence_count: 0, safety_blocks: 0 } }, scanMetadata: {}, eventMetadata: { analyzer_fixture: 'missing' } };
      const result = extractUrlEvidence(fixture);
      const summary = { status: 'fixture_analyzed', start_url: result.startUrl, evidence_count: result.evidence.length, safety_blocks: result.safetyBlocks.length, forms: result.forms.length, links: result.links.length, confidence: result.confidence };
      return { progress: { url_evidence: summary }, scanMetadata: { url_extraction: summary }, eventMetadata: { url_evidence: summary } };
    }
    if (stage === 'repo_analyzing') {
      const fixture = fixtures.repositories?.[scanId];
      if (!fixture) return { progress: { repo_evidence: { status: 'fixture_missing', evidence_count: 0, skipped_paths: 0 } }, scanMetadata: {}, eventMetadata: { analyzer_fixture: 'missing' } };
      const result = analyzeRepositoryFixture(fixture);
      const summary = { status: 'fixture_analyzed', framework: result.framework, package_manager: result.packageManager, evidence_count: result.evidence.length, skipped_paths: result.skippedPaths.length, routes: result.routes.length, api_handlers: result.apiHandlers.length, confidence: result.confidence };
      return { progress: { repo_evidence: summary }, scanMetadata: { repo_analysis: summary }, eventMetadata: { repo_evidence: summary } };
    }
    return { progress: {}, scanMetadata: {}, eventMetadata: {} };
  }

  private leaseExpiresAt(nowIso: string): string {
    return new Date(Date.parse(nowIso) + this.#leaseMs).toISOString();
  }

  private isoNow(): string {
    return this.#now().toISOString();
  }
}

export function createMockScanWorker(options: MockWorkerOptions): MockScanWorker {
  return new MockScanWorker(options);
}

export function nextDeterministicStage(stage: ScanStage): ScanStage {
  if (stage === 'queued') return 'url_extracting';
  const index = DETERMINISTIC_SCAN_STAGES.indexOf(stage);
  if (index === -1 || index === DETERMINISTIC_SCAN_STAGES.length - 1) return stage;
  return DETERMINISTIC_SCAN_STAGES[index + 1] ?? stage;
}

export function stagePercent(stage: ScanStage): number {
  if (stage === 'queued') return 0;
  if (stage === 'failed') return 100;
  const order = SCAN_STAGES.filter((candidate) => candidate !== 'queued' && candidate !== 'failed');
  const index = order.indexOf(stage);
  if (index === -1) return 0;
  return Math.round(((index + 1) / order.length) * 100);
}

function priorityRank(priority: Scan['priority']): number {
  return { low: 0, normal: 1, high: 2 }[priority];
}

function mergeAnalysisFixtures(base: MockWorkerAnalysisFixtures, override: MockWorkerAnalysisFixtures | undefined): MockWorkerAnalysisFixtures {
  if (!override) return base;
  return {
    urls: { ...(base.urls ?? {}), ...(override.urls ?? {}) },
    repositories: { ...(base.repositories ?? {}), ...(override.repositories ?? {}) },
  };
}
