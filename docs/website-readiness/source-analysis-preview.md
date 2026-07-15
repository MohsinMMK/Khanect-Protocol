# Local source-analysis preview

Status: private Milestone 3 fixture/local evidence; non-product; `not_supported`.

`@khanect/source-analysis` reads a trusted caller-supplied absolute canonical non-volume local root with bounded traversal. It excludes version-control metadata, dependencies, build/cache outputs, credential/secret-like paths and known credential stores (`.docker`, `.ssh`, `.aws`, `.netrc`, `.envrc`), lockfile content, and archives. Final-component file opens use no-follow where platform supports it; directory identity, owner, mode, and canonical-path checks run before and after traversal. Unsafe links, file types, modes, owners, sizes, encodings, paths, depth, counts, and aggregate bytes are blocked or fail closed. Hostile concurrent directory replacement remains outside single-reader snapshot guarantees; detected identity changes fail closed. It never installs packages, loads project configuration/plugins, resolves imports, evaluates source, invokes scripts/hooks, launches processes, or uses network.

## Fixture capability table

| Fixture    | Detection evidence                                       | Syntax evidence                                      | Runtime/browser claim                               |
| ---------- | -------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------- |
| Next.js    | `next` package/config and app/page paths                 | JS/TS/TSX exports, metadata, routes                  | None                                                |
| Vite       | `vite` package/config                                    | JS/TS/JSX/TSX syntax and config path                 | None                                                |
| Remix      | Remix package/config and routes paths                    | JS/TS/TSX exports and routes                         | None                                                |
| Astro      | Astro package/config and page paths                      | Config TS plus bounded `.astro` path/content digest  | None                                                |
| Nuxt       | Nuxt package/config and pages paths                      | Config TS plus bounded `.vue` path/content digest    | None                                                |
| SvelteKit  | SvelteKit package/config and `+page`/`+server` paths     | Config JS plus bounded `.svelte` path/content digest | None                                                |
| Static JS  | HTML entry and JavaScript paths without package manifest | JS syntax plus HTML path/content digest              | None                                                |
| Legacy JS  | Legacy-named JavaScript path                             | JS syntax/path evidence                              | None                                                |
| Unknown JS | No recognized framework signals                          | Generic JS/TS syntax evidence                        | None; returns `generic_js` rather than hard failure |

Fixtures are tiny offline source snapshots, not installed framework projects. Detection is heuristic and deterministic over pinned bytes. It does not prove dependency resolution, configuration semantics, route reachability, rendered metadata, browser behavior, framework support, or arbitrary repository compatibility.

## Bounds

After denied trees are excluded: maximum 10,000 analyzed entries, 1 MiB per file, 64 MiB total source bytes, plus fixed observed-entry, depth, path, diagnostic, evidence, and DTO limits. Results contain normalized relative paths and domain-separated byte-change digests only. DTO lists are deterministically bounded and carry truncation limitations; blocked-entry totals remain in fingerprint evidence. No absolute root or raw denied content is emitted.

## Related private previews

- [Adapter platform](adapter-platform.md)
- [Persistence proposals](persistence-proposals.md)

Existing internal filesystem metadata vault remains local fallback contract evidence. No automatic product persistence integration is claimed.
