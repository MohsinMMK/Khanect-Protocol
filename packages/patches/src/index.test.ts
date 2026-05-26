import assert from 'node:assert/strict';
import test from 'node:test';
import { describeWorkspace } from './index.js';

test('@khanect/patches exposes mock-safe workspace descriptor', () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, '@khanect/patches');
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, 'partial');
});
