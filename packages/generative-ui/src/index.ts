import { READINESS_STATUSES, type JsonObject, type ReadinessStatus } from "@khanect/shared";

export const GENERATIVE_UI_DESCRIPTOR = {
  name: "@khanect/generative-ui",
  summary: "generative UI metadata helpers",
  layer: "shared package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof GENERATIVE_UI_DESCRIPTOR;

export const GENERATIVE_UI_COMPONENTS = [
  "record_card",
  "records_table",
  "form_error",
  "confirmation",
  "status_panel",
  "metric_grid",
  "timeline",
  "artifact_preview",
  "fallback_text",
] as const;
export type GenerativeUiComponentType = (typeof GENERATIVE_UI_COMPONENTS)[number];

export interface GenerativeUiPolicyMetadata extends JsonObject {
  tool_name: string;
  side_effect: string;
  confirmation_required: boolean;
  required_scopes: string[];
  readiness: ReadinessStatus;
}

export interface GenerativeUiComponentExample {
  component: GenerativeUiComponentType;
  title: string;
  description: string;
  schema: JsonObject;
  example_props: JsonObject;
  policy: GenerativeUiPolicyMetadata;
  accessibility: JsonObject;
  fallback_text: string;
  x_khanect: JsonObject;
}

export interface GenerativeUiArtifact {
  kind: "khanect.generative_ui_examples";
  version: "v1";
  components: GenerativeUiComponentExample[];
  schemas: JsonObject;
  policy_metadata: JsonObject;
}

export interface GenerativeUiValidationResult {
  valid: boolean;
  issues: string[];
}

export interface ToolLikeForUi {
  name: string;
  title?: string;
  description?: string;
  side_effect: string;
  confirmation_required: boolean;
  required_scopes: string[];
  readiness: ReadinessStatus;
  x_khanect?: JsonObject;
}

export function describeWorkspace(): KhanectDescriptor {
  return GENERATIVE_UI_DESCRIPTOR;
}

export function createGenerativeUiExample(
  tool: ToolLikeForUi,
  component: GenerativeUiComponentType = componentFor(tool),
): GenerativeUiComponentExample {
  const policy = policyFromTool(tool);
  const fallbackText = fallbackTextFor(component, tool);
  return {
    component,
    title: tool.title ?? humanize(tool.name),
    description: tool.description ?? `Render result for ${tool.name}.`,
    schema: schemaFor(component),
    example_props: examplePropsFor(component, tool, fallbackText),
    policy,
    accessibility: {
      role: roleFor(component),
      label: tool.title ?? humanize(tool.name),
      hint: fallbackText,
    },
    fallback_text: fallbackText,
    x_khanect: { ...tool.x_khanect, tool_name: tool.name },
  };
}

export function createGenerativeUiArtifact(tools: readonly ToolLikeForUi[]): GenerativeUiArtifact {
  const components = tools.map((tool) => createGenerativeUiExample(tool));
  return {
    kind: "khanect.generative_ui_examples",
    version: "v1",
    components,
    schemas: Object.fromEntries(
      components.map((component) => [
        `${component.policy.tool_name}.${component.component}`,
        component.schema,
      ]),
    ) as JsonObject,
    policy_metadata: Object.fromEntries(
      components.map((component) => [component.policy.tool_name, component.policy]),
    ) as JsonObject,
  };
}

export function validateGenerativeUiArtifact(
  artifact: GenerativeUiArtifact,
): GenerativeUiValidationResult {
  const issues: string[] = [];
  if (artifact.kind !== "khanect.generative_ui_examples")
    issues.push("artifact kind must be khanect.generative_ui_examples");
  if (!Array.isArray(artifact.components) || artifact.components.length === 0)
    issues.push("at least one UI component example required");
  for (const component of artifact.components) {
    if (!GENERATIVE_UI_COMPONENTS.includes(component.component))
      issues.push(`${component.policy?.tool_name ?? "unknown"} component invalid`);
    if (!component.title)
      issues.push(`${component.policy?.tool_name ?? component.component} title required`);
    if (!component.fallback_text || typeof component.example_props.fallback_text !== "string")
      issues.push(`${component.policy?.tool_name ?? component.component} fallback_text required`);
    if (!jsonObject(component.accessibility).hint)
      issues.push(
        `${component.policy?.tool_name ?? component.component} accessibility hint required`,
      );
    if (jsonObject(component.schema).type !== "object")
      issues.push(`${component.policy?.tool_name ?? component.component} schema must be object`);
    if (!component.policy?.tool_name)
      issues.push(`${component.component} policy.tool_name required`);
    if (
      !Array.isArray(component.policy?.required_scopes) ||
      component.policy.required_scopes.length === 0
    )
      issues.push(
        `${component.policy?.tool_name ?? component.component} policy.required_scopes required`,
      );
    if (!READINESS_STATUSES.includes(component.policy?.readiness))
      issues.push(`${component.policy?.tool_name ?? component.component} policy.readiness invalid`);
    if (
      component.policy?.side_effect &&
      ["send_message", "trigger_workflow", "delete_record", "billing_action", "unknown"].includes(
        component.policy.side_effect,
      ) &&
      !component.policy.confirmation_required
    )
      issues.push(`${component.policy.tool_name} risky side effect requires confirmation metadata`);
    for (const required of stringArray(jsonObject(component.schema).required))
      if (!(required in component.example_props))
        issues.push(
          `${component.policy?.tool_name ?? component.component} example missing ${required}`,
        );
  }
  return { valid: issues.length === 0, issues };
}

function componentFor(tool: ToolLikeForUi): GenerativeUiComponentType {
  if (tool.confirmation_required) return "confirmation";
  if (tool.side_effect === "read_only") return "record_card";
  if (tool.side_effect === "unknown") return "form_error";
  return "status_panel";
}

function policyFromTool(tool: ToolLikeForUi): GenerativeUiPolicyMetadata {
  return {
    tool_name: tool.name,
    side_effect: tool.side_effect,
    confirmation_required: tool.confirmation_required,
    required_scopes: [...tool.required_scopes],
    readiness: tool.readiness,
  };
}

function schemaFor(component: GenerativeUiComponentType): JsonObject {
  const common = {
    version: { type: "string" },
    title: { type: "string" },
    fallback_text: { type: "string" },
  } satisfies JsonObject;
  if (component === "record_card")
    return {
      $id: "https://schemas.khanect.dev/ui/record-card.json",
      type: "object",
      additionalProperties: false,
      required: ["type", "version", "title", "fields", "fallback_text"],
      properties: {
        ...common,
        type: { const: "record_card" },
        subtitle: { type: "string" },
        status: { type: "string" },
        fields: {
          type: "array",
          items: {
            type: "object",
            required: ["label", "value"],
            properties: {
              label: { type: "string" },
              value: { type: ["string", "number", "boolean", "null"] },
              format: { type: "string" },
            },
          },
        },
        badges: { type: "array", items: { type: "object" } },
        actions: { type: "array", items: { type: "object" } },
      },
    };
  if (component === "records_table")
    return {
      $id: "https://schemas.khanect.dev/ui/records-table.json",
      type: "object",
      additionalProperties: false,
      required: ["type", "version", "title", "columns", "rows", "fallback_text"],
      properties: {
        ...common,
        type: { const: "records_table" },
        columns: { type: "array", items: { type: "object" } },
        rows: { type: "array", maxItems: 50, items: { type: "object" } },
        pagination: { type: "object" },
      },
    };
  if (component === "form_error")
    return {
      $id: "https://schemas.khanect.dev/ui/form-error.json",
      type: "object",
      additionalProperties: false,
      required: ["type", "version", "title", "message", "fields", "fallback_text"],
      properties: {
        ...common,
        type: { const: "form_error" },
        message: { type: "string" },
        fields: { type: "array", items: { type: "object" } },
        next_action: { type: "string" },
      },
    };
  if (component === "confirmation")
    return {
      $id: "https://schemas.khanect.dev/ui/confirmation.json",
      type: "object",
      additionalProperties: false,
      required: ["type", "version", "title", "message", "severity", "actions", "fallback_text"],
      properties: {
        ...common,
        type: { const: "confirmation" },
        message: { type: "string" },
        severity: { type: "string", enum: ["neutral", "warning", "danger"] },
        proposed_action: { type: "object" },
        actions: { type: "array", minItems: 2, items: { type: "object" } },
      },
    };
  if (component === "status_panel")
    return {
      $id: "https://schemas.khanect.dev/ui/status-panel.json",
      type: "object",
      required: ["type", "version", "title", "status", "steps", "fallback_text"],
      properties: {
        ...common,
        type: { const: "status_panel" },
        status: {
          type: "string",
          enum: ["pending", "running", "success", "warning", "error", "blocked"],
        },
        current_step: { type: "string" },
        steps: { type: "array", items: { type: "object" } },
      },
    };
  if (component === "metric_grid")
    return {
      $id: "https://schemas.khanect.dev/ui/metric-grid.json",
      type: "object",
      required: ["type", "version", "title", "metrics", "fallback_text"],
      properties: {
        ...common,
        type: { const: "metric_grid" },
        metrics: { type: "array", items: { type: "object" } },
        period: { type: "string" },
      },
    };
  if (component === "timeline")
    return {
      $id: "https://schemas.khanect.dev/ui/timeline.json",
      type: "object",
      required: ["type", "version", "title", "events", "fallback_text"],
      properties: {
        ...common,
        type: { const: "timeline" },
        events: { type: "array", items: { type: "object" } },
      },
    };
  if (component === "artifact_preview")
    return {
      $id: "https://schemas.khanect.dev/ui/artifact-preview.json",
      type: "object",
      required: ["type", "version", "title", "artifact", "checks", "fallback_text"],
      properties: {
        ...common,
        type: { const: "artifact_preview" },
        artifact: { type: "object" },
        files: { type: "array", items: { type: "object" } },
        checks: { type: "object" },
        commands: { type: "array", items: { type: "string" } },
      },
    };
  return {
    $id: "https://schemas.khanect.dev/ui/fallback-text.json",
    type: "object",
    required: ["type", "version", "text", "fallback_text"],
    properties: {
      type: { const: "fallback_text" },
      version: { type: "string" },
      text: { type: "string" },
      fallback_text: { type: "string" },
    },
  };
}

function examplePropsFor(
  component: GenerativeUiComponentType,
  tool: ToolLikeForUi,
  fallbackText: string,
): JsonObject {
  const base: JsonObject = {
    type: component,
    version: "1.0",
    title: tool.title ?? humanize(tool.name),
    fallback_text: fallbackText,
  };
  if (component === "record_card")
    return {
      ...base,
      status: "success",
      fields: [{ label: "Result", value: "Safe preview value", format: "text" }],
    };
  if (component === "records_table")
    return {
      ...base,
      columns: [{ key: "result", label: "Result" }],
      rows: [{ id: "row_1", cells: { result: "Safe preview value" } }],
    };
  if (component === "form_error")
    return {
      ...base,
      message: "Validation failed before target call.",
      fields: [{ name: "input", message: "Input must match tool schema." }],
      next_action: "Review input and retry.",
    };
  if (component === "confirmation")
    return {
      ...base,
      message: "Confirm before running this risky action.",
      severity: severityFor(tool.side_effect),
      proposed_action: { tool: tool.name, side_effect: tool.side_effect, summary: fallbackText },
      actions: [
        { id: "cancel", label: "Cancel", style: "secondary" },
        {
          id: "confirm",
          label: "Confirm",
          style: severityFor(tool.side_effect) === "danger" ? "danger" : "primary",
          requires: { confirmation: true },
        },
      ],
    };
  if (component === "status_panel")
    return {
      ...base,
      status: "success",
      current_step: "completed",
      steps: [
        { id: "validated", label: "Input validated", status: "success" },
        { id: "completed", label: "Tool completed", status: "success" },
      ],
    };
  if (component === "metric_grid")
    return {
      ...base,
      metrics: [{ label: "Calls", value: 1, format: "number" }],
      period: "current_run",
    };
  if (component === "timeline")
    return {
      ...base,
      events: [{ id: "evt_1", label: "Tool generated response", status: "success" }],
    };
  if (component === "artifact_preview")
    return {
      ...base,
      artifact: {
        id: String(tool.x_khanect?.mcp_artifact_id ?? "art_demo"),
        kind: "mcp_bundle",
        version: "v1",
      },
      checks: {
        schema_valid: true,
        conflicts_known: false,
        requires_confirmation: tool.confirmation_required,
      },
      files: [],
      commands: [],
    };
  return { type: "fallback_text", version: "1.0", text: fallbackText, fallback_text: fallbackText };
}

function fallbackTextFor(component: GenerativeUiComponentType, tool: ToolLikeForUi): string {
  if (component === "confirmation")
    return `${humanize(tool.name)} requires confirmation because it may ${tool.side_effect.replace(/_/g, " ")}.`;
  if (component === "form_error")
    return `${humanize(tool.name)} could not run because input or policy validation failed.`;
  return `${humanize(tool.name)} returned safe renderable data.`;
}

function roleFor(component: GenerativeUiComponentType): string {
  if (component === "confirmation" || component === "form_error") return "alert";
  if (component === "records_table") return "table";
  return "status";
}

function severityFor(sideEffect: string): "neutral" | "warning" | "danger" {
  if (["delete_record", "billing_action"].includes(sideEffect)) return "danger";
  if (["send_message", "trigger_workflow", "unknown"].includes(sideEffect)) return "warning";
  return "neutral";
}

function humanize(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function jsonObject(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonObject) : {};
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
