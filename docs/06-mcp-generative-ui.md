# MCP And Generative UI

## 1. Purpose

This document defines how Khanect turns workflow evidence and generated OpenAPI into Model Context Protocol (MCP) tools, hosted/local MCP runtimes, and structured Generative UI responses.

Khanect's MCP layer exists to make an existing SaaS workflow usable by AI agents without forcing the SaaS owner to hand-write agent tools. It must be:

- **workflow-native** — tools map to business actions, not raw route dumps,
- **schema-first** — inputs/outputs validate before runtime use,
- **safe** — scopes, policy gates, confirmations, audit, and revocation protect target apps,
- **UI-aware** — responses include structured UI metadata for cards, tables, confirmations, forms, and fallbacks,
- **portable** — local and hosted runtimes share artifact contracts,
- **versioned** — generated tools pin artifact versions and remain backward-compatible within major versions.

## 2. Source Alignment

This spec aligns with:

- `docs/01-prd.md` — MCP generation, Generative UI metadata, hosted MCP, readiness.
- `docs/02-trd.md` — generation pipeline, validation, runtime behavior.
- `docs/03-architecture.md` — control plane/runtime plane boundaries.
- `docs/04-cli-and-installation.md` — local install, patch apply, MCP run commands.
- `docs/05-api-auth-openapi.md` — auth, scopes, generated OpenAPI, `x-khanect`, hosted MCP control API.
- `docs/07-design-system.md` — UI component language, accessibility, status copy.
- `docs/08-data-model.md` — workflows, scans, artifacts, MCP servers, usage events, audit logs.
- `docs/09-security-compliance.md` — tenant isolation, secret handling, target auth wrapper, audit.

## 3. Definitions

| Term              | Meaning                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| MCP server        | Runtime that exposes generated tools to MCP clients.                                                 |
| MCP tool          | Callable workflow operation with name, description, JSON Schema input, output contract, auth scopes. |
| MCP resource      | Optional linked content/artifact exposed through MCP.                                                |
| Hosted MCP        | Khanect-managed runtime endpoint.                                                                    |
| Local MCP         | Runtime generated into user's repo or downloaded bundle.                                             |
| Generated OpenAPI | Workflow-level API artifact produced by scan pipeline.                                               |
| Generative UI     | Structured UI payload attached to tool responses for agent/client rendering.                         |
| UI fallback       | Text/markdown output used when client cannot render structured UI.                                   |
| Policy gate       | Runtime decision layer that blocks unsafe/unauthorized tool calls.                                   |

## 4. MCP Generation Model

### 4.1 Inputs

Generation consumes:

- workflow definition,
- generated OpenAPI operations,
- `x-khanect` metadata,
- target-site auth wrapper connection,
- repository route/API/form signals,
- browser verification evidence,
- safe inputs,
- forbidden actions,
- success signals,
- design system metadata,
- readiness status,
- user-selected local/hosted runtime mode.

### 4.2 Outputs

Generation produces:

- MCP server scaffold,
- tool definitions,
- input JSON Schemas,
- output JSON Schemas,
- scope mapping,
- side-effect metadata,
- policy gate configuration,
- error mapping,
- Generative UI component examples,
- local runtime instructions,
- hosted runtime manifest,
- artifact metadata,
- readiness report.

### 4.3 Pipeline

```mermaid
flowchart LR
  Workflow["Workflow definition"] --> OpenAPI["Generated OpenAPI"]
  OpenAPI --> Curate["Tool curation"]
  Evidence["Repo/UI evidence"] --> Curate
  Auth["Target auth wrapper"] --> Curate
  Curate --> Schemas["Tool schemas"]
  Schemas --> UI["Generative UI metadata"]
  UI --> Bundle["MCP bundle artifact"]
  Bundle --> Local["Local runtime"]
  Bundle --> Hosted["Hosted runtime"]
```

## 5. Tool Curation Principles

Current implementation note (TP-014): `packages/generators` exports `generateMcpBundle`/`validateMcpBundle` for deterministic mock-first MCP artifact generation from TP-013 OpenAPI documents. Generated bundles include manifest, tools, tool map, schemas, policy config, hosted/local manifests, and `x_khanect` lineage; validators enforce unique snake_case tool names (<=64 chars), required scopes, readiness, side-effect/confirmation policy, artifact lineage, hosted artifact pinning, and the `status`/`meta` tool output envelope.

Khanect should not expose every detected endpoint as an MCP tool.

A tool is generated when:

- it maps to a user-described workflow goal,
- operation purpose is clear,
- request schema is known enough for safe agent use,
- output schema is useful to caller,
- scopes can be assigned,
- side effect level is declared,
- forbidden actions can be enforced,
- readiness gate meets minimum threshold.

Tool should not be generated when:

- route purpose is ambiguous,
- request body contains unknown destructive fields,
- auth requirement is unknown,
- verification contradicts generated schema,
- output cannot be normalized,
- action is destructive and no confirmation/policy can protect it.

## 6. Tool Naming

### 6.1 Format

Preferred format:

```text
<domain>_<verb>_<object>
```

Examples:

- `crm_create_contact`
- `crm_find_contact`
- `crm_update_deal_stage`
- `billing_get_invoice`
- `support_create_ticket`

Rules:

