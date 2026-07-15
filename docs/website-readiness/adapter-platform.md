# Website Readiness adapter platform preview

Status: private Milestone 3 contract evidence; non-product; `not_supported`.

## Trust tiers

| Tier                | Meaning                                                                                                                              | Executable in Milestone 3                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `unsigned_advisory` | Framework/source analysis proposed an adapter ID without a signature or approval.                                                    | No                                        |
| signed, unapproved  | Ed25519 signature is valid but exact adapter ID/version/manifest/artifact is absent from current registry.                           | No                                        |
| approved            | Signature, active key, registry sequence/time, exact manifest and artifact digests, capabilities, runtime, and schema IDs all match. | Node/Python only through injected sandbox |
| revoked             | Signing key or exact registry approval is revoked.                                                                                   | No                                        |
| unsupported runtime | Native or OCI manifest is recognized but not executable.                                                                             | No                                        |
| permission blocked  | Requested capabilities exceed approval or Milestone 3 ceiling.                                                                       | No                                        |

No adapter becomes trusted from agent output, repository contents, live documentation, package metadata, or a valid signature alone.

## Signed registry updates

Embedded bootstrap registry is immutable and deny-all. Explicit local updates require:

- closed canonical registry document;
- monotonically increasing sequence;
- normalized issue/expiry times;
- one valid detached Ed25519 signature from current non-revoked pinned key set;
- exact key IDs and validity windows;
- sorted unique keys and adapter approvals;
- caller persistence of last accepted sequence to prevent rollback across restarts.

Repository contains no private signing material. Current embedded public key is contract scaffolding, not an operational release key.

## Manifest authoring

Manifest binds adapter ID/version/runtime, relative entrypoint, artifact and SBOM SHA-256 digests, declared capabilities, input/output/evidence schema IDs, resource budgets, injected sandbox mode, pinned-only update policy, tool version/license, source URL, and source revision. Arrays are sorted and unique. Canonical bytes use RFC 8785; signatures use a domain-separated frame.

Milestone 3 recognizes `node`, `python`, `native`, and `oci`. Only approved Node/Python manifests using `khanect.source-analysis.v1`, `khanect.adapter-output.v1`, and `khanect.adapter-evidence.v1` can execute.

## Sandbox contract

Core has no direct subprocess runner. Caller must inject an approved isolation runner. Missing runner fails closed. Request contract fixes:

- one trusted canonical project root;
- project read only;
- no writable paths;
- no network;
- no secret environment;
- no adapter child processes;
- expected artifact digest;
- bounded timeout/stdout/stderr/output;
- canonical validated source-analysis input.

Runner returns observed artifact digest, exit/timeout state, and bounded bytes. Raw stderr is never returned; only a byte-change digest may be retained. Output JSON rejects duplicate keys and must match the closed generic evidence schema. Raw values, absolute/traversal/credential paths, and unknown fields are rejected.

## Conformance

`runAdapterConformance` requires approved trust, two completed executions, identical output digests, and no raw stderr surface. Package adversarial tests additionally cover bad signatures, unknown/revoked/expired keys, stale registry sequence, checksum mismatch, broad permissions, unsupported runtimes, missing sandbox, crash, timeout, nonzero exit, malformed/duplicate/oversized output, schema mismatch, secret paths, and artifact mismatch.

Conformance demonstrates behavior against pinned fixtures only. It does not prove signer identity, sandbox implementation quality, absence of supply-chain compromise, production safety, durability, or public support.
