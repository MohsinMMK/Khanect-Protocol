import { fail, WebsiteReadinessValidationError } from "../errors.js";

export const RAW_JSON_LIMITS = {
  bytes: 1_048_576,
  depth: 64,
  tokens: 100_000,
  decodedStringCodeUnits: 262_144,
} as const;

export function parseUniqueJson(input: string | Uint8Array): unknown {
  try {
    const text =
      typeof input === "string" ? input : new TextDecoder("utf-8", { fatal: true }).decode(input);
    if (hasLoneSurrogate(text)) fail("invalid_json", "$");
    if (new TextEncoder().encode(text).byteLength > RAW_JSON_LIMITS.bytes)
      fail("limit_exceeded", "$");
    const scanner = new Scanner(text);
    scanner.scan();
    try {
      return JSON.parse(text) as unknown;
    } catch {
      fail("invalid_json", "$");
    }
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    fail("invalid_json", "$");
  }
}

function hasLoneSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      index++;
    } else if (code >= 0xdc00 && code <= 0xdfff) return true;
  }
  return false;
}

class Scanner {
  #index = 0;
  #tokens = 0;

  constructor(private readonly text: string) {}

  scan(): void {
    this.space();
    this.value(0, "$");
    this.space();
    if (this.#index !== this.text.length) fail("invalid_json", "$");
  }

  value(depth: number, path: string): void {
    if (depth > RAW_JSON_LIMITS.depth) fail("limit_exceeded", path);
    this.token(path);
    const char = this.text[this.#index];
    if (char === "{") return this.object(depth + 1, path);
    if (char === "[") return this.array(depth + 1, path);
    if (char === '"') return void this.string(path);
    if (char === "t") return void this.literal("true", path);
    if (char === "f") return void this.literal("false", path);
    if (char === "n") return void this.literal("null", path);
    if (char === "-" || (char !== undefined && char >= "0" && char <= "9"))
      return void this.number(path);
    fail("invalid_json", path);
  }

  object(depth: number, path: string): void {
    this.#index++;
    this.space();
    const keys = new Set<string>();
    const scratch = Object.create(null) as Record<string, unknown>;
    if (this.take("}")) return;
    while (true) {
      this.space();
      if (this.text[this.#index] !== '"') fail("invalid_json", path);
      const key = this.string(path);
      if (keys.has(key)) fail("duplicate_key", path);
      keys.add(key);
      scratch[key] = true;
      this.space();
      if (!this.take(":")) fail("invalid_json", path);
      this.space();
      this.value(depth, `${path}.*`);
      this.space();
      if (this.take("}")) return;
      if (!this.take(",")) fail("invalid_json", path);
    }
  }

  array(depth: number, path: string): void {
    this.#index++;
    this.space();
    let index = 0;
    if (this.take("]")) return;
    while (true) {
      this.space();
      this.value(depth, `${path}[${index++}]`);
      this.space();
      if (this.take("]")) return;
      if (!this.take(",")) fail("invalid_json", path);
    }
  }

  string(path: string): string {
    if (!this.take('"')) fail("invalid_json", path);
    let value = "";
    while (this.#index < this.text.length) {
      const char = this.text[this.#index++]!;
      if (char === '"') {
        if (value.length > RAW_JSON_LIMITS.decodedStringCodeUnits) fail("limit_exceeded", path);
        return value;
      }
      if (char < " ") fail("invalid_json", path);
      const code = char.charCodeAt(0);
      if (code >= 0xd800 && code <= 0xdbff) {
        const low = this.text.charCodeAt(this.#index);
        if (!(low >= 0xdc00 && low <= 0xdfff)) fail("invalid_json", path);
        value += `${char}${this.text[this.#index++]!}`;
      } else if (code >= 0xdc00 && code <= 0xdfff) {
        fail("invalid_json", path);
      } else if (char !== "\\") {
        value += char;
      } else {
        const escape = this.text[this.#index++];
        if (escape === '"' || escape === "\\" || escape === "/") value += escape;
        else if (escape === "b") value += "\b";
        else if (escape === "f") value += "\f";
        else if (escape === "n") value += "\n";
        else if (escape === "r") value += "\r";
        else if (escape === "t") value += "\t";
        else if (escape === "u") {
          const hex = this.text.slice(this.#index, this.#index + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail("invalid_json", path);
          const high = Number.parseInt(hex, 16);
          this.#index += 4;
          if (high >= 0xd800 && high <= 0xdbff) {
            if (this.text.slice(this.#index, this.#index + 2) !== "\\u") fail("invalid_json", path);
            const lowHex = this.text.slice(this.#index + 2, this.#index + 6);
            if (!/^[0-9a-fA-F]{4}$/.test(lowHex)) fail("invalid_json", path);
            const low = Number.parseInt(lowHex, 16);
            if (low < 0xdc00 || low > 0xdfff) fail("invalid_json", path);
            value += String.fromCharCode(high, low);
            this.#index += 6;
          } else if (high >= 0xdc00 && high <= 0xdfff) fail("invalid_json", path);
          else value += String.fromCharCode(high);
        } else fail("invalid_json", path);
      }
      if (value.length > RAW_JSON_LIMITS.decodedStringCodeUnits) fail("limit_exceeded", path);
    }
    fail("invalid_json", path);
  }

  number(path: string): void {
    const match = this.text
      .slice(this.#index)
      .match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    if (!match) fail("invalid_json", path);
    this.#index += match[0].length;
    if (!Number.isFinite(Number(match[0]))) fail("invalid_json", path);
  }

  literal(literal: string, path: string): void {
    if (!this.text.startsWith(literal, this.#index)) fail("invalid_json", path);
    this.#index += literal.length;
  }

  token(path: string): void {
    this.#tokens++;
    if (this.#tokens > RAW_JSON_LIMITS.tokens) fail("limit_exceeded", path);
  }

  space(): void {
    while ([" ", "\t", "\n", "\r"].includes(this.text[this.#index] ?? "")) this.#index++;
  }

  take(value: string): boolean {
    if (!this.text.startsWith(value, this.#index)) return false;
    this.#index += value.length;
    return true;
  }
}