- lowercase snake_case,
- max 64 characters,
- stable across artifact patch versions,
- unique within MCP server,
- verb describes business action,
- avoid generic names like `submit_form` or `call_api`,
- avoid internal route names unless user-facing.

### 6.2 Operation ID alignment

When generated from OpenAPI, tool name should match `operationId` unless:

- OpenAPI operation ID is unclear,
- multiple operations compose one workflow tool,
- tool would collide with existing tool,
- safer business wording is needed.

If renamed, store mapping:

```json
{
  "tool_name": "crm_create_contact",
  "source_operation_id": "contacts_create",
  "workflow_id": "wf_123",
  "artifact_id": "art_openapi_123"
}
```

## 7. Tool Definition Schema

### 7.1 Tool manifest

```json
{
  "name": "crm_create_contact",
  "title": "Create CRM contact",
  "description": "Creates a CRM contact using validated contact fields. Use when the user explicitly wants a new contact created.",
  "version": "1.0.0",
  "input_schema": {
    "$ref": "#/schemas/CreateContactInput"
  },
  "output_schema": {
    "$ref": "#/schemas/ToolOutputEnvelope"
  },
  "required_scopes": ["contacts.create"],
  "side_effect": "create_record",
  "confirmation_required": false,
  "readiness": "ready_hosted",
  "x_khanect": {
    "workflow_id": "wf_123",
    "scan_id": "scan_123",
    "openapi_artifact_id": "art_openapi_123",
    "mcp_artifact_id": "art_mcp_123",
    "confidence": 0.86,
    "evidence_refs": [
      "repo:src/routes/contacts.ts:createContact",
      "ui:https://app.example-crm.com/contacts/new"
    ]
  }
}
```

### 7.2 Required tool fields

| Field                   | Required | Purpose                                                             |
| ----------------------- | -------: | ------------------------------------------------------------------- |
| `name`                  |      yes | Stable MCP tool name.                                               |
| `title`                 |      yes | Human-readable label.                                               |
| `description`           |      yes | Agent-facing usage guidance.                                        |
| `version`               |      yes | Tool contract version.                                              |
| `input_schema`          |      yes | JSON Schema for validated input.                                    |
| `output_schema`         |      yes | JSON Schema for normalized output.                                  |
| `required_scopes`       |      yes | Scope gate.                                                         |
| `side_effect`           |      yes | Runtime safety classification.                                      |
| `confirmation_required` |      yes | Whether caller/user confirmation needed.                            |
| `readiness`             |      yes | `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`. |
| `x_khanect`             |      yes | Evidence and artifact lineage.                                      |

## 8. Side Effect Model

| Side effect        | Meaning                               |      Confirmation default |
| ------------------ | ------------------------------------- | ------------------------: |
| `read_only`        | Reads data only.                      |                        no |
| `create_record`    | Creates new record.                   |      no, unless sensitive |
| `update_record`    | Updates existing record.              |                     maybe |
| `send_message`     | Sends email/SMS/chat/invite.          |                       yes |
| `trigger_workflow` | Triggers automation/job.              |                       yes |
| `delete_record`    | Deletes or archives data.             | yes; beta usually blocked |
| `billing_action`   | Changes billing/subscription/payment. | yes; beta usually blocked |
| `unknown`          | Side effect unclear.                  |                   blocked |

Runtime policy gate uses this classification before execution.

## 9. Input Schema Requirements

Input schemas must:

- be valid JSON Schema,
- specify required fields,
- include descriptions for all fields,
- include examples for common values,
- constrain enums, formats, min/max where known,
- distinguish synthetic/test values from production values where relevant,
- exclude secrets,
- exclude auth tokens/cookies,
- avoid catch-all `object` unless unavoidable,
- support safe validation errors.

### 9.1 Input schema example

```json
{
  "$id": "https://schemas.khanect.dev/tools/crm_create_contact.input.json",
  "type": "object",
  "additionalProperties": false,
  "required": ["first_name", "last_name", "email"],
  "properties": {
    "first_name": {
      "type": "string",
      "minLength": 1,
      "maxLength": 80,
      "description": "Contact first name."
    },
    "last_name": {
      "type": "string",
      "minLength": 1,
      "maxLength": 80,
      "description": "Contact last name."
    },
    "email": {
      "type": "string",
      "format": "email",
      "maxLength": 254,
      "description": "Contact email address. Must be explicitly provided by the user or safe test input."
    },
    "company": {
      "type": "string",
      "maxLength": 120,
      "description": "Optional company name."
    },
    "tags": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "string",
        "maxLength": 40
      },
      "description": "Optional contact tags."
    },
    "confirm_create": {
      "type": "boolean",
      "description": "Set true when caller has confirmed contact creation if policy requires confirmation."
    }
  },
  "examples": [
    {
      "first_name": "Ava",
      "last_name": "Patel",
      "email": "ava.patel@example.com",
      "company": "Acme Inc",
      "tags": ["lead"]
    }
  ]
}
```

## 10. Output Envelope

All tools return one normalized envelope.

### 10.1 Success envelope

