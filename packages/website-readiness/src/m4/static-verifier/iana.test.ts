import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "vite-plus/test";
import { M42_IANA_PREFIX_RULES, M42_IANA_SNAPSHOTS } from "./iana-generated.js";
import { isM42GloballyReachable } from "./ip-policy.js";

const root = new URL("./iana/", import.meta.url);

type IanaTuple = readonly [cidr: string, globallyReachable: boolean, source: "iana"];

function field(record: string, name: string): string | undefined {
  const value = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(record)?.[1];
  return value?.replace(/<[^>]*>/g, "").trim();
}

function requiredField(record: string, name: string): string {
  const value = field(record, name);
  if (value === undefined) assert.fail(`missing ${name}`);
  return value;
}

function tuplesFromXml(xml: string): readonly IanaTuple[] {
  const tuples: IanaTuple[] = [];
  for (const match of xml.matchAll(/<record(?:\s[^>]*)?>([\s\S]*?)<\/record>/g)) {
    const record = match[1]!;
    // IANA omitted Global values normalize to false, matching generated policy.
    const globallyReachable = field(record, "global")?.startsWith("True") ?? false;
    for (const cidr of requiredField(record, "address").split(","))
      tuples.push([cidr.trim(), globallyReachable, "iana"]);
  }
  return tuples;
}

function exactSet(values: readonly IanaTuple[]): readonly string[] {
  return [...new Set(values.map((value) => JSON.stringify(value)))].sort();
}

test("M4.2 vendored IANA XML exactly binds generated IANA CIDR/global/source tuples and update metadata", async () => {
  assert.equal(M42_IANA_SNAPSHOTS.length, 2);
  const expected: IanaTuple[] = [];
  for (const snapshot of M42_IANA_SNAPSHOTS) {
    const bytes = await readFile(new URL(snapshot.filename, root));
    const xml = bytes.toString("utf8");
    assert.equal(createHash("sha256").update(bytes).digest("hex"), snapshot.sha256);
    assert.match(snapshot.sourceUrl, /^https:\/\/www\.iana\.org\/assignments\//);
    assert.equal(snapshot.retrievedDate, "2026-07-16");
    assert.equal(requiredField(xml, "updated"), snapshot.registryUpdated);
    expected.push(...tuplesFromXml(xml));
  }
  const generated = M42_IANA_PREFIX_RULES.filter((rule) => rule.source === "iana").map(
    (rule): IanaTuple => [rule.cidr, rule.globallyReachable, "iana"],
  );
  assert.deepEqual(exactSet(generated), exactSet(expected));
  assert.equal(generated.length, expected.length);
});

test("M4.2 longest-prefix policy preserves IANA exceptions and denied boundaries", () => {
  for (const address of ["192.0.0.9", "192.0.0.10", "2001:1::1"])
    assert.equal(isM42GloballyReachable(address), true, address);
  for (const address of ["192.0.0.8", "192.0.0.255", "2001:db8::1", "2001:10::1"])
    assert.equal(isM42GloballyReachable(address), false, address);
});
