# Quanta VS Backend Documentation

## 1. Purpose

This document is the canonical backend reference for the full Quanta VS website.

It covers:

- the current runtime behavior implemented by the frontend
- the production backend architecture required for the full product
- API boundaries for every shipped route
- data models, storage, security, observability, and deployment guidance
- gaps between the current frontend and the production backend target

This document supersedes subsystem-only notes when there is overlap.

Current website routes in scope:

- `/` - core quantum IDE and visual circuit builder
- `/notebook` - Qaulium Lab notebook workspace
- `/cloud` - Qaulium Cloud job submission and results workspace
- `/hub` - QauliumHub repository explorer and metadata workspace

## 2. Current State Summary

The codebase is currently a frontend-first product with mixed execution models.

### 2.1 Route status matrix

| Route       | Current behavior                            | Current persistence                     | Current backend dependency       | Production backend needed                           |
| ----------- | ------------------------------------------- | --------------------------------------- | -------------------------------- | --------------------------------------------------- |
| `/`         | Fully client-side quantum composer          | Browser `localStorage` sessions         | None                             | Yes                                                 |
| `/notebook` | In-browser notebook with Pyodide web worker | Browser `localStorage` notebook library | None                             | Optional for MVP, required for team/cloud workflows |
| `/cloud`    | Mock cloud job lifecycle                    | In-memory session state only            | None                             | Yes                                                 |
| `/hub`      | Mock repo explorer, optional live REST mode | Browser token storage only              | Optional `/api/hub` in live mode | Yes                                                 |

### 2.2 Current frontend behavior that affects backend design

1. The core IDE stores workspace sessions in browser storage through `src/engine/sessions.js`.
2. The notebook route executes Python locally in `src/engine/notebookKernelWorker.js` through Pyodide loaded in a web worker.
3. Qaulium Cloud currently uses seeded mock jobs and a mock execution timeline from `src/engine/qauliumCloud.js`.
4. QauliumHub currently uses a Forgejo-style client contract in `src/engine/qauliumHub.js`, with a mock mode and an optional live REST mode.
5. The AI assistant panel is currently rule-based UI logic and local store mutations only; it does not call a backend model service yet.

### 2.3 Current product gap

The website builds and runs successfully, but most backend capabilities described by the product vision are not yet implemented. The backend therefore must be designed as a staged migration path, not as a clean-slate rewrite that breaks current local-first behavior.

## 3. Product Domains

The backend must support five logical product domains.

### 3.1 Workspace domain

Supports the main IDE route:

- circuits
- session snapshots
- templates
- import/export jobs
- analysis and verification
- collaboration and sharing

### 3.2 Notebook domain

Supports the notebook route:

- notebook documents
- notebook metadata
- kernel sessions
- cell execution logs
- package environments
- notebook artifacts

### 3.3 Cloud execution domain

Supports managed remote execution:

- job submission
- artifact storage
- queueing and orchestration
- real-time status
- provider adapters
- billing and quotas later

### 3.4 Hub domain

Supports repository-aware workflows:

- repository browsing
- file content access
- write operations on working branches
- PR and issue summaries
- circuit metadata extraction
- preview generation
- indexing pipelines

### 3.5 AI domain

Supports future assistant and co-scientist flows:

- chat completions
- tool orchestration
- retrieval over user assets
- action suggestions
- audit logging and policy control

## 4. Recommended High-Level Architecture

Use a modular service architecture with a thin API gateway or BFF layer in front of domain services.

```text
Browser Frontend
  -> Edge CDN + WAF
  -> API Gateway / BFF
     -> Auth Service
     -> Workspace Service
     -> Notebook Service
     -> Cloud Jobs Service
     -> Hub Service
     -> AI Service
     -> Realtime Gateway

Shared platform services
  -> PostgreSQL
  -> DynamoDB or equivalent key-value store
  -> Redis cache
  -> S3 object storage
  -> Queue/Event bus
  -> Worker fleet
  -> Observability stack
```

### 4.1 Recommended infrastructure split