```json
{
  "status": "success",
  "data": {
    "record": {
      "id": "cnt_123",
      "type": "contact",
      "display_name": "Ava Patel"
    }
  },
  "ui": {
    "type": "record_card",
    "version": "1.0",
    "title": "Contact created",
    "subtitle": "Ava Patel · ava.patel@example.com",
    "components": []
  },
  "meta": {
    "tool": "crm_create_contact",
    "workflow_id": "wf_123",
    "scan_id": "scan_123",
    "artifact_id": "art_mcp_123",
    "artifact_version": "v3",
    "readiness": "ready_hosted",
    "confidence": 0.86,
    "side_effect": "create_record",
    "request_id": "req_123",
    "duration_ms": 842
  }
}
```

### 10.2 Error envelope

```json
{
  "status": "error",
  "error": {
    "code": "target.validation_failed",
    "message": "The email address is already in use.",
    "recoverable": true,
    "retryable": false,
    "fields": {
      "email": "already_exists"
    },
    "next_action": "Ask user for a different email address."
  },
  "ui": {
    "type": "form_error",
    "version": "1.0",
    "title": "Contact was not created",
    "message": "This email already belongs to another contact.",
    "fields": [
      {
        "name": "email",
        "label": "Email",
        "message": "Already exists",
        "severity": "error"
      }
    ]
  },
  "meta": {
    "tool": "crm_create_contact",
    "workflow_id": "wf_123",
    "artifact_id": "art_mcp_123",
    "request_id": "req_123"
  }
}
```

### 10.3 Confirmation envelope

```json
{
  "status": "needs_confirmation",
  "data": {
    "proposed_action": {
      "tool": "crm_update_deal_stage",
      "side_effect": "update_record",
      "summary": "Move deal Acme Renewal to Closed Won."
    }
  },
  "ui": {
    "type": "confirmation",
    "version": "1.0",
    "title": "Confirm deal update",
    "message": "This will update deal stage in Example CRM.",
    "severity": "warning",
    "actions": [
      {
        "id": "confirm",
        "label": "Update deal",
        "style": "primary",
        "requires": {
          "field": "confirm_update",
          "value": true
        }
      },
      {
        "id": "cancel",
        "label": "Cancel",
        "style": "secondary"
      }
    ]
  },
  "meta": {
    "tool": "crm_update_deal_stage",
    "request_id": "req_123"
  }
}
```

### 10.4 Envelope JSON Schema

```json
{
  "$id": "https://schemas.khanect.dev/mcp/tool-output-envelope.json",
  "type": "object",
  "required": ["status", "meta"],
  "additionalProperties": false,
  "properties": {
    "status": {
      "type": "string",
      "enum": ["success", "error", "needs_confirmation", "partial"]
    },
    "data": {
      "type": "object",
      "description": "Machine-readable normalized result."
    },
    "ui": {
      "$ref": "#/definitions/GenerativeUI"
    },
    "error": {
      "$ref": "#/definitions/ToolError"
    },
    "meta": {
      "$ref": "#/definitions/ToolMeta"
    }
  },
  "definitions": {
    "ToolError": {
      "type": "object",
      "required": ["code", "message", "recoverable"],
      "properties": {
        "code": { "type": "string" },
        "message": { "type": "string" },
        "recoverable": { "type": "boolean" },
        "retryable": { "type": "boolean" },
        "fields": { "type": "object" },
        "next_action": { "type": "string" }
      }
    },
    "ToolMeta": {
      "type": "object",
      "required": ["tool", "request_id"],
      "properties": {
        "tool": { "type": "string" },
        "workflow_id": { "type": "string" },
        "scan_id": { "type": "string" },
        "artifact_id": { "type": "string" },
        "artifact_version": { "type": "string" },
        "readiness": {
          "type": "string",
          "enum": ["needs_setup", "blocked", "partial", "ready_local", "ready_hosted"]
        },
        "confidence": { "type": "number", "minimum": 0, "maximum": 1 },
        "side_effect": { "type": "string" },
        "request_id": { "type": "string" },
        "duration_ms": { "type": "integer", "minimum": 0 }
      }
    },
    "GenerativeUI": {
      "type": "object",
      "required": ["type", "version", "title"],
      "properties": {
        "type": { "type": "string" },
        "version": { "type": "string" },
        "title": { "type": "string" },
        "subtitle": { "type": "string" },
        "message": { "type": "string" },
        "components": { "type": "array", "items": { "type": "object" } },
        "actions": { "type": "array", "items": { "type": "object" } },
        "fallback_text": { "type": "string" }
      }
    }
  }
}
```

## 11. Generative UI Protocol

Current implementation note (TP-014): `packages/generative-ui` exports deterministic metadata helpers that create and validate `khanect.generative_ui_examples` artifacts from generated MCP tool definitions. Supported component names match this spec (`record_card`, `records_table`, `form_error`, `confirmation`, `status_panel`, `metric_grid`, `timeline`, `artifact_preview`, `fallback_text`); generated examples include fallback text, accessibility hints, policy metadata, required scopes, readiness, side-effect metadata, and confirmation requirements. The package uses local TypeScript validators only; it does not execute UI code or call external services.

Generative UI payloads describe what happened and how agent clients can render it. They are not privileged execution code.

Rules:

- UI payload must be pure data, not executable JavaScript.
- Always include readable fallback text.
- Use stable component types.
- Include labels and accessibility hints.
- Never include secrets.
- Do not expose raw cookies, tokens, or auth headers.
- Prefer business entities over internal IDs.
- Include status/severity where relevant.
- Keep payload bounded; large tables must paginate or summarize.

