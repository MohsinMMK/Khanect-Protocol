# Customer persistence proposal preview

Status: private Milestone 3 contract evidence; non-product; `not_supported`.

`@khanect/persistence-adapters` consumes validated local source-analysis evidence and generates deterministic static patch bundles. It does not read environment variables or credentials, load database drivers, connect to a provider, inspect live schemas, write files, execute migrations, or expose an apply operation.

## Providers

| Provider | Detection evidence                                                             | Proposed paths                                               |
| -------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Postgres | Normalized evidence paths for `prisma`, `drizzle`, `migrations`, or `postgres` | `khanect_readiness/migrations/0001_{init,rollback}.sql`      |
| Supabase | Normalized evidence path under `supabase/`                                     | `supabase/migrations/0001_khanect_readiness{,_rollback}.sql` |
| Convex   | Normalized evidence path under `convex/`                                       | `convex/khanect_readiness/{schema.ts,ROLLBACK.md}`           |

Detection is a bounded hint, not provider verification. Caller may request a provider proposal even when no hint exists; result records `provider_not_detected` and still requires review.

## Fixed namespace and collision handling

All generated database objects use `khanect_readiness`. File targets are fixed by provider. Existing source-evidence paths that collide with a target produce `target_path_collision`; existing bytes are never read into proposal output and are never overwritten.

Each file has a domain-separated content digest. Proposal envelope binds provider, source-analysis digest, detected providers, files, findings, rollback guidance, and proposal digest. Digests detect byte changes only; they do not prove provider compatibility, origin, authenticity, authorization, durability, or safe deployment.

## Review and application

`automatic_apply` is always `false`; `requires_human_review` is always `true`. Review must occur in customer's normal change process and include schema ownership, naming conflicts, RLS/access policy, retention, rollback, backups, deployment ordering, and provider version compatibility. Khanect Milestone 3 provides no automatic connection or execution path.