- Edge: CloudFront or equivalent CDN, TLS termination, WAF, rate limiting
- Public API: API Gateway or ALB-backed BFF
- Synchronous compute: Lambda or containerized API services
- Asynchronous compute: SQS plus ECS/Fargate workers or Kubernetes jobs
- Durable object storage: S3
- Relational metadata: PostgreSQL
- Low-latency status and queue metadata: DynamoDB or Redis depending workload
- Realtime updates: WebSocket gateway or Server-Sent Events service

### 4.2 Why this split fits the product

Quanta VS mixes three very different workloads:

- low-latency UI and metadata requests
- medium-duration API workflows such as notebook saves and repository previews
- long-running compute workloads such as simulation, transpilation, AI inference orchestration, and indexer pipelines

One database and one service is not sufficient if the platform is expected to scale.

## 5. Shared Backend Responsibilities

These responsibilities apply across the whole website.

### 5.1 Authentication and identity

Recommended identity options:

- Amazon Cognito for product-owned authentication
- OIDC integration for enterprise tenants
- Forge-native SSO passthrough for QauliumHub if a forge is used as the system of record

Required capabilities:

- access tokens and refresh tokens
- user profile and organization membership
- RBAC or ABAC permissions
- audit-friendly request identity propagation
- service-to-service identity using IAM or workload identity

### 5.2 Authorization model

Minimum permission scopes:

- `workspace:read`
- `workspace:write`
- `notebook:read`
- `notebook:write`
- `cloud:submit`
- `cloud:read`
- `cloud:admin`
- `hub:read`
- `hub:write`
- `ai:chat`
- `ai:admin`

### 5.3 Shared object storage

Use object storage for:

- exported circuits
- uploaded cloud attachments
- notebook imports and exports
- generated previews
- job bundles
- execution logs too large for database storage
- cached AI retrieval artifacts

Bucket separation is recommended:

- `quanta-workspace-assets`
- `quanta-notebook-artifacts`
- `quanta-cloud-inputs`
- `quanta-cloud-results`
- `quanta-hub-previews`
- `quanta-audit-archive`

### 5.4 Shared observability

Required from day one:

- structured logs with request IDs
- per-route latency metrics
- worker job metrics
- tracing across API, queue, and worker boundaries
- audit logs for repo writes, cloud submissions, notebook execution starts, and AI tool actions

### 5.5 Shared error model

All APIs should return a consistent error shape.

```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Repository not found.",
    "requestId": "req_01JXYZ...",
    "details": null
  }
}
```

Standard error codes:

- `UNAUTHORIZED`
- `FORBIDDEN`
- `VALIDATION_FAILED`
- `RESOURCE_NOT_FOUND`
- `CONFLICT`
- `RATE_LIMITED`
- `PAYLOAD_TOO_LARGE`
- `DEPENDENCY_FAILURE`
- `INTERNAL_ERROR`

## 6. Core IDE Backend for `/`

## 6.1 Current frontend implementation

The main IDE route currently manages circuit state and UI state locally.

Important frontend facts:

- circuit graph and undo/redo live in Zustand stores
- simulation is local in the browser
- code generation is local
- session save/open uses browser `localStorage`
- no network request is required today

### 6.2 Production backend responsibilities

The backend for `/` should support:

- user-owned and team-owned workspaces
- persistent sessions across devices
- shareable links and published circuit snapshots
- circuit version history
- collaboration and comments later
- server-side analysis jobs for large circuits
- export generation for heavy assets such as publication-quality images and PDFs

### 6.3 Recommended service boundaries

- Workspace Service
- Circuit Analysis Service
- Export Service
- Share Link Service

### 6.4 Recommended API surface

Base path: `/v1/workspaces`

Key endpoints:

- `POST /v1/workspaces`
- `GET /v1/workspaces`
- `GET /v1/workspaces/{workspaceId}`
- `PATCH /v1/workspaces/{workspaceId}`
- `DELETE /v1/workspaces/{workspaceId}`
- `POST /v1/workspaces/{workspaceId}/snapshots`
- `GET /v1/workspaces/{workspaceId}/snapshots`
- `GET /v1/workspaces/{workspaceId}/snapshots/{snapshotId}`
- `POST /v1/workspaces/{workspaceId}/analysis`
- `POST /v1/workspaces/{workspaceId}/exports`
- `POST /v1/workspaces/{workspaceId}/share-links`

