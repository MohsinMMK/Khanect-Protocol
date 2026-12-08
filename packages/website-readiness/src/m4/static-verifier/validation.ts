import { types } from "node:util";
import { fail, WebsiteReadinessValidationError } from "../../errors.js";
import type {
  M42DnsPrimitiveResult,
  M42RuntimeEnvironment,
  M42ValidatedRuntimeProfile,
} from "./types.js";

type DescriptorMap = Record<string, PropertyDescriptor>;

function safe<T>(path: string, operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", path);
  }
}

function map(value: unknown, path: string): DescriptorMap {
  if (typeof value !== "object" || value === null) fail("invalid_type", path);
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  if (Array.isArray(value) || safe(path, () => Object.getPrototypeOf(value)) !== Object.prototype)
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

function fieldValue(input: DescriptorMap, key: string, path: string): unknown {
  if (!Object.hasOwn(input, key)) fail("missing_field", `${path}.${key}`);
  const descriptor = Object.getOwnPropertyDescriptor(input, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("missing_field", `${path}.${key}`);
  const property = descriptor.value as PropertyDescriptor;
  if (!Object.hasOwn(property, "value")) fail("missing_field", `${path}.${key}`);
  return property.value;
}

function closed(input: DescriptorMap, keys: readonly string[], path: string): void {
  for (const key of Object.keys(input)) if (!keys.includes(key)) fail("unknown_field", path);
  for (const key of keys) fieldValue(input, key, path);
}

function hasControl(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function text(value: unknown, path: string, maximum = 256): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > maximum ||
    hasControl(value)
  )
    fail("invalid_value", path);
  return value;
}

function textArray(value: unknown, path: string, maximum: number): readonly string[] {
  if (typeof value !== "object" || value === null || safe(path, () => types.isProxy(value)))
    fail("invalid_type", path);
  if (!Array.isArray(value) || safe(path, () => Object.getPrototypeOf(value)) !== Array.prototype)
    fail("invalid_type", path);
  const descriptors = safe(path, () => Object.getOwnPropertyDescriptors(value));
  const lengthEntry = Object.getOwnPropertyDescriptor(descriptors, "length");
  if (!lengthEntry || !Object.hasOwn(lengthEntry, "value")) fail("invalid_type", path);
  const lengthDescriptor = lengthEntry.value as PropertyDescriptor;
  if (!Object.hasOwn(lengthDescriptor, "value") || !Number.isSafeInteger(lengthDescriptor.value))
    fail("invalid_type", path);
  const length = lengthDescriptor.value as number;
  if (length < 0 || length > maximum) fail("limit_exceeded", path);
  const result: string[] = [];
  for (let index = 0; index < length; index++) {
    const entry = Object.getOwnPropertyDescriptor(descriptors, String(index));
    if (!entry || !Object.hasOwn(entry, "value")) fail("missing_field", `${path}[${index}]`);
    const descriptor = entry.value as PropertyDescriptor;
    if (!Object.hasOwn(descriptor, "value") || !descriptor.enumerable)
      fail("invalid_type", `${path}[${index}]`);
    result.push(text(descriptor.value, `${path}[${index}]`, 253));
  }
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string") fail("invalid_type", path);
    if (key === "length") continue;
    if (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length) fail("invalid_type", path);
  }
  return Object.freeze(result);
}

export function validateM42RuntimeEnvironment(value: unknown): M42RuntimeEnvironment {
  const input = map(value, "$.runtime");
  closed(
    input,
    ["nodeVersion", "platform", "osVersion", "kernelRelease", "libcVersion", "architecture"],
    "$.runtime",
  );
  const libc = fieldValue(input, "libcVersion", "$.runtime");
  if (libc !== null && typeof libc !== "string") fail("invalid_value", "$.runtime.libcVersion");
  return Object.freeze({
    nodeVersion: text(fieldValue(input, "nodeVersion", "$.runtime"), "$.runtime.nodeVersion"),
    platform: text(fieldValue(input, "platform", "$.runtime"), "$.runtime.platform"),
    osVersion: text(fieldValue(input, "osVersion", "$.runtime"), "$.runtime.osVersion"),
    kernelRelease: text(fieldValue(input, "kernelRelease", "$.runtime"), "$.runtime.kernelRelease"),
    libcVersion: libc === null ? null : text(libc, "$.runtime.libcVersion"),
    architecture: text(fieldValue(input, "architecture", "$.runtime"), "$.runtime.architecture"),
  });
}

export function validateM42RuntimeProfile(value: unknown): M42ValidatedRuntimeProfile {
  const input = map(value, "$.validated_runtime_profiles");
  closed(
    input,
    [
      "nodeVersion",
      "platform",
      "osVersion",
      "kernelRelease",
      "libcVersion",
      "architecture",
      "validationDate",
      "evidenceDigest",
    ],
    "$.validated_runtime_profiles",
  );
  const environment = validateM42RuntimeEnvironment({
    nodeVersion: fieldValue(input, "nodeVersion", "$.validated_runtime_profiles"),
    platform: fieldValue(input, "platform", "$.validated_runtime_profiles"),
    osVersion: fieldValue(input, "osVersion", "$.validated_runtime_profiles"),
    kernelRelease: fieldValue(input, "kernelRelease", "$.validated_runtime_profiles"),
    libcVersion: fieldValue(input, "libcVersion", "$.validated_runtime_profiles"),
    architecture: fieldValue(input, "architecture", "$.validated_runtime_profiles"),
  });
  const validationDate = text(
    fieldValue(input, "validationDate", "$.validated_runtime_profiles"),
    "$.validated_runtime_profiles.validationDate",
  );
  const evidenceDigest = text(
    fieldValue(input, "evidenceDigest", "$.validated_runtime_profiles"),
    "$.validated_runtime_profiles.evidenceDigest",
    71,
  );
  const date = /^\d{4}-\d{2}-\d{2}$/.test(validationDate)
    ? new Date(`${validationDate}T00:00:00.000Z`)
    : null;
  if (
    date === null ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== validationDate ||
    !/^sha256:[a-f0-9]{64}$/.test(evidenceDigest)
  )
    fail("invalid_value", "$.validated_runtime_profiles");
  if (environment.platform !== "darwin" && environment.platform !== "linux")
    fail("invalid_value", "$.validated_runtime_profiles.platform");
  if (environment.architecture !== "arm64" && environment.architecture !== "x64")
    fail("invalid_value", "$.validated_runtime_profiles.architecture");
  return Object.freeze({
    nodeVersion: environment.nodeVersion,
    platform: environment.platform as "darwin" | "linux",
    osVersion: environment.osVersion,
    kernelRelease: environment.kernelRelease,
    libcVersion: environment.libcVersion,
    architecture: environment.architecture as "arm64" | "x64",
    validationDate,
    evidenceDigest,
  });
}

export function validateM42DnsPrimitiveResult(value: unknown, path: string): M42DnsPrimitiveResult {
  const input = map(value, path);
  closed(input, ["state", "answers"], path);
  const state = fieldValue(input, "state", path);
  if (state !== "answers" && state !== "nodata" && state !== "timeout" && state !== "servfail")
    fail("invalid_value", `${path}.state`);
  const answers = textArray(fieldValue(input, "answers", path), `${path}.answers`, 32);
  if ((state === "nodata" || state === "timeout" || state === "servfail") && answers.length !== 0)
    fail("invalid_value", `${path}.answers`);
  return Object.freeze({ state, answers });
}
