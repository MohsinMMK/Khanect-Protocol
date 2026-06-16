import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export function sha256(content: string): `sha256:${string}` {
  return `sha256:${createHash("sha256").update(content, "utf8").digest("hex")}`;
}

export async function writeMockPatchBundle(
  cwd: string,
  artifactId: string,
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const patchDir = join(cwd, ".khanect", "generated", "patches");
  await mkdir(patchDir, { recursive: true });
  const bundle = {
    schema_version: "2026-05",
    artifact_id: artifactId,
    summary: "Safe local fixture patch",
    files: [
      {
        path: "generated.txt",
        operation: "create",
        content: "created\n",
        checksum: sha256("created\n"),
      },
      {
        path: "existing.txt",
        operation: "modify",
        content: "after\n",
        checksum: sha256("after\n"),
        expected_existing_checksum: sha256("before\n"),
      },
    ],
    ...overrides,
  };
  const path = join(patchDir, `${artifactId}.json`);
  await writeFile(path, `${JSON.stringify(bundle, null, 2)}\n`, "utf8");
  return path;
}

export async function writeMockMcpBundle(cwd: string): Promise<string> {
  const bundlePath = join(cwd, "mock-mcp-bundle.json");
  await writeFile(
    bundlePath,
    `${JSON.stringify(
      {
        kind: "khanect.mcp_bundle",
        version: "v1",
        manifest: { name: "demo", tool_count: 2 },
        tools: [
          {
            name: "crm_lookup_contact",
            title: "Lookup contact",
            description: "Read contact",
            version: "1.0.0",
            input_schema: { type: "object" },
            output_schema: { type: "object" },
            required_scopes: ["contacts.read"],
            side_effect: "read_only",
            confirmation_required: false,
            readiness: "ready_local",
            x_khanect: {
              workflow_id: "wf_demo",
              scan_id: "scan_demo",
              mcp_artifact_id: "art_mcp_demo",
            },
          },
          {
            name: "crm_send_message",
            title: "Send message",
            description: "Send message",
            version: "1.0.0",
            input_schema: { type: "object" },
            output_schema: { type: "object" },
            required_scopes: ["messages.send"],
            side_effect: "send_message",
            confirmation_required: true,
            readiness: "ready_local",
            x_khanect: {
              workflow_id: "wf_demo",
              scan_id: "scan_demo",
              mcp_artifact_id: "art_mcp_demo",
            },
          },
        ],
        policy_config: { beta_destructive_actions_blocked: true },
        x_khanect: { workflow_id: "wf_demo" },
      },
      null,
      2,
    )}\n`,
  );
  return bundlePath;
}
