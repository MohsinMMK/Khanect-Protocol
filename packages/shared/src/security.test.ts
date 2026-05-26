import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAuditLog, InMemoryAuditSink, redactJsonObject } from './security.js';

const now = new Date('2026-05-26T00:00:00.000Z');

test('@khanect/shared redacts secret-like keys and values recursively', () => {
  const redacted = redactJsonObject({
    authorization: 'Bearer mock_usr_123',
    nested: { apiKey: 'sk_live_secret', safe: 'ok' },
    list: ['hello', 'ghp_secretvalue'],
  });

  assert.equal(redacted.authorization, '[REDACTED]');
  assert.deepEqual(redacted.nested, { apiKey: '[REDACTED]', safe: 'ok' });
  assert.deepEqual(redacted.list, ['hello', '[REDACTED]']);
});

test('@khanect/shared builds redacted audit logs and stores append-only snapshots', () => {
  const event = buildAuditLog({
    actorUserId: 'usr_alice',
    projectId: 'proj_1',
    resourceType: 'project',
    resourceId: 'proj_1',
    action: 'project.read',
    requestId: 'req_1',
    metadata: { token: 'mock_alice', safe: 'visible' },
    now,
    idSuffix: 'security_test',
  });

  assert.equal(event.id, 'audit_security_test');
  assert.equal(event.actor_user_id, 'usr_alice');
  assert.equal(event.metadata.token, '[REDACTED]');
  assert.equal(event.metadata.safe, 'visible');

  const sink = new InMemoryAuditSink();
  sink.write(event);
  assert.equal(sink.list().length, 1);
  assert.equal(sink.list()[0]?.metadata.token, '[REDACTED]');
});