### 6.5 Workspace snapshot schema

```json
{
  "workspaceId": "ws_01JXYZ",
  "title": "Untitled circuit",
  "circuit": {
    "numQubits": 3,
    "numClassical": 3,
    "qubits": [],
    "gates": [],
    "customOperations": [],
    "circuitNotes": [],
    "bookmarks": []
  },
  "ui": {
    "showGatePanel": true,
    "showBottomPanels": true,
    "gatePanelWidth": 258,
    "bottomPanelHeight": 320,
    "activeViz": "qsphere",
    "codeLanguage": "qasm"
  },
  "simulation": {
    "shots": 1024,
    "backend": "statevector",
    "noiseEnabled": false,
    "noiseModel": "ideal",
    "noiseStrength": 1.0
  },
  "updatedAt": "2026-03-16T00:00:00Z"
}
```

### 6.6 Storage recommendation

- PostgreSQL for workspaces, sharing, collaboration metadata
- S3 for large exported assets
- Redis for collaboration presence and transient locks

## 7. Notebook Backend for `/notebook`

## 7.1 Current frontend implementation

The notebook route is currently local-first.

Important frontend facts:

- notebook documents are stored in browser `localStorage`
- code execution runs in a web worker using Pyodide
- there is no server-side kernel today
- `.ipynb` import/export is supported in the browser

### 7.2 Production backend responsibilities

Keep the current local Pyodide mode as a zero-dependency execution tier, but add optional remote notebook infrastructure for:

- persistent notebook documents beyond browser storage
- synchronized notebooks across devices
- larger Python environments and package installs
- long-running executions
- restricted enterprise environments
- artifact retention and sharing

### 7.3 Recommended service boundaries

- Notebook Document Service
- Kernel Gateway Service
- Remote Kernel Worker Pool
- Artifact Service

### 7.4 Recommended execution modes

1. Local mode

- uses browser Pyodide only
- no backend compute cost
- ideal for education and quick demos

2. Managed remote kernel mode

- uses remote isolated Python kernels
- required for heavier notebooks, package installs, and collaboration

### 7.5 Recommended API surface

Base paths:

- `/v1/notebooks`
- `/v1/kernels`

Endpoints:

- `POST /v1/notebooks`
- `GET /v1/notebooks`
- `GET /v1/notebooks/{notebookId}`
- `PUT /v1/notebooks/{notebookId}`
- `DELETE /v1/notebooks/{notebookId}`
- `POST /v1/notebooks/{notebookId}/import`
- `GET /v1/notebooks/{notebookId}/export`
- `POST /v1/kernels`
- `POST /v1/kernels/{kernelId}/execute`
- `GET /v1/kernels/{kernelId}/variables`
- `POST /v1/kernels/{kernelId}/restart`
- `DELETE /v1/kernels/{kernelId}`

### 7.6 Notebook document schema

```json
{
  "notebookId": "nb_01JXYZ",
  "name": "Qaulium Lab Notes.ipynb",
  "path": "workspace/Qaulium Lab Notes.ipynb",
  "trusted": true,
  "kernel": {
    "mode": "local-pyodide",
    "displayName": "Python 3"
  },
  "metadata": {},
  "cells": [
    {
      "id": "cell_01",
      "type": "code",
      "source": "print('hello')",
      "outputs": [],
      "executionCount": 1,
      "metadata": {}
    }
  ]
}
```

### 7.7 Remote kernel architecture

```text
Notebook UI
  -> Kernel Gateway API
     -> Kernel Session Registry
     -> Realtime channel
     -> Isolated Python worker
        -> package cache
        -> temp artifact store
```

Implementation options:

- Jupyter kernel gateway compatible architecture
- container-per-kernel isolation on ECS or Kubernetes
- idle timeout and quota enforcement

