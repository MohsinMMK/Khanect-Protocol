export type AdapterErrorCode =
  | "invalid_input"
  | "invalid_json"
  | "duplicate_key"
  | "limit_exceeded"
  | "invalid_signature"
  | "registry_invalid"
  | "execution_blocked"
  | "execution_failed";

export class AdapterError extends Error {
  readonly code: AdapterErrorCode;
  readonly path: string;

  constructor(code: AdapterErrorCode, path: string) {
    super(`${code}:${path}`);
    Object.defineProperties(this, {
      name: { value: "AdapterError", enumerable: false },
      stack: { value: undefined, enumerable: false },
      toJSON: { value: undefined, enumerable: false },
    });
    this.code = code;
    this.path = path;
  }
}

export function fail(code: AdapterErrorCode, path: string): never {
  throw new AdapterError(code, path);
}

export function guarded<T>(operation: () => T, code: AdapterErrorCode = "invalid_input"): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof AdapterError) throw error;
    fail(code, "$");
  }
}