## 12. UI Component Types

### 12.1 Component matrix

| Type               | Purpose                    | Common fields                             |
| ------------------ | -------------------------- | ----------------------------------------- |
| `record_card`      | One entity result.         | title, subtitle, fields, badges, actions. |
| `records_table`    | Multiple entities.         | columns, rows, row_actions, pagination.   |
| `form_error`       | Validation failure.        | fields, message, next_action.             |
| `confirmation`     | Confirm risky side effect. | severity, actions, proposed_action.       |
| `status_panel`     | Scan/tool progress state.  | status, steps, current_step.              |
| `metric_grid`      | Usage/business metrics.    | metrics, period.                          |
| `timeline`         | Events/audit/progress.     | events.                                   |
| `artifact_preview` | Patch/spec/report preview. | files, checks, commands.                  |
| `fallback_text`    | Minimal renderer.          | text.                                     |

### 12.2 Status and severity

Statuses:

- `success`,
- `info`,
- `warning`,
- `error`,
- `blocked`,
- `pending`,
- `running`.

Severities:

- `neutral`,
- `success`,
- `warning`,
- `danger`.

Map to design system tokens, not hardcoded colors.

## 13. UI Schemas

### 13.1 Record card schema

```json
{
  "$id": "https://schemas.khanect.dev/ui/record-card.json",
  "type": "object",
  "required": ["type", "version", "title", "fields", "fallback_text"],
  "additionalProperties": false,
  "properties": {
    "type": { "const": "record_card" },
    "version": { "type": "string" },
    "title": { "type": "string" },
    "subtitle": { "type": "string" },
    "status": { "type": "string" },
    "badges": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["label"],
        "properties": {
          "label": { "type": "string" },
          "variant": {
            "type": "string",
            "enum": ["neutral", "success", "warning", "danger"]
          }
        }
      }
    },
    "fields": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["label", "value"],
        "properties": {
          "label": { "type": "string" },
          "value": { "type": ["string", "number", "boolean", "null"] },
          "format": {
            "type": "string",
            "enum": ["text", "email", "url", "date", "datetime", "currency", "number"]
          }
        }
      }
    },
    "actions": {
      "type": "array",
      "items": { "$ref": "#/definitions/UIAction" }
    },
    "fallback_text": { "type": "string" }
  },
  "definitions": {
    "UIAction": {
      "type": "object",
      "required": ["id", "label", "style"],
      "properties": {
        "id": { "type": "string" },
        "label": { "type": "string" },
        "style": {
          "type": "string",
          "enum": ["primary", "secondary", "danger", "link"]
        },
        "href": { "type": "string" }
      }
    }
  }
}
```

### 13.2 Records table schema

```json
{
  "$id": "https://schemas.khanect.dev/ui/records-table.json",
  "type": "object",
  "required": ["type", "version", "title", "columns", "rows", "fallback_text"],
  "additionalProperties": false,
  "properties": {
    "type": { "const": "records_table" },
    "version": { "type": "string" },
    "title": { "type": "string" },
    "subtitle": { "type": "string" },
    "columns": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["key", "label"],
        "properties": {
          "key": { "type": "string" },
          "label": { "type": "string" },
          "format": { "type": "string" },
          "align": { "type": "string", "enum": ["left", "right", "center"] }
        }
      }
    },
    "rows": {
      "type": "array",
      "maxItems": 50,
      "items": {
        "type": "object",
        "required": ["id", "cells"],
        "properties": {
          "id": { "type": "string" },
          "cells": { "type": "object" },
          "badges": { "type": "array", "items": { "type": "object" } },
          "actions": { "type": "array", "items": { "type": "object" } }
        }
      }
    },
    "pagination": {
      "type": "object",
      "properties": {
        "has_more": { "type": "boolean" },
        "next_cursor": { "type": ["string", "null"] }
      }
    },
    "fallback_text": { "type": "string" }
  }
}
```

### 13.3 Confirmation schema

```json
{
  "$id": "https://schemas.khanect.dev/ui/confirmation.json",
  "type": "object",
  "required": ["type", "version", "title", "message", "severity", "actions", "fallback_text"],
  "additionalProperties": false,
  "properties": {
    "type": { "const": "confirmation" },
    "version": { "type": "string" },
    "title": { "type": "string" },
    "message": { "type": "string" },
    "severity": { "type": "string", "enum": ["neutral", "warning", "danger"] },
    "proposed_action": {
      "type": "object",
      "properties": {
        "tool": { "type": "string" },
        "side_effect": { "type": "string" },
        "summary": { "type": "string" },
        "record_ids": { "type": "array", "items": { "type": "string" } }
      }
    },
    "actions": {
      "type": "array",
      "minItems": 2,
      "items": {
        "type": "object",
        "required": ["id", "label", "style"],
        "properties": {
          "id": { "type": "string" },
          "label": { "type": "string" },
          "style": {
            "type": "string",
            "enum": ["primary", "secondary", "danger"]
          },
          "requires": { "type": "object" }
        }
      }
    },
    "fallback_text": { "type": "string" }
  }
}
```

### 13.4 Status panel schema