### 7.8 Security requirements

- strict filesystem isolation per kernel
- outbound network policy by workspace or tenant
- package allowlist or mirror support for managed environments
- notebook trust model for HTML outputs
- execution logs retained for audit in managed mode

## 8. Cloud Backend for `/cloud`

## 8.1 Current frontend implementation

The cloud page currently simulates a cloud platform entirely in the frontend.

Important frontend facts:

- templates are hardcoded in `src/engine/qauliumCloud.js`
- job creation is mock-only
- progress, logs, metrics, and artifacts are simulated
- there is no real provider integration yet

### 8.2 Production responsibilities

Qaulium Cloud should be the managed execution plane for:

- circuit validation
- simulator execution
- large shot jobs
- notebook-linked compute
- provider-specific runs
- results artifact packaging
- usage tracking and quotas

### 8.3 Recommended AWS architecture

- API Gateway for public API
- Cognito for auth
- Lambda for request validation and lightweight work
- SQS for queueing
- Step Functions for orchestrated jobs
- ECS/Fargate for heavy execution
- S3 for artifacts
- DynamoDB for job metadata and progress
- CloudWatch for logs and metrics

### 8.4 Execution lanes

1. Lightweight lane

- small circuits
- low shot count preview jobs
- syntax validation
- transpilation-only runs
- static analysis

2. Heavy lane

- tensor network or density matrix workloads
- large shot counts
- provider adapter calls
- long-running optimization workflows

### 8.5 Recommended API surface

Base path: `/v1/cloud`

Endpoints:

- `POST /v1/cloud/jobs`
- `GET /v1/cloud/jobs`
- `GET /v1/cloud/jobs/{jobId}`
- `GET /v1/cloud/jobs/{jobId}/logs`
- `POST /v1/cloud/jobs/{jobId}/rerun`
- `POST /v1/cloud/uploads/presign`
- `GET /v1/cloud/templates`
- `GET /v1/cloud/providers`
- `GET /v1/cloud/artifacts/{artifactId}`

### 8.6 Job request schema

```json
{
  "title": "Bell State Scan",
  "templateId": "bell-state-scan",
  "code": "OPENQASM 3.0; ...",
  "notes": "Validate entanglement behavior under light noise.",
  "attachments": [
    {
      "name": "hamiltonian.json",
      "s3Key": "uploads/user-123/file-456.json",
      "contentType": "application/json"
    }
  ],
  "config": {
    "simulator": "statevector",
    "target": "aws-sv1-compatible",
    "queue": "interactive",
    "shots": 1024,
    "noiseModel": "ideal",
    "outputMode": "counts",
    "maxQubits": 24
  }
}
```

### 8.7 Job record schema

```json
{
  "jobId": "qcjob_01JXYZ",
  "status": "running",
  "stageLabel": "Executing quantum workload",
  "progress": 64,
  "requestSummary": {
    "simulator": "statevector",
    "target": "aws-sv1-compatible",
    "shots": 1024,
    "outputMode": "counts",
    "attachments": 1
  },
  "metrics": null,
  "summary": "Collecting counts and diagnostics.",
  "artifacts": [],
  "createdAt": "2026-03-16T00:00:00Z",
  "updatedAt": "2026-03-16T00:00:11Z"
}
```

### 8.8 Cloud realtime delivery

Supported options:

- polling via `GET /jobs/{jobId}` for MVP
- WebSocket or SSE stream for progress events in V2

Event shape:

```json
{
  "type": "job.progress",
  "jobId": "qcjob_01JXYZ",
  "status": "running",
  "progress": 67,
  "message": "Runtime statevector loaded."
}
```

### 8.9 Cloud data retention

- retain lightweight metadata in database
- store large logs and result bundles in object storage
- apply TTL rules to transient artifacts
- allow user pinning for important runs

## 9. Hub Backend for `/hub`

## 9.1 Current frontend implementation

The Hub page already has a usable service contract and optional live mode.

Important frontend facts:

- mock mode behaves like a Forge-compatible repository service
- live mode expects a REST API rooted at `/api/hub` or a configured base URL
- the page supports repo listing, tree browsing, file retrieval, file writes, branch creation, PRs, issues, commits, metadata, and previews

### 9.2 Production responsibilities

QauliumHub should act as a backend-for-frontend on top of a real Git forge.

Recommended approach:

- use Forgejo or Gitea as the repository source of truth for MVP
- keep QauliumHub APIs additive rather than reimplementing Git storage

### 9.3 Recommended high-level architecture

```text
Frontend /hub
  -> QauliumHub API
     -> Auth and permission checks
     -> Forge API proxy and normalization
     -> Metadata store lookup
     -> Preview/object storage lookup
     -> Write-branch workflow helpers

Webhook path
  Forge -> Webhook receiver -> Queue -> Indexer workers -> Metadata DB + S3 previews
```

### 9.4 Recommended API surface

Base path: `/api/hub`

Endpoints expected by the frontend contract:

- `GET /api/hub/me`
- `GET /api/hub/repos`
- `POST /api/hub/repos`
- `DELETE /api/hub/repos/{owner}/{repo}`
- `GET /api/hub/repos/{owner}/{repo}`
- `GET /api/hub/repos/{owner}/{repo}/tree`
- `GET /api/hub/repos/{owner}/{repo}/file`
- `PUT /api/hub/repos/{owner}/{repo}/file`
- `DELETE /api/hub/repos/{owner}/{repo}/file`
- `POST /api/hub/repos/{owner}/{repo}/branches/ensure-working`
- `GET /api/hub/repos/{owner}/{repo}/pull-requests`
- `GET /api/hub/repos/{owner}/{repo}/issues`
- `GET /api/hub/repos/{owner}/{repo}/commits`
- `GET /api/hub/repos/{owner}/{repo}/circuit-metadata`
- `GET /api/hub/repos/{owner}/{repo}/circuit-preview`

### 9.5 Repository list response shape

```json
[
  {
    "owner": "qaulium-labs",
    "name": "quantum-finance-primitives",
    "visibility": "private",
    "primaryLanguage": "Python",
    "updatedAt": "2026-03-16T00:00:00Z",
    "defaultBranch": "main",
    "branches": ["main", "release/2026-q1"],
    "description": "Hybrid quantum-classical experiments.",
    "badgeCounts": {
      "circuits": 12,
      "models": 4,
      "runs": 21
    }
  }
]
```

### 9.6 Circuit metadata schema

```json
{
  "qubits": 4,
  "depth": 12,
  "gates": 19,
  "twoQubitGates": 3,
  "gateBreakdown": {
    "h": 1,
    "cx": 2,
    "rz": 4,
    "measure": 4
  },
  "indexedAt": "2026-03-16T00:00:00Z"
}
```

### 9.7 Metadata pipeline

1. Push arrives in forge.
2. Forge sends webhook to Hub ingress.
3. Webhook receiver validates signature and stores event metadata.
4. Event is enqueued.
5. Indexer worker fetches changed files.
6. Quantum file detector identifies `.qasm`, `.qasm3`, selected `.py`, and future supported formats.
7. Parser extracts qubits, depth, gate counts, and format-specific metadata.
8. Preview renderer generates image or SVG previews.
9. Metadata and artifact references are written to database and object storage.

### 9.8 Write safety requirements

- never write directly to protected default branches by default
- create or reuse user-scoped working branches
- log author, request ID, and changed paths
- validate path safety and payload size before write
- support content-size limits for inline editing

## 10. AI Backend

## 10.1 Current frontend implementation

The AI panel currently mutates local state using simple prompt matching. It does not call a model, tool router, or retrieval backend.

### 10.2 Production responsibilities

The production AI backend should support:

- assistant chat for workspace actions
- retrieval over circuit history, notebooks, repo assets, and job results
- safe tool invocation for product actions
- model routing by task type and cost class
- policy enforcement, audit logs, and redaction

### 10.3 Recommended architecture

- AI Gateway service
- retrieval/index service
- tool execution service
- prompt and completion logging pipeline

Suggested endpoints:

- `POST /v1/ai/chat`
- `POST /v1/ai/actions/preview`
- `POST /v1/ai/actions/commit`
- `GET /v1/ai/conversations/{conversationId}`

### 10.4 Tool categories the AI backend should mediate

- workspace actions such as rename qubit, add note, run simulation
- notebook actions such as create cell, run cell, summarize notebook
- cloud actions such as submit job, rerun job, explain results
- hub actions such as open file, summarize PR, explain metadata

### 10.5 Safety controls

- explicit allowlist of tool actions
- per-action permission checks
- redaction of secrets before model invocation
- prompt and response retention policy by tenant setting
- human-readable audit log for destructive or write operations

## 11. Datastores

Recommended split by data shape:

### 11.1 PostgreSQL

Store:

- users and organizations
- workspaces and snapshots
- notebook metadata
- share links
- Hub metadata indexes
- AI conversation metadata
- billing and quotas later

### 11.2 DynamoDB or similar key-value store

Store:

- cloud job status
- progress checkpoints
- ephemeral execution metadata
- fast lookup records keyed by job ID

### 11.3 Redis

Store:

- transient collaboration presence
- API response caching
- rate limit counters
- kernel session heartbeats
- short-lived AI context caches

### 11.4 S3 or equivalent object storage

Store:

- cloud input bundles
- cloud output bundles
- notebook artifacts
- exported images and PDFs
- preview images
- long logs and traces

## 12. Realtime Strategy

Realtime features likely needed across the product:

- cloud job progress
- notebook kernel execution streams
- collaboration presence and cursors
- repository indexing status
- AI streaming responses

Recommended transport priority:

1. SSE for server-to-client streaming in MVP where bidirectional messaging is not required
2. WebSockets for rich collaboration and multiplexed event streams

## 13. Security Requirements

### 13.1 Baseline requirements

- TLS everywhere
- encrypted secrets management
- least-privilege service IAM
- object storage SSE-KMS or equivalent
- WAF and rate limiting on public endpoints
- structured audit logs for all write actions

### 13.2 Sensitive workflows

Pay extra attention to:

- Hub bearer tokens and forge credentials
- cloud job attachments
- notebook outputs that may contain HTML
- AI prompts that may include secrets or proprietary source
- future secure compilation and hardware-routing features

### 13.3 Secure defaults

- protected branches enforced in Hub
- private artifacts by default
- signed URLs with short expiry
- tenant isolation at storage prefix and database row level
- optional customer-managed keys for enterprise tiers

## 14. Deployment Environments

Minimum environments:

- local development
- shared development
- staging
- production

### 14.1 Local development guidance

The current frontend can already run locally with no backend dependency for `/`, `/notebook`, and `/cloud` mock mode.

Recommended local backend support:

- local Postgres
- local Redis
- local object storage emulator or dev bucket
- mock or sandbox forge instance for Hub
- optional local AI stub service

### 14.2 Suggested environment variables

Frontend:

- `VITE_QAULIUM_HUB_MODE=mock|live`
- `VITE_QAULIUM_HUB_API_BASE=/api/hub`
- `VITE_QAULIUM_CLOUD_API_BASE=/v1/cloud`
- `VITE_QAULIUM_AI_API_BASE=/v1/ai`

Backend examples:

- `DATABASE_URL`
- `REDIS_URL`
- `S3_BUCKET_WORKSPACE`
- `S3_BUCKET_CLOUD_RESULTS`
- `COGNITO_USER_POOL_ID`
- `FORGE_API_BASE_URL`
- `FORGE_WEBHOOK_SECRET`
- `AI_PROVIDER_API_KEY`

## 15. Migration Plan From Current Codebase

### Phase 1

- keep `/` local-first
- keep `/notebook` local Pyodide-first
- keep `/cloud` mock UI but introduce real REST client behind the same contract
- activate `/hub` live mode against a real `/api/hub`

### Phase 2

- add persistent workspace sync
- add remote notebook storage
- add real cloud execution and artifact APIs
- add Hub indexer workers and preview generation

### Phase 3

