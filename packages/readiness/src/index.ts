import { redactJsonValue, type Artifact, type ArtifactType, type JsonObject, type ReadinessStatus, type Scan, type ScanEvent, type ValidationStatus } from '@khanect/shared';

export const READINESS_DESCRIPTOR = {
  name: '@khanect/readiness',
  summary: 'deterministic readiness scoring and report helpers',
  layer: 'shared package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof READINESS_DESCRIPTOR;

export type ReadinessGateId = 'scan_completed' | 'openapi_ready' | 'mcp_ready' | 'generative_ui_ready' | 'verification_ready';
export type ReadinessGateStatus = 'passed' | 'warning' | 'failed';

export interface ReadinessGate {
  id: ReadinessGateId;
  label: string;
  status: ReadinessGateStatus;
  points: number;
  earned: number;
  evidence: string;
}

export interface ReadinessEvaluation {
  scan_id: Scan['id'];
  project_id: Scan['project_id'];
  workflow_id: Scan['workflow_id'];
  status: ReadinessStatus;
  score: number;
  max_score: number;
  gates: ReadinessGate[];
  blockers: string[];
  warnings: string[];
  next_actions: string[];
  generated_at: string;
}

export interface ReadinessArtifactRef {
  artifact_id: Artifact['id'];
  type: ArtifactType;
  version: string;
  readiness: ReadinessStatus;
  validation_status: ValidationStatus;
  href: string;
  preview_href: string;
}

export interface ReadinessReport extends ReadinessEvaluation {
  kind: 'khanect.readiness_report';
  schema_version: 'v1';
  summary: string;
  confidence: 'low' | 'medium' | 'high';
  artifacts: ReadinessArtifactRef[];
  generated_commands: string[];
  evidence: {
    scan_stage: Scan['stage'];
    scan_status: Scan['status'];
    artifact_counts: Record<string, number>;
    validation_counts: Partial<Record<ValidationStatus, number>>;
    latest_events: Array<Pick<ScanEvent, 'stage' | 'level' | 'event_type' | 'created_at'> & { message: string }>;
  };
}

export interface ReadinessInput {
  scan: Scan;
  artifacts: readonly Artifact[];
  events?: readonly ScanEvent[];
  generatedAt?: string;
}

export function describeWorkspace(): KhanectDescriptor {
  return READINESS_DESCRIPTOR;
}

export function evaluateReadiness(input: ReadinessInput): ReadinessEvaluation {
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const artifacts = input.artifacts.filter((artifact) => artifact.scan_id === input.scan.id && artifact.project_id === input.scan.project_id);
  const events = (input.events ?? []).filter((event) => event.scan_id === input.scan.id && event.project_id === input.scan.project_id);
  const hasFailedArtifact = artifacts.some((artifact) => artifact.status === 'failed' || artifact.validation_status === 'failed');
  const hasErrorEvent = events.some((event) => event.level === 'error');

  const gates: ReadinessGate[] = [
    gate('scan_completed', 'Scan completed', 20, input.scan.status === 'completed' && input.scan.stage === 'completed', `scan ${input.scan.status}/${input.scan.stage}`),
    artifactGate('openapi_ready', 'OpenAPI artifact ready', 25, artifacts, 'openapi_spec'),
    artifactGate('mcp_ready', 'MCP bundle ready', 25, artifacts, 'mcp_bundle'),
    artifactGate('generative_ui_ready', 'Generative UI examples ready', 10, artifacts, 'generative_ui_examples'),
    gate('verification_ready', 'Verification evidence ready', 20, artifacts.some((artifact) => artifact.type === 'verification_transcript' && artifact.validation_status === 'passed') || events.some((event) => event.event_type.includes('verification') && event.level !== 'error'), evidenceForVerification(artifacts, events)),
  ];

  const blockers = gates.filter((item) => item.status === 'failed' && (item.id === 'scan_completed' || item.id === 'openapi_ready' || item.id === 'mcp_ready')).map((item) => item.evidence);
  if (input.scan.status === 'failed') blockers.push('Scan failed before report generation.');
  if (hasFailedArtifact) blockers.push('One or more required artifacts failed validation.');
  if (hasErrorEvent) blockers.push('Scan events include error-level evidence.');

  const warnings = gates.filter((item) => item.status === 'failed' && item.id !== 'scan_completed' && item.id !== 'openapi_ready' && item.id !== 'mcp_ready').map((item) => item.evidence);
  const maxScore = gates.reduce((total, item) => total + item.points, 0);
  const rawScore = gates.reduce((total, item) => total + item.earned, 0);
  const score = blockers.length > 0 ? Math.min(rawScore, 69) : rawScore;
  const status: ReadinessStatus = blockers.length > 0
    ? (score > 0 ? 'partial' : 'blocked')
    : score >= 90
      ? 'ready_local'
      : score >= 50
        ? 'partial'
        : 'needs_setup';

  return {
    scan_id: input.scan.id,
    project_id: input.scan.project_id,
    workflow_id: input.scan.workflow_id,
    status,
    score,
    max_score: maxScore,
    gates,
    blockers,
    warnings,
    next_actions: nextActions(gates, blockers, warnings),
    generated_at: generatedAt,
  };
}

export function createReadinessReport(input: ReadinessInput): ReadinessReport {
  const evaluation = evaluateReadiness(input);
  const artifacts = input.artifacts.filter((artifact) => artifact.scan_id === input.scan.id && artifact.project_id === input.scan.project_id);
  const events = (input.events ?? []).filter((event) => event.scan_id === input.scan.id && event.project_id === input.scan.project_id);
  return {
    kind: 'khanect.readiness_report',
    schema_version: 'v1',
    ...evaluation,
    summary: `${evaluation.status} with ${evaluation.score}/${evaluation.max_score} readiness points`,
    confidence: confidenceForScore(evaluation.score, evaluation.blockers),
    artifacts: artifacts.map(toArtifactRef),
    generated_commands: generatedCommands(input.scan, artifacts),
    evidence: {
      scan_stage: input.scan.stage,
      scan_status: input.scan.status,
      artifact_counts: countBy(artifacts, (artifact) => artifact.type),
      validation_counts: countBy(artifacts, (artifact) => artifact.validation_status),
      latest_events: events.slice(-5).map((event) => ({ stage: event.stage, level: event.level, event_type: event.event_type, message: safeEventMessage(event.message), created_at: event.created_at })),
    },
  };
}

export function readinessReportToArtifactContent(report: ReadinessReport): JsonObject {
  return JSON.parse(JSON.stringify(report)) as JsonObject;
}

function confidenceForScore(score: number, blockers: readonly string[]): ReadinessReport['confidence'] {
  if (blockers.length > 0 || score < 50) return 'low';
  if (score < 90) return 'medium';
  return 'high';
}

function toArtifactRef(artifact: Artifact): ReadinessArtifactRef {
  return {
    artifact_id: artifact.id,
    type: artifact.type,
    version: artifact.version,
    readiness: artifact.readiness,
    validation_status: artifact.validation_status,
    href: `/artifacts/${artifact.id}`,
    preview_href: `/artifacts/${artifact.id}/preview`,
  };
}

function generatedCommands(scan: Scan, artifacts: readonly Artifact[]): string[] {
  const commands = [`khanect scan report ${scan.id}`];
  if (artifacts.some((artifact) => artifact.type === 'mcp_bundle')) commands.push(`khanect mcp run --scan ${scan.id}`);
  if (artifacts.some((artifact) => artifact.type === 'cli_patch')) commands.push(`khanect patch preview --scan ${scan.id}`);
  return commands;
}

function safeEventMessage(message: string): string {
  const redacted = redactJsonValue(message);
  return typeof redacted === 'string' ? redacted : '[REDACTED]';
}

function artifactGate(id: ReadinessGateId, label: string, points: number, artifacts: readonly Artifact[], type: Artifact['type']): ReadinessGate {
  const match = artifacts.find((artifact) => artifact.type === type);
  return gate(id, label, points, Boolean(match && match.status === 'available' && match.validation_status === 'passed'), match ? `${type} validation ${match.validation_status}` : `${type} missing`);
}

function gate(id: ReadinessGateId, label: string, points: number, passed: boolean, evidence: string): ReadinessGate {
  return { id, label, status: passed ? 'passed' : 'failed', points, earned: passed ? points : 0, evidence };
}

function evidenceForVerification(artifacts: readonly Artifact[], events: readonly ScanEvent[]): string {
  const artifact = artifacts.find((item) => item.type === 'verification_transcript');
  if (artifact) return `verification transcript validation ${artifact.validation_status}`;
  const event = events.find((item) => item.event_type.includes('verification'));
  return event ? `verification event ${event.level}` : 'verification evidence missing';
}

function nextActions(gates: readonly ReadinessGate[], blockers: readonly string[], warnings: readonly string[]): string[] {
  if (blockers.length > 0) return gates.filter((item) => item.status === 'failed').map((item) => `Resolve: ${item.evidence}`);
  if (warnings.length > 0) return warnings.map((warning) => `Review: ${warning}`);
  return ['Review report evidence and run local MCP before hosted publishing.'];
}

function countBy<T>(items: readonly T[], keyFor: (item: T) => string): Record<string, number> {
  return items.reduce<Record<string, number>>((counts, item) => {
    const key = keyFor(item);
    counts[key] = (counts[key] ?? 0) + 1;
    return counts;
  }, {});
}