```json
{
  "$id": "https://schemas.khanect.dev/ui/status-panel.json",
  "type": "object",
  "required": ["type", "version", "title", "status", "steps", "fallback_text"],
  "properties": {
    "type": { "const": "status_panel" },
    "version": { "type": "string" },
    "title": { "type": "string" },
    "status": {
      "type": "string",
      "enum": ["pending", "running", "success", "warning", "error", "blocked"]
    },
    "current_step": { "type": "string" },
    "steps": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["id", "label", "status"],
        "properties": {
          "id": { "type": "string" },
          "label": { "type": "string" },
          "status": { "type": "string" },
          "message": { "type": "string" }
        }
      }
    },
    "fallback_text": { "type": "string" }
  }
}
```

### 13.5 Artifact preview schema

```json
{
  "$id": "https://schemas.khanect.dev/ui/artifact-preview.json",
  "type": "object",
  "required": ["type", "version", "title", "artifact", "checks", "fallback_text"],
  "properties": {
    "type": { "const": "artifact_preview" },
    "version": { "type": "string" },
    "title": { "type": "string" },
    "artifact": {
      "type": "object",
      "required": ["id", "kind", "version"],
      "properties": {
        "id": { "type": "string" },
        "kind": { "type": "string" },
        "version": { "type": "string" }
      }
    },
    "files": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "path": { "type": "string" },
          "change": { "type": "string", "enum": ["create", "modify", "delete"] }
        }
      }
    },
    "checks": {
      "type": "object",
      "properties": {
        "schema_valid": { "type": "boolean" },
        "conflicts_known": { "type": "boolean" },
        "requires_confirmation": { "type": "boolean" }
      }
    },
    "commands": { "type": "array", "items": { "type": "string" } },
    "fallback_text": { "type": "string" }
  }
}
```

## 14. CRM Examples

### 14.1 Record card

```json
{
  "type": "record_card",
  "version": "1.0",
  "title": "Contact created",
  "subtitle": "Ava Patel · ava.patel@example.com",
  "status": "success",
  "badges": [
    {
      "label": "New contact",
      "variant": "success"
    }
  ],
  "fields": [
    {
      "label": "Name",
      "value": "Ava Patel",
      "format": "text"
    },
    {
      "label": "Email",
      "value": "ava.patel@example.com",
      "format": "email"
    },
    {
      "label": "Company",
      "value": "Acme Inc",
      "format": "text"
    }
  ],
  "actions": [
    {
      "id": "open_contact",
      "label": "Open contact",
      "style": "link",
      "href": "https://app.example-crm.com/contacts/cnt_123"
    }
  ],
  "fallback_text": "Created contact Ava Patel with email ava.patel@example.com."
}
```

### 14.2 Records table

```json
{
  "type": "records_table",
  "version": "1.0",
  "title": "Matching contacts",
  "subtitle": "3 contacts found for Acme",
  "columns": [
    {
      "key": "name",
      "label": "Name",
      "format": "text"
    },
    {
      "key": "email",
      "label": "Email",
      "format": "email"
    },
    {
      "key": "company",
      "label": "Company",
      "format": "text"
    }
  ],
  "rows": [
    {
      "id": "cnt_123",
      "cells": {
        "name": "Ava Patel",
        "email": "ava.patel@example.com",
        "company": "Acme Inc"
      },
      "badges": [
        {
          "label": "Lead",
          "variant": "neutral"
        }
      ],
      "actions": [
        {
          "id": "open",
          "label": "Open",
          "style": "link",
          "href": "https://app.example-crm.com/contacts/cnt_123"
        }
      ]
    }
  ],
  "pagination": {
    "has_more": false,
    "next_cursor": null
  },
  "fallback_text": "Found 3 contacts for Acme. First result: Ava Patel."
}
```

### 14.3 Confirmation

```json
{
  "type": "confirmation",
  "version": "1.0",
  "title": "Send follow-up email?",
  "message": "This will send an email to Ava Patel from your CRM account.",
  "severity": "warning",
  "proposed_action": {
    "tool": "crm_send_followup_email",
    "side_effect": "send_message",
    "summary": "Send follow-up email to ava.patel@example.com.",
    "record_ids": ["cnt_123"]
  },
  "actions": [
    {
      "id": "confirm",
      "label": "Send email",
      "style": "primary",
      "requires": {
        "field": "confirm_send",
        "value": true
      }
    },
    {
      "id": "cancel",
      "label": "Cancel",
      "style": "secondary"
    }
  ],
  "fallback_text": "Confirmation required before sending follow-up email to Ava Patel."
}
```

### 14.4 Form error

```json
{
  "type": "form_error",
  "version": "1.0",
  "title": "Contact was not created",
  "message": "Fix the highlighted fields and try again.",
  "fields": [
    {
      "name": "email",
      "label": "Email",
      "message": "This email already exists.",
      "severity": "error"
    }
  ],
  "fallback_text": "Contact was not created because email already exists."
}
```

### 14.5 Status panel

```json
{
  "type": "status_panel",
  "version": "1.0",
  "title": "Contact workflow readiness",
  "status": "running",
  "current_step": "browser_verifying",
  "steps": [
    {
      "id": "openapi_generating",
      "label": "Generate OpenAPI",
      "status": "success"
    },
    {
      "id": "mcp_generating",
      "label": "Generate MCP tools",
      "status": "success"
    },
    {
      "id": "browser_verifying",
      "label": "Verify in browser",
      "status": "running"
    }
  ],
  "fallback_text": "Workflow verification is running. Current step: browser verification."
}
```

