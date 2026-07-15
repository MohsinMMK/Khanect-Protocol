export type SourceAnalysisErrorCode =
  | "invalid_root"
  | "unsafe_root"
  | "filesystem_error"
  | "limit_exceeded"
  | "invalid_input"
  | "invalid_state";

export class SourceAnalysisError extends Error {
  readonly code: SourceAnalysisErrorCode;
  readonly path: string;

  constructor(code: SourceAnalysisErrorCode, path: string) {
    super(`${code}:${path}`);
    Object.defineProperties(this, {
      name: { value: "SourceAnalysisError", enumerable: false },
      stack: { value: undefined, enumerable: false },
      toJSON: { value: undefined, enumerable: false },
    });
    this.code = code;
    this.path = path;
  }
}

export function fail(code: SourceAnalysisErrorCode, path: string): never {
  throw new SourceAnalysisError(code, path);
}

export function safe<T>(path: string, operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof SourceAnalysisError) throw error;
    fail("filesystem_error", path);
  }
}
