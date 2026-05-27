# @khanect/web

Vite React dashboard app for Khanect Protocol.

Kind: app.

The app uses the shared shadcn monorepo UI package at `packages/ui`, imports `@khanect/ui/globals.css`, and stays mock-safe. Vite serves `/health` and `/dev-shell.json` preview routes through the Vite plugin pipeline; there is no custom Node web mock server.

Use root Vite+ gates:

```bash
vp install
vp dev apps/web
vp check
vp test
vp build
vp preview apps/web
```