## 15. Runtime Behavior

Generated MCP servers must:

- validate input before target interaction,
- check caller auth and scopes,
- enforce policy gate,
- require confirmation for risky side effects,
- call target-site auth wrapper without exposing secrets,
- normalize target-site errors,
- return structured data and UI payloads,
- record usage events,
- record audit events for sensitive actions,
- avoid logging secrets,
- expose version metadata,
- support health check.

Hosted MCP runtime additionally must:

- meter traffic by project/MCP server/tool,
- enforce plan limits,
- support pause/resume,
- support rollback,
- isolate server credentials,
- pin artifact version,
- enforce readiness gates,
- support revocation of target auth connection.

## 16. Runtime Request Flow

```mermaid
sequenceDiagram
  participant Client as MCP Client
  participant Runtime as MCP Runtime
  participant Policy as Policy Gate
  participant Auth as Target Auth Wrapper
  participant Target as Target SaaS
  participant Audit as Usage/Audit

  Client->>Runtime: tools/call crm_create_contact
  Runtime->>Runtime: validate input schema
  Runtime->>Policy: check scopes + side effect + readiness
  Policy-->>Runtime: allow
  Runtime->>Auth: get scoped credential by secret_ref
  Auth-->>Runtime: scoped credential handle
  Runtime->>Target: execute workflow/API call
  Target-->>Runtime: target response
  Runtime->>Audit: usage + audit event
  Runtime-->>Client: ToolOutputEnvelope + UI
```

## 17. Auth, Scopes, And Policy Gate

### 17.1 Scope check

Every tool declares `required_scopes`. Runtime checks:

- caller token has required scope,
- MCP server is active,
- target auth connection is active,
- tool belongs to published artifact version,
- project/tenant matches MCP server record.

### 17.2 Policy decision schema

```json
{
  "decision": "allow",
  "tool": "crm_create_contact",
  "required_scopes": ["contacts.create"],
  "granted_scopes": ["contacts.create", "contacts.read"],
  "side_effect": "create_record",
  "confirmation_required": false,
  "readiness": "ready_hosted",
  "reasons": []
}
```

Blocked decision:

```json
{
  "decision": "block",
  "tool": "crm_send_followup_email",
  "required_scopes": ["contacts.email.send"],
  "granted_scopes": ["contacts.read"],
  "side_effect": "send_message",
  "confirmation_required": true,
  "readiness": "ready_hosted",
  "reasons": ["missing_scope", "confirmation_missing"]
}
```

### 17.3 Confirmation rules

Confirmation required when:

- side effect is `send_message`, `delete_record`, `billing_action`, or `unknown`,
- policy marks workflow as risky,
- target action affects many records,
- caller provided ambiguous instruction,
- generated confidence below hosted threshold but manual override is allowed.

Beta should block destructive actions unless explicitly in scope and verified.

## 18. Error Taxonomy

| Code                                | Meaning                               | Recoverable |
| ----------------------------------- | ------------------------------------- | ----------: |
| `input.validation_failed`           | Tool input invalid.                   |         yes |
| `auth.missing_scope`                | Caller lacks required scope.          |       maybe |
| `auth.target_connection_missing`    | Target auth not configured.           |         yes |
| `auth.target_connection_expired`    | Target auth expired/revoked.          |         yes |
| `policy.confirmation_required`      | Risky action needs confirmation.      |         yes |
| `policy.unsafe_operation_blocked`   | Forbidden/destructive action blocked. |          no |
| `runtime.readiness_gate_failed`     | Tool not ready for requested runtime. |         yes |
| `target.validation_failed`          | Target rejected fields.               |         yes |
| `target.not_found`                  | Target record missing.                |       maybe |
| `target.rate_limited`               | Target rate limit.                    |         yes |
| `target.unavailable`                | Target unavailable.                   |         yes |
| `runtime.transient_error`           | Internal retryable error.             |         yes |
| `runtime.artifact_version_mismatch` | Client/runtime version conflict.      |         yes |

## 19. Compatibility Rules

- Tool schemas remain backward-compatible within a published major version.
- Adding optional input fields is allowed.
- Adding optional output fields is allowed.
- Removing or renaming fields requires major version bump.
- Changing required scope requires new artifact version and user review.
- Changing side effect level requires readiness re-evaluation.
- Hosted runtime pins artifact version.
- Local runtime warns when newer artifact exists.
- Generated OpenAPI and MCP artifact versions must be traceable.

## 20. Local Runtime Contract

Local MCP bundle includes generated bundle JSON with:

```text
.khanect/
  generated/
    mcp-bundle.json
    ui-examples.json
    README.md
```

Current beta implementation note (TP-017/Phase 5): `packages/mcp-runtime` loads `khanect.mcp_bundle` JSON from object or file path, validates tool shape and unique names, exposes safe tool summaries, and returns deterministic mock invocation envelopes. `packages/mcp-server` wraps the official `@modelcontextprotocol/sdk` server and exposes `tools/list` plus `tools/call` over stdio. `apps/local-mcp` re-exports the SDK-backed server facade. `apps/cli`/`packages/cli-core` expose `khanect mcp tools --bundle <file>`, `khanect mcp call <tool> --bundle <file> --input '{...}' [--confirm|-y]`, and `khanect mcp run --bundle <file>` with stable local behavior. `khanect mcp run <tool>` remains a legacy alias for one-shot calls.

