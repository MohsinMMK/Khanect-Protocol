export type WebsiteReadinessErrorCode =
  | "invalid_json"
  | "duplicate_key"
  | "limit_exceeded"
  | "invalid_type"
  | "unknown_field"
  | "missing_field"
  | "invalid_value"
  | "unsupported_version";

export class WebsiteReadinessValidationError extends Error {
  readonly code: WebsiteReadinessErrorCode;
  readonly path: string;

  constructor(code: WebsiteReadinessErrorCode, path: string) {
    super(`${code}:${path}`);
    Object.defineProperties(this, {
      name: { value: "WebsiteReadinessValidationError", enumerable: false },
      stack: { value: undefined, enumerable: false },
      toJSON: { value: undefined, enumerable: false },
    });
    this.code = code;
    this.path = path;
  }
}

export function fail(code: WebsiteReadinessErrorCode, path: string): never {
  throw new WebsiteReadinessValidationError(code, path);
}
