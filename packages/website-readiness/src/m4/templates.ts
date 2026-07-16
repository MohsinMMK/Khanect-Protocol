import { types } from "node:util";
import { fail, WebsiteReadinessValidationError } from "../errors.js";
import { M4_FINDING_CODES, M4_LIMITATION_CODES } from "./types.js";
import {
  M4_DESIRED_STATE_CODES,
  M4_DISCOVERY_CODES,
  M4_HUMAN_TEMPLATE_IDS,
  M4_PROJECTION_LIMITS,
  M4_RERUN_CODES,
  type M4ProjectionCode,
  type M4ProjectionItem,
  type M4ProjectionKind,
} from "./projection-types.js";

type DescriptorMap = Record<string, PropertyDescriptor>;

type TemplateRow = M4ProjectionItem;

const REQUIRED_KEYS = [
  "kind",
  "code",
  "template_id",
  "discovery_code",
  "desired_state_code",
  "rerun_code",
  "text",
] as const;

const APPROVED_CATALOG = [
  {
    kind: "finding",
    code: "evidence_unavailable",
    template_id: "m41c.finding.evidence-unavailable.v1",
    text: "Required evidence is unavailable.",
    discovery_code: "evidence_availability_review",
    desired_state_code: "evidence_available",
    rerun_code: "after_evidence_update",
  },
  {
    kind: "finding",
    code: "manual_review_required",
    template_id: "m41c.finding.manual-review-required.v1",
    text: "Manual review is required.",
    discovery_code: "manual_review",
    desired_state_code: "manual_review_complete",
    rerun_code: "after_manual_review",
  },
  {
    kind: "finding",
    code: "policy_limited",
    template_id: "m41c.finding.policy-limited.v1",
    text: "Assessment is limited by current policy.",
    discovery_code: "policy_scope_review",
    desired_state_code: "policy_scope_confirmed",
    rerun_code: "after_policy_update",
  },
  {
    kind: "limitation",
    code: "no_live_verifier",
    template_id: "m41c.limitation.no-live-verifier.v1",
    text: "Live website verification is not available in this assessment.",
    discovery_code: "live_verifier_availability_review",
    desired_state_code: "live_evidence_available",
    rerun_code: "when_live_verifier_available",
  },
  {
    kind: "limitation",
    code: "no_source_correlation",
    template_id: "m41c.limitation.no-source-correlation.v1",
    text: "This assessment does not identify a repository source location.",
    discovery_code: "source_context_review",
    desired_state_code: "source_context_available",
    rerun_code: "after_source_context_update",
  },
  {
    kind: "limitation",
    code: "private_contract_only",
    template_id: "m41c.limitation.private-contract-only.v1",
    text: "This output is private contract evidence and is not a support claim.",
    discovery_code: "support_status_review",
    desired_state_code: "support_status_explicit",
    rerun_code: "after_capability_update",
  },
] as const;

function safe<T>(path: string, operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", path);
  }
}

function shield<T extends object>(value: T): T {
  Object.defineProperty(value, "toJSON", {
    configurable: false,
    enumerable: false,
    value: undefined,
    writable: false,
  });
  return value;
}

function freeze<T>(value: T): T {
  if (Array.isArray(value)) for (const item of value) freeze(item);
  else if (typeof value === "object" && value !== null)
    for (const key of Object.keys(value)) freeze((value as Record<string, unknown>)[key]);
  if (typeof value === "object" && value !== null) shield(value);
  return Object.freeze(value);
}