Local runtime must:

- load generated bundle JSON without executing generated code,
- avoid committing or printing secrets,
- reject secret-like input keys (`token`, `secret`, `password`, `cookie`, `authorization`, API keys),
- expose clear tool listing and policy status output,
- expose MCP `tools/list` and `tools/call` through the official TypeScript SDK,
- include request IDs and artifact/workflow/scan lineage in envelopes,
- enforce confirmation for risky side effects before mock invocation,
- block destructive beta actions such as `delete_record` and `billing_action`,
- keep hosted Streamable HTTP transport separate from local stdio server scope.

## 21. Hosted Runtime Contract

Hosted MCP record references:

- MCP server ID,
- artifact ID/version,
- project/website/workflow,
- endpoint URL,
- scopes,
- target auth connection,
- policy gate settings,
- status,
- usage metering settings.

Hosted runtime must reject calls when:

- MCP server paused/archived,
- artifact version missing,
- readiness below `ready_hosted`,
- target auth expired/revoked,
- plan limit exceeded,
- caller lacks scope,
- policy gate blocks side effect.

## 22. MCP Resources And UI Assets

MCP resources can expose non-secret artifacts and UI assets.

Allowed resources:

- read-only generated OpenAPI spec,
- tool manifest,
- UI schema catalog,
- usage/readiness summary,
- public/static UI asset references.

Disallowed resources:

- secrets,
- raw cookies,
- bearer tokens,
- private target data dumps,
- full logs with sensitive values,
- unrestricted artifact storage paths.

If MCP Apps/resource-linked UI is used, UI resource must be:

- versioned,
- sandbox-safe,
- non-secret,
- deterministic for given result,
- backed by fallback text.

## 23. Fallback Behavior

Every tool response must be useful without rich UI rendering.

Fallback rules:

- `ui.fallback_text` required for all UI payloads.
- If UI schema invalid, return data + fallback text.
- If client cannot render table/card, return concise markdown summary.
- If action needs confirmation, fallback must clearly say confirmation required.
- If error occurs, fallback must include safe next action.

Example:

```json
{
  "type": "fallback_text",
  "version": "1.0",
  "text": "Created contact Ava Patel with email ava.patel@example.com."
}
```

## 24. Accessibility And Design Rules

Generative UI renderers should follow `docs/07-design-system.md`.

Requirements:

- use semantic labels,
- avoid color-only status,
- keep titles concise,
- provide field labels,
- truncate long values safely,
- preserve keyboard-accessible action order,
- map severities to design tokens,
- support light/dark themes,
- show loading/disabled states for action UIs,
- never nest cards inside cards.

Status language should be direct:

- good: `Contact created`, `Verification blocked`, `Authentication expired`,
- avoid: vague success/failure copy without next action.

## 25. Usage And Audit Events

Each hosted MCP call should create usage event:

```json
{
  "project_id": "proj_123",
  "website_id": "web_123",
  "mcp_server_id": "mcp_123",
  "workflow_id": "wf_123",
  "tool_name": "crm_create_contact",
  "status": "succeeded",
  "latency_ms": 842,
  "billable": true,
  "metadata": {
    "side_effect": "create_record",
    "artifact_version": "v3"
  }
}
```

Sensitive or state-changing MCP calls should create audit event:

```json
{
  "actor_user_id": "usr_123",
  "project_id": "proj_123",
  "website_id": "web_123",
  "resource_type": "mcp_tool_call",
  "resource_id": "mcp_123:crm_create_contact:req_123",
  "action": "mcp.tool_called",
  "metadata": {
    "tool_name": "crm_create_contact",
    "side_effect": "create_record",
    "artifact_version": "v3",
    "status": "succeeded"
  }
}
```

Audit metadata must not include raw input when input may contain personal/sensitive data. Store redacted summaries.

## 26. Rate Limits

Hosted MCP limits apply by:

- MCP server,
- project,
- caller/token,
- tool,
- billing plan,
- target-site upstream limits.

Rate-limited tool response:

```json
{
  "status": "error",
  "error": {
    "code": "target.rate_limited",
    "message": "Target CRM rate limit reached.",
    "recoverable": true,
    "retryable": true,
    "next_action": "Retry after 60 seconds."
  },
  "ui": {
    "type": "status_panel",
    "version": "1.0",
    "title": "CRM rate limit reached",
    "status": "warning",
    "steps": [
      {
        "id": "retry",
        "label": "Retry after 60 seconds",
        "status": "pending"
      }
    ],
    "fallback_text": "CRM rate limit reached. Retry after 60 seconds."
  },
  "meta": {
    "tool": "crm_create_contact",
    "request_id": "req_123"
  }
}
```

## 27. Security Requirements

- Validate all tool inputs before execution.
- Enforce scopes before target interaction.
- Enforce readiness before hosted publish and runtime call.
- Do not expose raw target credentials to agents.
- Store secrets through secret manager/KMS; MCP gets secret refs/handles only.
- Redact logs, errors, UI payloads, usage metadata.
- Require confirmation or block risky side effects.
- Bind hosted runtime calls to MCP server/project, not caller-provided tenant IDs.
- Support pause/revoke/rollback controls.
- Write audit logs for sensitive actions.
- Respect forbidden actions from workflow intake.

