import assert from 'node:assert/strict';
import test from 'node:test';
import { createMockId, type Scan } from '@khanect/shared';
import { createInMemoryKhanectStore, type TenantContext } from '@khanect/storage';
import { createMockScanWorker, describeWorkspace, nextDeterministicStage, stagePercent } from './index.js';

const now = new Date('2026-05-26T00:00:00.000Z');
const tenant: TenantContext = { ownerUserId: createMockId('user', 'alice') };

function seedScan(status: Scan['status'] = 'queued'): { store: ReturnType<typeof createInMemoryKhanectStore>; scan: Scan } {
  const scan: Scan = {
    id: createMockId('scan', 'one'),
    project_id: createMockId('project', 'one'),
    website_id: createMockId('website', 'one'),
    workflow_id: createMockId('workflow', 'one'),
    owner_user_id: tenant.ownerUserId,
    repository_id: null,
    status,
    stage: status === 'queued' ? 'queued' : 'url_extracting',
    readiness: 'needs_setup',
    mode: 'full',
    priority: 'normal',
    progress: { percent: 0 },
    failure: null,
    retry_count: 0,
    source_scan_id: null,
    worker_id: null,
    request_id: 'req_test',
    metadata: {},
    started_at: null,
    completed_at: null,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  };
  return { store: createInMemoryKhanectStore({ scans: [scan] }), scan };
}

test('@khanect/workers exposes ready-local mock-safe workspace descriptor', () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, '@khanect/workers');
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, 'ready_local');
});

test('mock worker leases queued scan and writes lease event', () => {
  const { store, scan } = seedScan();
  const worker = createMockScanWorker({ store, tenant, workerId: 'worker_a', now: () => now });

  const lease = worker.leaseNextScan();

  assert.equal(lease?.scanId, scan.id);
  assert.equal(lease?.stage, 'url_extracting');
  assert.equal(store.get(tenant, 'scans', scan.id)?.worker_id, 'worker_a');
  assert.equal(store.list({ ...tenant, projectId: scan.project_id }, 'scan_events', { filter: { scan_id: scan.id } })[0]?.event_type, 'scan.lease_claimed');
});

test('mock worker advances deterministic stages through completion', () => {
  const { store, scan } = seedScan();
  const worker = createMockScanWorker({ store, tenant, workerId: 'worker_a', now: () => now });

  worker.leaseNextScan();
  let current = store.get(tenant, 'scans', scan.id)!;
  while (current.stage !== 'completed') current = worker.advance(scan.id);

  assert.equal(current.status, 'completed');
  assert.equal(current.readiness, 'ready_local');
  assert.equal(current.worker_id, null);
  assert.ok(store.list({ ...tenant, projectId: scan.project_id }, 'scan_events', { filter: { scan_id: scan.id } }).some((event) => event.event_type === 'scan.completed'));
});

test('mock worker failure can be retried with incremented retry count', () => {
  const { store, scan } = seedScan();
  const worker = createMockScanWorker({ store, tenant, workerId: 'worker_a', now: () => now });

  worker.leaseNextScan();
  const failed = worker.fail(scan.id, 'Mock extraction failed', { classification: 'retryable' });
  const retry = worker.retry(scan.id);

  assert.equal(failed.status, 'failed');
  assert.equal(retry.status, 'queued');
  assert.equal(retry.retry_count, 1);
  assert.equal(retry.failure, null);
});

test('deterministic helpers expose stable stage ordering and progress', () => {
  assert.equal(nextDeterministicStage('queued'), 'url_extracting');
  assert.equal(nextDeterministicStage('report_generating'), 'completed');
  assert.equal(nextDeterministicStage('completed'), 'completed');
  assert.equal(stagePercent('queued'), 0);
  assert.equal(stagePercent('completed'), 100);
});