function descriptors(value: unknown, path: string): DescriptorMap {
  if (typeof value !== "object" || value === null) fail("invalid_type", path);
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  if (Array.isArray(value)) fail("invalid_type", path);
  if (safe(path, () => Object.getPrototypeOf(value)) !== Object.prototype)
    fail("invalid_type", path);
  const result = safe(path, () => Object.getOwnPropertyDescriptors(value));
  for (const key of Reflect.ownKeys(result)) {
    if (typeof key !== "string" || key === "toJSON") fail("invalid_type", path);
    const descriptor = Object.getOwnPropertyDescriptor(result, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("invalid_type", path);
    const property = descriptor.value as PropertyDescriptor;
    if (!Object.hasOwn(property, "value") || !property.enumerable) fail("invalid_type", path);
  }
  return result;
}

function own(input: DescriptorMap, key: string, path: string): unknown {
  if (!Object.hasOwn(input, key)) fail("missing_field", `${path}.${key}`);
  const descriptor = Object.getOwnPropertyDescriptor(input, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("missing_field", `${path}.${key}`);
  const property = descriptor.value as PropertyDescriptor;
  if (!Object.hasOwn(property, "value")) fail("missing_field", `${path}.${key}`);
  return property.value;
}

function closed(input: DescriptorMap, path: string): void {
  for (const key of Object.keys(input))
    if (!REQUIRED_KEYS.includes(key as (typeof REQUIRED_KEYS)[number])) fail("unknown_field", path);
  for (const key of REQUIRED_KEYS) own(input, key, path);
}

function catalogArray(value: unknown, path: string): readonly unknown[] {
  if (typeof value !== "object" || value === null) fail("invalid_type", path);
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  if (!Array.isArray(value)) fail("invalid_type", path);
  if (safe(path, () => Object.getPrototypeOf(value)) !== Array.prototype)
    fail("invalid_type", path);
  const result = safe(path, () => Object.getOwnPropertyDescriptors(value));
  const lengthDescriptor = Object.getOwnPropertyDescriptor(result, "length");
  if (!lengthDescriptor || !Object.hasOwn(lengthDescriptor, "value")) fail("invalid_type", path);
  const lengthProperty = lengthDescriptor.value as PropertyDescriptor;
  if (!Object.hasOwn(lengthProperty, "value")) fail("invalid_type", path);
  const length = lengthProperty.value as number;
  if (!Number.isSafeInteger(length) || length !== M4_PROJECTION_LIMITS.items)
    fail("limit_exceeded", path);
  for (const key of Reflect.ownKeys(result)) {
    if (typeof key !== "string") fail("invalid_type", path);
    if (key === "length") continue;
    if (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length) fail("invalid_type", path);
    const descriptor = Object.getOwnPropertyDescriptor(result, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("invalid_type", path);
    const property = descriptor.value as PropertyDescriptor;
    if (!Object.hasOwn(property, "value") || !property.enumerable) fail("invalid_type", path);
  }
  const items: unknown[] = [];
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(result, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value"))
      fail("missing_field", `${path}[${index}]`);
    const property = descriptor.value as PropertyDescriptor;
    if (!Object.hasOwn(property, "value")) fail("missing_field", `${path}[${index}]`);
    items.push(property.value);
  }
  return items;
}

function ascii(value: unknown, path: string, limit: number): string {
  if (typeof value !== "string" || !/^[\x20-\x7e]+$/.test(value)) fail("invalid_value", path);
  if (Buffer.byteLength(value, "utf8") > limit) fail("limit_exceeded", path);
  return value;
}

function enumValue<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  path: string,
): T[number] {
  if (typeof value !== "string" || !allowed.includes(value)) fail("invalid_value", path);
  return value as T[number];
}

function parseRow(value: unknown, path: string): TemplateRow {
  const input = descriptors(value, path);
  closed(input, path);
  const kind = enumValue(
    own(input, "kind", path),
    ["finding", "limitation"] as const,
    `${path}.kind`,
  );
  const code = own(input, "code", path);
  const allowedCodes = kind === "finding" ? M4_FINDING_CODES : M4_LIMITATION_CODES;
  const typedCode = enumValue(code, allowedCodes, `${path}.code`) as M4ProjectionCode;
  const row = {
    kind: kind as M4ProjectionKind,
    code: typedCode,
    template_id: enumValue(
      ascii(
        own(input, "template_id", path),
        `${path}.template_id`,
        M4_PROJECTION_LIMITS.templateIdBytes,
      ),
      M4_HUMAN_TEMPLATE_IDS,
      `${path}.template_id`,
    ),
    discovery_code: enumValue(
      own(input, "discovery_code", path),
      M4_DISCOVERY_CODES,
      `${path}.discovery_code`,
    ),
    desired_state_code: enumValue(
      own(input, "desired_state_code", path),
      M4_DESIRED_STATE_CODES,
      `${path}.desired_state_code`,
    ),
    rerun_code: enumValue(own(input, "rerun_code", path), M4_RERUN_CODES, `${path}.rerun_code`),
    text: ascii(own(input, "text", path), `${path}.text`, M4_PROJECTION_LIMITS.textBytes),
  } satisfies M4ProjectionItem;
  const serialized = JSON.stringify(shield({ ...row }));
  if (Buffer.byteLength(serialized, "utf8") > M4_PROJECTION_LIMITS.itemBytes)
    fail("limit_exceeded", path);
  return freeze(row);
}

/** Internal-only byte-bound seam. It is never exported from the package root. */
export function validateM4TemplateStringBoundForTest(
  kind: "template_id" | "text",
  value: unknown,
): string {
  return safe(`$.catalog.${kind}`, () =>
    ascii(
      value,
      `$.catalog.${kind}`,
      kind === "template_id"
        ? M4_PROJECTION_LIMITS.templateIdBytes
        : M4_PROJECTION_LIMITS.textBytes,
    ),
  );
}

/** Internal-only test seam. It is never exported from the package root. */
export function validateM4TemplateCatalogForTest(value: unknown): readonly M4ProjectionItem[] {
  return safe("$.catalog", () => {
    const values = catalogArray(value, "$.catalog");
    const parsed = values.map((row, index) => parseRow(row, `$.catalog[${index}]`));
    const expected = new Set<string>([...M4_FINDING_CODES, ...M4_LIMITATION_CODES]);
    const seenCodes = new Set<string>();
    const seenIds = new Set<string>();
    for (let index = 0; index < parsed.length; index++) {
      const row = parsed[index];
      const approved = APPROVED_CATALOG[index];
      if (
        !row ||
        !approved ||
        row.kind !== approved.kind ||
        row.code !== approved.code ||
        !expected.has(row.code) ||
        seenCodes.has(row.code) ||
        seenIds.has(row.template_id) ||
        approved.template_id !== row.template_id ||
        approved.text !== row.text ||
        approved.discovery_code !== row.discovery_code ||
        approved.desired_state_code !== row.desired_state_code ||
        approved.rerun_code !== row.rerun_code
      )
        fail("invalid_value", "$.catalog");
      seenCodes.add(row.code);
      seenIds.add(row.template_id);
    }
    if (seenCodes.size !== expected.size || seenIds.size !== M4_HUMAN_TEMPLATE_IDS.length)
      fail("invalid_value", "$.catalog");
    return freeze([...parsed]);
  });
}

/** Internal immutable manifest for M4.1c tests; no caller-selected renderer exists. */
export const M4_TEMPLATE_MANIFEST_FOR_TEST = validateM4TemplateCatalogForTest(APPROVED_CATALOG);

const lookup = new Map<string, M4ProjectionItem>();
for (const entry of M4_TEMPLATE_MANIFEST_FOR_TEST) lookup.set(`${entry.kind}:${entry.code}`, entry);

function lookupEntry(kind: M4ProjectionKind, code: M4ProjectionCode): M4ProjectionItem {
  const entry = lookup.get(`${kind}:${code}`);
  if (!entry) fail("invalid_value", "$.catalog");
  return entry;
}

/** Module-private projection lookup: callers cannot choose IDs, text, or parameters. */
export function m4TemplateForTrustedCode(
  kind: M4ProjectionKind,
  code: M4ProjectionCode,
): M4ProjectionItem {
  return lookupEntry(kind, code);
}