## 28. Validation And Test Requirements

MCP artifact validation must check:

- tool names valid and unique,
- input schemas valid,
- output envelope schema valid,
- UI schemas valid,
- required scopes declared,
- side effect declared,
- generated examples validate,
- target auth connection exists when needed,
- readiness gates pass,
- fallback text exists,
- local runtime starts,
- hosted runtime policy gate can load manifest.

Example validation report:

```json
{
  "artifact_id": "art_mcp_123",
  "status": "passed",
  "checks": [
    {
      "id": "tool_names_unique",
      "status": "passed"
    },
    {
      "id": "input_schemas_valid",
      "status": "passed"
    },
    {
      "id": "ui_examples_valid",
      "status": "passed"
    },
    {
      "id": "readiness_ready_hosted",
      "status": "passed"
    }
  ]
}
```

## 29. Readiness Gates

### 29.1 `ready_local`

MCP artifact can be `ready_local` when:

- generated OpenAPI validates,
- tool schemas validate,
- local server scaffold builds/starts,
- required environment variables documented,
- fallback text exists,
- unsafe operations blocked or require confirmation,
- limitations are documented.

### 29.2 `ready_hosted`

MCP artifact can be `ready_hosted` when:

- `ready_local` passes,
- browser verification evidence exists or approved exception recorded,
- target auth wrapper is active,
- scopes are mapped,
- policy gate config passes validation,
- audit/usage event paths configured,
- plan/rate-limit controls configured,
- hosted runtime health check passes.

## 30. Acceptance Criteria

MCP/generative UI implementation is beta-ready when:

1. Scanner generates workflow-level MCP tools from generated OpenAPI and evidence.
2. Tools include valid names, descriptions, input schemas, output schemas, scopes, side effects, readiness, lineage.
3. Output envelope validates for success, error, confirmation, and partial responses.
4. UI payloads validate against component schemas.
5. Every UI payload includes fallback text.
6. Runtime validates input before target interaction.
7. Runtime checks scopes, policy, readiness, and target auth state.
8. Hosted runtime records usage and audit events.
9. Hosted runtime supports pause, rollback, revocation, rate limits.
10. Local runtime can run generated server from CLI-applied patch.
11. Sensitive values never appear in UI payloads, logs, or errors.
12. MCP artifacts are versioned and backward-compatible rules are enforced.
13. Readiness gates prevent unsafe hosted publish.
14. Examples cover record card, table, confirmation, form error, status panel, artifact preview.

## 31. Open Questions

1. Which MCP SDK/runtime package ships first for generated local servers?
2. Does beta hosted MCP use OAuth 2.1 from day one or scoped integration tokens first?
3. Which MCP clients must be supported in beta acceptance tests?
4. Should Khanect emit MCP Apps/resource-linked HTML widgets, pure JSON UI, or both?
5. What maximum UI payload size should hosted runtime enforce?
6. Which side effects are fully blocked in beta?
7. What exact schema registry/versioning format should be used?
8. Should usage events store redacted input summaries or only tool metadata?
9. What confidence threshold changes tool readiness from `partial` to `ready_local`?
10. How should multi-step workflows map to one tool vs multiple tools?

## 32. Milestone 1 Website Readiness Compatibility Boundary

Website Readiness is a separate target module, not a replacement for SaaS Action Readiness MCP behavior. Existing generated MCP/Generative UI descriptions and mock runtime notes above remain SaaS Action Readiness/current-history material unless separately evidenced. This section adds no tool, endpoint, client support, or runtime implementation.

Future Website Readiness may provide **evidence-only diagnosis** to a human or customer-controlled agent: profile/version, capability axes, evidence freshness, diagnostic score, mandatory-gate verdicts, limitations, local rejection evidence, observed deployed facts, likely impact, unknown source location where unavailable, discovery instructions, desired end state, and rerun verification criteria. Under [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), Website Readiness MCP tools and skills never edit customer repositories, generate/apply patches, execute remediation shell commands, merge, or deploy. Customer-controlled agent owns repository changes. Website Readiness gate status is not permission to execute SaaS actions or proof of an exact source file/outcome. Existing MCP patch/application material above remains SaaS Action Readiness/current-history material.

Mandatory gates govern Website Readiness assessment eligibility; diagnostic score never rescues failed/unavailable gate. Unknown, stale, blocked, or error mandatory evidence is non-passing. Chromium-only evidence remains partial and non-passing for affected browser-dependent gates while Firefox or WebKit evidence is absent. These are target design rules in [validation contract](website-readiness/validation-contract.md), not current MCP runtime proof.

No universal model/client guarantee exists. Named client or generated-skill/adapter support requires executable capability-matrix evidence, freshness/environment, and release approval under [ADR-014](adr/ADR-014-agent-skill-adapter-support-matrix.md). Browser coverage remains target-only; no client, ranking, indexing, citation, security/compliance/WCAG, production-safety, automatic deployment, or unqualified Lighthouse-100 claim is permitted. [Claims policy](website-readiness/claims-policy.md) controls wording.