- add remote kernels
- add collaboration
- add AI backend with retrieval and audited tool actions
- add billing, quotas, and enterprise controls

## 16. Frontend-to-Backend Contract Gaps To Resolve

These are the highest-value contract gaps visible from the current code.

1. `/cloud` still lacks a real HTTP client and production API adapter.
2. `/hub` already has a live client contract, but the real service must match the response shapes used by the page.
3. `/` and `/notebook` are still browser-storage-first and need explicit sync APIs if cross-device persistence is required.
4. The AI panel needs a real backend contract before any model integration is possible.

## 17. Final Recommendation

Treat the current website as a strong local-first frontend with two backend-oriented feature shells:

- Qaulium Cloud is a compute backend waiting to be implemented.
- QauliumHub is a live API contract waiting to be backed by a real forge-integrated service.

The safest production path is:

1. stabilize the Hub API first, because the frontend contract already exists
2. implement the Cloud job service second, because its mock contract is clear and isolated
3. add workspace and notebook persistence next
4. add the AI backend after identity, audit logging, and tool execution controls are in place

## 18. Peer-Share Short URL Backend Plan

The frontend now supports full encoded share links with this shape:

- `/composer?share=<encodedPayload>`
- `/studio?share=<encodedPayload>`

The product target is short links:

- `/composer?s=<shareId>`
- `/studio?s=<shareId>`

### 18.1 Functional goals

- user can share a circuit using a compact URL
- receiver opens link in read-only mode by default
- receiver can duplicate to their own editable session
- no login required for opening a shared link
- link should include only circuit + simulation settings (shots/backend/noise)

### 18.2 Minimal API contract (v1)

Create share record:

- `POST /v1/share-links`
- auth: optional for anonymous mode, required if abuse controls need identity
- request body:
  - `surface`: `composer | studio`
  - `payload`: `{ v, title, circuit, settings, createdAt }`
  - `ttlDays`: optional, default 30
- response:
  - `id`: short URL-safe token (example `QvA3k9Yt`)
  - `url`: absolute share URL
  - `expiresAt`

Resolve share record:

- `GET /v1/share-links/:id`
- auth: none for public links
- response:
  - `id`
  - `payload`
  - `createdAt`
  - `expiresAt`

Optional revoke:

- `DELETE /v1/share-links/:id`
- auth: owner/admin only (if ownership is tracked)

### 18.3 Data model

Table: `share_links`

- `id` (pk, short token)
- `payload_json` (jsonb)
- `surface` (text)
- `created_at` (timestamp)
- `expires_at` (timestamp)
- `created_by` (nullable user id)
- `access_count` (int)
- `last_accessed_at` (timestamp nullable)
- `is_revoked` (bool)

Indexes:

- `share_links_expires_at_idx`
- `share_links_created_at_idx`

### 18.4 Security and abuse controls

- enforce payload size limit (for example 32 KB raw JSON)
- strict schema validation server-side before write
- random high-entropy IDs (at least 48 bits)
- per-IP and per-user rate limiting for create and resolve endpoints
- optional WAF bot filtering for anonymous traffic
- sanitize logs to avoid writing full circuit payloads in plain text

### 18.5 Lifecycle behavior

- expired or revoked IDs return `404` with stable error code
- frontend should show: "Share link unavailable or expired"
- scheduled cleanup job deletes expired rows and emits metrics

### 18.6 Frontend integration plan

Step 1:

- keep current `share=` fallback support for compatibility

Step 2:

- when user clicks Share:
  - `POST /v1/share-links`
  - copy returned `url`

Step 3:

- when route contains `s=`:
  - call `GET /v1/share-links/:id`
  - load payload in read-only mode
  - show duplicate-to-edit call-to-action

Step 4:

- optionally disable direct `share=` generation in production and keep decode only for backward compatibility

### 18.7 Operational metrics

- share link create success/error rate
- share link resolve success/error rate
- top error classes (`invalid_payload`, `expired`, `revoked`, `not_found`)
- median and p95 resolve latency
- abuse/rate-limit trigger counts
