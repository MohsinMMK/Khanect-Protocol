export const SIGNED_REGISTRY_CHAIN_FIXTURE = {
  bootstrap_public_key:
    "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEASwh6O6tdjj7zcJXt2pVz0q02upCGCHkbvqpU0X6f034=\n-----END PUBLIC KEY-----\n",
  updates: {
    approved: {
      registry: {
        schema_version: 1,
        sequence: 1,
        issued_at: "2026-07-15T00:00:00.000Z",
        expires_at: "2027-07-15T00:00:00.000Z",
        keys: [
          {
            key_id: "adapter-signer",
            public_key_pem:
              "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAyBGRQ/N3pBibr5YCGXFjxLq7Ir+2xmhN0EtJ3x8Yt5w=\n-----END PUBLIC KEY-----\n",
            not_before: "2026-07-15T00:00:00.000Z",
            not_after: "2027-07-15T00:00:00.000Z",
            revoked: false,
          },
          {
            key_id: "khanect-root-7f1ad95a6a316197",
            public_key_pem:
              "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEASwh6O6tdjj7zcJXt2pVz0q02upCGCHkbvqpU0X6f034=\n-----END PUBLIC KEY-----\n",
            not_before: "2026-07-15T00:00:00.000Z",
            not_after: "2036-07-15T00:00:00.000Z",
            revoked: false,
          },
        ],
        approvals: [
          {
            adapter_id: "fixture.node",
            version: "1.2.3",
            manifest_digest:
              "sha256:58e5167afc618f97d4d33c34f7f150fd7c108010e1acefa49dc09cb5a2b233bc",
            artifact_digest:
              "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            allowed_capabilities: ["project_read"],
            status: "approved",
          },
          {
            adapter_id: "fixture.python",
            version: "1.2.3",
            manifest_digest:
              "sha256:2440875f2168d1c5b54ae6ee62fd6f2a3bc0eb98c1f0eafc51ebfc41c73795c0",
            artifact_digest:
              "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
            allowed_capabilities: ["project_read"],
            status: "approved",
          },
        ],
      },
      key_id: "khanect-root-7f1ad95a6a316197",
      signature:
        "q8gxadaIN77c1pazwI-5NFPhH-_E811Pj-eT0sHOWeSOZ3Hoxjvv75Q9MYt-F0PyO2qng6ij582hg-7jZ7RoCw",
    },
    revoked_node: {
      registry: {
        schema_version: 1,
        sequence: 2,
        issued_at: "2026-07-16T00:00:00.000Z",
        expires_at: "2027-07-15T00:00:00.000Z",
        keys: [
          {
            key_id: "adapter-signer",
            public_key_pem:
              "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAyBGRQ/N3pBibr5YCGXFjxLq7Ir+2xmhN0EtJ3x8Yt5w=\n-----END PUBLIC KEY-----\n",
            not_before: "2026-07-15T00:00:00.000Z",
            not_after: "2027-07-15T00:00:00.000Z",
            revoked: false,
          },
          {
            key_id: "khanect-root-7f1ad95a6a316197",
            public_key_pem:
              "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEASwh6O6tdjj7zcJXt2pVz0q02upCGCHkbvqpU0X6f034=\n-----END PUBLIC KEY-----\n",
            not_before: "2026-07-15T00:00:00.000Z",
            not_after: "2036-07-15T00:00:00.000Z",
            revoked: false,
          },
        ],
        approvals: [
          {
            adapter_id: "fixture.node",
            version: "1.2.3",
            manifest_digest:
              "sha256:58e5167afc618f97d4d33c34f7f150fd7c108010e1acefa49dc09cb5a2b233bc",
            artifact_digest:
              "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            allowed_capabilities: ["project_read"],
            status: "revoked",
          },
          {
            adapter_id: "fixture.python",
            version: "1.2.3",
            manifest_digest:
              "sha256:2440875f2168d1c5b54ae6ee62fd6f2a3bc0eb98c1f0eafc51ebfc41c73795c0",
            artifact_digest:
              "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
            allowed_capabilities: ["project_read"],
            status: "approved",
          },
        ],
      },
      key_id: "adapter-signer",
      signature:
        "-BzWoPBsARafEz8ybDRVojGDDF8suIdnpuFaMsYRGsQZ8aRGkcB52Q5JHqH1TpzdSZyFzuNsH6HohUcNumDnDg",
    },
  },
  manifests: {
    node: {
      manifest: {
        schema_version: 1,
        adapter_id: "fixture.node",
        version: "1.2.3",
        runtime: "node",
        entrypoint: "adapter/main.mjs",
        artifact_digest: "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        sbom_digest: "sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
        capabilities: ["project_read"],
        input_schema_id: "khanect.source-analysis.v1",
        output_schema_id: "khanect.adapter-output.v1",
        evidence_schema_id: "khanect.adapter-evidence.v1",
        budgets: {
          timeout_ms: 1000,
          max_stdout_bytes: 16384,
          max_stderr_bytes: 4096,
          max_output_bytes: 16384,
        },
        sandbox_mode: "injected",
        update_policy: "pinned_only",
        tool: {
          name: "fixture-tool",
          version: "2.3.4",
          license: "MIT",
          source_url: "https://example.test/fixture-tool",
          source_revision: "0123456789abcdef",
        },
      },
      key_id: "adapter-signer",
      signature:
        "pVDZfxlqLkStRgZtpo-Q9XM2F7YHEzSky-Y61RglRcM5ZU9IDCsGgqKhifzTdNx2NO7yVmppiJPTbG0PXrLHDA",
    },
    python: {
      manifest: {
        schema_version: 1,
        adapter_id: "fixture.python",
        version: "1.2.3",
        runtime: "python",
        entrypoint: "adapter/main.py",
        artifact_digest: "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        sbom_digest: "sha256:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
        capabilities: ["project_read"],
        input_schema_id: "khanect.source-analysis.v1",
        output_schema_id: "khanect.adapter-output.v1",
        evidence_schema_id: "khanect.adapter-evidence.v1",
        budgets: {
          timeout_ms: 1000,
          max_stdout_bytes: 16384,
          max_stderr_bytes: 4096,
          max_output_bytes: 16384,
        },
        sandbox_mode: "injected",
        update_policy: "pinned_only",
        tool: {
          name: "fixture-tool",
          version: "2.3.4",
          license: "MIT",
          source_url: "https://example.test/fixture-tool",
          source_revision: "0123456789abcdef",
        },
      },
      key_id: "adapter-signer",
      signature:
        "LkSChGZgyvlzpnZyFrZqBkMeX6SVwFx1JWp1dJGV--FZBYspH_WcSCVhtuwOG4V3Z9jWIIf8_k5hbHuAHsTsDA",
    },
  },
} as const;
