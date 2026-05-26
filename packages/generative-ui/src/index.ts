import { READINESS_STATUSES, type JsonObject, type ReadinessStatus } from '@khanect/shared';

export const GENERATIVE_UI_DESCRIPTOR = {
  name: '@khanect/generative-ui',
  summary: 'generative UI metadata helpers',
  layer: 'shared package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof GENERATIVE_UI_DESCRIPTOR;

export const GENERATIVE_UI_COMPONENTS = ['summary_card', 'record_preview', 'action_result', 'error_panel', 'confirmation_prompt'] as const;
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
  x_khanect: JsonObject;
}

export interface GenerativeUiArtifact {
  kind: 'khanect.generative_ui_examples';
  version: 'v1';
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

export function createGenerativeUiExample(tool: ToolLikeForUi, component: GenerativeUiComponentType = componentFor(tool)): GenerativeUiComponentExample {
  const policy = policyFromTool(tool);
  return {
    component,
    title: tool.title ?? humanize(tool.name),
    description: tool.description ?? `Render result for ${tool.name}.`,
    schema: schemaFor(component),
    example_props: examplePropsFor(component, tool),
    policy,
    x_khanect: { ...(tool.x_khanect ?? {}), tool_name: tool.name },
  };
}

export function createGenerativeUiArtifact(tools: readonly ToolLikeForUi[]): GenerativeUiArtifact {
  const components = tools.map((tool) => createGenerativeUiExample(tool));
  return {
    kind: 'khanect.generative_ui_examples',
    version: 'v1',
    components,
    schemas: Object.fromEntries(components.map((component) => [`${component.policy.tool_name}.${component.component}`, component.schema])) as JsonObject,
    policy_metadata: Object.fromEntries(components.map((component) => [component.policy.tool_name, component.policy])) as JsonObject,
  };
}

export function validateGenerativeUiArtifact(artifact: GenerativeUiArtifact): GenerativeUiValidationResult {
  const issues: string[] = [];
  if (artifact.kind !== 'khanect.generative_ui_examples') issues.push('artifact kind must be khanect.generative_ui_examples');
  if (!Array.isArray(artifact.components) || artifact.components.length === 0) issues.push('at least one UI component example required');
  for (const component of artifact.components) {
    if (!GENERATIVE_UI_COMPONENTS.includes(component.component)) issues.push(`${component.policy?.tool_name ?? 'unknown'} component invalid`);
    if (!component.title) issues.push(`${component.policy?.tool_name ?? component.component} title required`);
    if (jsonObject(component.schema).type !== 'object') issues.push(`${component.policy?.tool_name ?? component.component} schema must be object`);
    if (!component.policy?.tool_name) issues.push(`${component.component} policy.tool_name required`);
    if (!Array.isArray(component.policy?.required_scopes) || component.policy.required_scopes.length === 0) issues.push(`${component.policy?.tool_name ?? component.component} policy.required_scopes required`);
    if (!READINESS_STATUSES.includes(component.policy?.readiness)) issues.push(`${component.policy?.tool_name ?? component.component} policy.readiness invalid`);
    if (component.policy?.side_effect && ['send_message', 'trigger_workflow', 'delete_record', 'billing_action', 'unknown'].includes(component.policy.side_effect) && !component.policy.confirmation_required) issues.push(`${component.policy.tool_name} risky side effect requires confirmation metadata`);
    for (const required of stringArray(jsonObject(component.schema).required)) if (!(required in component.example_props)) issues.push(`${component.policy?.tool_name ?? component.component} example missing ${required}`);
  }
  return { valid: issues.length === 0, issues };
}

function componentFor(tool: ToolLikeForUi): GenerativeUiComponentType {
  if (tool.confirmation_required) return 'confirmation_prompt';
  if (tool.side_effect === 'read_only') return 'record_preview';
  if (tool.side_effect === 'unknown') return 'error_panel';
  return 'action_result';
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
  const base = {
    type: 'object',
    additionalProperties: false,
    required: ['title', 'status', 'body'],
    properties: {
      title: { type: 'string', description: 'UI heading.' },
      status: { type: 'string', enum: ['success', 'pending', 'blocked', 'error'], description: 'Renderable result state.' },
      body: { type: 'string', description: 'Human-readable result body.' },
    },
  } satisfies JsonObject;
  if (component === 'confirmation_prompt') {
    return { ...base, required: ['title', 'status', 'body', 'confirm_label'], properties: { ...jsonObject(base.properties), confirm_label: { type: 'string', description: 'Explicit confirmation action label.' } } };
  }
  if (component === 'record_preview') {
    return { ...base, properties: { ...jsonObject(base.properties), fields: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'Safe fields to preview.' } } };
  }
  if (component === 'error_panel') {
    return { ...base, required: ['title', 'status', 'body', 'error_code'], properties: { ...jsonObject(base.properties), error_code: { type: 'string', description: 'Safe error code.' } } };
  }
  return base;
}

function examplePropsFor(component: GenerativeUiComponentType, tool: ToolLikeForUi): JsonObject {
  const props: JsonObject = {
    title: tool.title ?? humanize(tool.name),
    status: tool.confirmation_required ? 'pending' : 'success',
    body: tool.confirmation_required ? 'Review policy and confirm before running this action.' : 'Tool completed with validated output.',
  };
  if (component === 'confirmation_prompt') props.confirm_label = `Confirm ${humanize(tool.name)}`;
  if (component === 'record_preview') props.fields = [{ label: 'Result', value: 'Safe preview value' }];
  if (component === 'error_panel') props.error_code = 'POLICY_BLOCK';
  return props;
}

function humanize(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function jsonObject(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : {};
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}
