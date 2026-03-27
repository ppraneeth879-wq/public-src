# QauliumHub Backend Design (Option 1: Existing Git Forge on AWS)

## 1. Scope and Principles

QauliumHub backend uses an existing Git forge (Forgejo/Gitea preferred for lean ops; GitLab possible for enterprise controls) as the source of truth for repositories, branches, commits, and permissions.

QauliumHub backend services are additive:

- repository browsing and metadata APIs for frontend
- quantum-aware indexing and metadata extraction
- circuit preview generation and artifact delivery

Out of scope for MVP:

- replacing forge Git API
- custom Git object storage implementation
- interactive web IDE commits and merges

## 2. High-Level Architecture

```text
                          +-------------------------+
                          |        Frontend         |
                          |      React /hub UI      |
                          +-----------+-------------+
                                      |
                                      | HTTPS + JWT
                                      v
+------------------+       +----------+-------------+        +----------------------+
|  Cognito / OIDC  +------>+   QauliumHub API      +------->+ Forgejo/Gitea API    |
|  (or Forge SSO)  |       | (BFF + AuthZ checks)  |        | (repos, tree, file)  |
+------------------+       +-----+------------+----+        +----------+-----------+
                                  |            |                        |
                                  |            | webhook events         |
                                  |            +------------------------+
                                  |                                    |
                                  v                                    v
                        +---------+-----------+               +---------+---------+
                        |   Metadata Store    |               | Git Repo Storage  |
                        |  (Postgres primary) |               | EFS/NFS backing   |
                        +---------+-----------+               +-------------------+
                                  |
                                  | async jobs
                                  v
                        +---------+-----------+      +-------------------+
                        | SQS/Event Queue     +----->+ Indexer/Workers   |
                        +---------+-----------+      | parse circuits,   |
                                  |                  | generate previews |
                                  v                  +---------+---------+
                        +---------+-----------+                |
                        | S3 (previews/artif.)|<---------------+
                        +---------+-----------+
                                  |
                                  v
                           CloudFront (optional)
```

## 3. AWS Services

| Area             | Primary Service                | Why                                        |
| ---------------- | ------------------------------ | ------------------------------------------ |
| Runtime          | ECS Fargate (MVP) or EKS (V2+) | Fast deployment with horizontal scale      |
| Ingress          | ALB + ACM TLS                  | Path-based routing, TLS termination        |
| Edge Security    | AWS WAF                        | OWASP rules, rate-based rules              |
| Forge storage    | EFS (multi-AZ)                 | Shared filesystem for forge repo data      |
| Relational data  | RDS PostgreSQL                 | Strong consistency, relational metadata    |
| Object artifacts | S3 + SSE-KMS                   | Circuit previews, cached artifacts         |
| Async queue      | SQS                            | Durable webhook-to-worker decoupling       |
| Orchestration    | Step Functions (optional)      | Long multi-step extraction pipelines       |
| Serverless jobs  | Lambda (optional)              | Small transforms/notifications             |
| Search           | OpenSearch (optional)          | Full-text code and circuit metadata search |
| Identity         | Cognito (or forge-native OIDC) | SSO + JWT claims                           |
| Audit logs       | CloudWatch + S3 archive        | Traceability and compliance                |
| CDN              | CloudFront (optional)          | Low-latency preview delivery               |

## 4. Core Data Flows

### 4.1 Push webhook -> queue -> indexer -> metadata DB -> S3 preview

1. Developer pushes to forge repo.
2. Forge emits webhook to QauliumHub ingress endpoint.
3. Webhook service validates signature, normalizes payload, stores ingestion event record.
4. Event is enqueued to SQS (`hub-index-events`).
5. Indexer workers consume event and fetch changed paths via forge API.
6. Quantum file detector identifies circuit files (`.qasm`, `.qasm3`, `.cirq`, `.qml`, selected `.py`).
7. Parser extracts stats (qubits, depth, gate counts, two-qubit gates, gate breakdown).
8. Preview renderer generates PNG/SVG preview; uploads to S3 (`s3://qauliumhub-previews/...`).
9. Metadata writer updates Postgres tables (`repo_assets`, `circuit_metadata`, `artifact_index`).
10. API serves metadata and preview URL to frontend.

### 4.2 Frontend repo browsing -> QauliumHub API -> forge API

1. Frontend calls QauliumHub endpoints (`/api/hub/repos/...`).
2. API validates bearer token and resolves caller identity.
3. API checks caller repo access via cached policy + forge permission API fallback.
4. API fetches tree/file content from forge and enriches with local metadata from Postgres.
5. API returns normalized response shape for UI.

## 5. API Specification

Base path: `/api/hub`

Authentication:

- Required for all endpoints except health checks.
- Bearer JWT from Cognito or OIDC provider.

Common headers:

- `Authorization: Bearer <token>`
- `X-Request-Id` (optional, echoed)

### 5.1 GET /api/hub/me

Returns current user and org context.

Response 200:

```json
{
  "userId": "u_123",
  "username": "ada.l",
  "displayName": "Ada Lovelace",
  "orgs": ["qaulium-labs", "quantum-foundry"]
}
```

Errors:

- `401` invalid/expired token
- `403` account disabled

### 5.2 GET /api/hub/repos?query=&sort=&visibility=

List repositories visible to caller.

Query params:

- `query` (string, optional)
- `sort` (`updated` | `name`)
- `visibility` (`public` | `internal` | `private`)

Response 200:

```json
[
  {
    "owner": "qaulium-labs",
    "name": "quantum-finance-primitives",
    "visibility": "private",
    "primaryLanguage": "Python",
    "updatedAt": "2026-03-15T10:04:00.000Z",
    "badgeCounts": {
      "circuits": 12,
      "models": 4,
      "runs": 21
    }
  }
]
```

Errors:

- `400` invalid query params
- `401` unauthorized
- `429` rate limited

### 5.3 POST /api/hub/repos

Create repository (delegates to forge create-repo API).

Request:

```json
{
  "owner": "qaulium-labs",
  "name": "new-quantum-repo",
  "description": "Research circuits",
  "visibility": "private"
}
```

Response 201:

```json
{
  "owner": "qaulium-labs",
  "name": "new-quantum-repo",
  "visibility": "private",
  "defaultBranch": "main",
  "cloneUrls": {
    "https": "https://git.qauliumhub.io/qaulium-labs/new-quantum-repo.git",
    "ssh": "git@git.qauliumhub.io:qaulium-labs/new-quantum-repo.git"
  }
}
```

Errors:

- `400` bad payload
- `401` unauthorized
- `403` no create permission in owner namespace
- `409` repo already exists

### 5.4 GET /api/hub/repos/{owner}/{repo}

Fetch repository metadata.

Response 200:

```json
{
  "owner": "qaulium-labs",
  "name": "quantum-finance-primitives",
  "visibility": "private",
  "description": "Hybrid quantum-classical experiments",
  "defaultBranch": "main",
  "branches": ["main", "release/2026-q1"],
  "cloneUrls": {
    "https": "https://git.qauliumhub.io/qaulium-labs/quantum-finance-primitives.git",
    "ssh": "git@git.qauliumhub.io:qaulium-labs/quantum-finance-primitives.git"
  }
}
```

Errors:

- `401`, `403`, `404`

### 5.5 GET /api/hub/repos/{owner}/{repo}/tree?ref=&path=

List tree entries at path.

Response 200:

```json
[
  { "type": "dir", "name": "circuits", "path": "circuits" },
  { "type": "file", "name": "README.md", "path": "README.md", "size": 1431 }
]
```

Errors:

- `400` invalid path/ref
- `401`, `403`, `404`

### 5.6 GET /api/hub/repos/{owner}/{repo}/file?ref=&path=

Return file content and content type.

Response 200:

```json
{
  "path": "circuits/pricing.qasm",
  "contentType": "text/x-qasm",
  "encoding": "utf-8",
  "content": "OPENQASM 2.0;\ninclude \"qelib1.inc\";\n..."
}
```

Errors:

- `400` invalid params
- `401`, `403`, `404`
- `413` file too large (return truncated policy metadata)

### 5.7 GET /api/hub/repos/{owner}/{repo}/circuit-metadata?ref=&path=

Return extracted circuit stats.

Response 200:

```json
{
  "qubits": 5,
  "depth": 18,
  "gates": 42,
  "twoQubitGates": 9,
  "gateBreakdown": {
    "h": 6,
    "cx": 9,
    "rz": 14,
    "measure": 5
  },
  "indexedAt": "2026-03-15T08:19:24.001Z"
}
```

Errors:

- `401`, `403`, `404` metadata not ready/not a circuit
- `409` parse in progress

### 5.8 GET /api/hub/repos/{owner}/{repo}/circuit-preview?ref=&path=

Return preview URL.

Response 200:

```json
{
  "url": "https://cdn.qauliumhub.io/previews/qaulium-labs/quantum-finance-primitives/main/circuits/pricing.png",
  "expiresAt": "2026-03-15T12:00:00.000Z"
}
```

Errors:

- `401`, `403`, `404`

### 5.9 GET /api/hub/repos/{owner}/{repo}/pull-requests?state=

Return pull request (or merge request) summaries normalized for the Hub UI.

Query params:

- `state` (`open` | `closed` | `all`, optional, default `open`)

Response 200:

```json
[
  {
    "id": "pr-482",
    "title": "Refine transpilation path for pricing.qasm",
    "author": "ada.l",
    "state": "open",
    "updatedAt": "2026-03-15T09:14:00.000Z",
    "comments": 4
  }
]
```

Errors:

- `401`, `403`, `404`

### 5.10 GET /api/hub/repos/{owner}/{repo}/issues?state=

Return issue summaries normalized for the Hub UI.

Query params:

- `state` (`open` | `closed` | `all`, optional, default `open`)

Response 200:

```json
[
  {
    "id": "issue-991",
    "title": "Support QASM include path rewriting",
    "author": "team-hub",
    "severity": "high",
    "status": "open",
    "updatedAt": "2026-03-15T08:45:00.000Z"
  }
]
```

Errors:

- `401`, `403`, `404`

### 5.11 POST /api/hub/repos/{owner}/{repo}/branches/ensure-working

Create or return a user-scoped working branch used for write operations.

Request:

```json
{
  "baseRef": "main",
  "username": "ada.l"
}
```

Response 200:

```json
{
  "ref": "qauliumhub/ada.l/main",
  "created": true
}
```

Errors:

- `400` invalid branch input
- `401`, `403`, `404`

### 5.12 PUT /api/hub/repos/{owner}/{repo}/file

Create or update a file and auto-commit.

Request:

```json
{
  "ref": "qauliumhub/ada.l/main",
  "path": "circuits/new_experiment.qasm",
  "content": "OPENQASM 3; ...",
  "message": "Update circuits/new_experiment.qasm",
  "author": "ada.l"
}
```

Response 200:

```json
{
  "path": "circuits/new_experiment.qasm",
  "ref": "qauliumhub/ada.l/main",
  "commit": {
    "id": "c_ab12cd34",
    "message": "Update circuits/new_experiment.qasm"
  }
}
```

Errors:

- `400` invalid path/content
- `413` file too large for inline editor policy
- `401`, `403`, `404`

### 5.13 DELETE /api/hub/repos/{owner}/{repo}/file?ref=&path=&message=

Delete a file or directory path recursively and auto-commit.

Response 200:

```json
{
  "deleted": ["circuits/old.qasm"],
  "ref": "qauliumhub/ada.l/main",
  "commit": {
    "id": "c_ef56gh78",
    "message": "Delete circuits/old.qasm"
  }
}
```

Errors:

- `400` invalid path
- `404` path not found
- `401`, `403`

### 5.14 DELETE /api/hub/repos/{owner}/{repo}

Delete repository. Must be protected by explicit confirmation in frontend UX.

Response 200:

```json
{
  "success": true
}
```

Errors:

- `401`, `403`, `404`

### 5.15 GET /api/hub/repos/{owner}/{repo}/commits?ref=&limit=

Return branch commit timeline for Hub activity panel.

Response 200:

```json
[
  {
    "id": "c_ab12cd34",
    "ref": "qauliumhub/ada.l/main",
    "message": "Update circuits/new_experiment.qasm",
    "author": "ada.l",
    "changedPaths": ["circuits/new_experiment.qasm"],
    "committedAt": "2026-03-15T15:00:00.000Z"
  }
]
```

Errors:

- `400` invalid query
- `401`, `403`, `404`

## 6. Error Model

All non-2xx responses follow:

```json
{
  "error": {
    "code": "REPO_NOT_FOUND",
    "message": "Repository not found or access denied",
    "requestId": "8f7f3e9f-d767-4f8f-8f5b-dbb0a1771f77"
  }
}
```

Suggested codes:

- `UNAUTHORIZED`
- `FORBIDDEN`
- `INVALID_ARGUMENT`
- `REPO_NOT_FOUND`
- `FILE_NOT_FOUND`
- `RATE_LIMITED`
- `INTERNAL_ERROR`

## 7. Auth and Authorization

## 7.1 Identity options

Option A (recommended for AWS-managed auth):

- Cognito User Pool + enterprise IdP federation (SAML/OIDC).
- QauliumHub API validates JWT using Cognito JWK.

Option B:

- Forge-native OIDC (if forge is identity provider).

## 7.2 Access verification

Authorization pipeline per request:

1. Verify JWT signature and claims (`sub`, `email`, `groups`, `exp`).
2. Resolve repo scope request (`owner/repo`).
3. Check access cache (short TTL, e.g. 60s).
4. On cache miss, call forge permission endpoint.
5. Apply additional QauliumHub policy constraints (org-level feature flags, data residency if needed).

Principles:

- deny by default
- read/write scopes separated
- audit all denied access attempts

## 8. Storage Model

### 8.1 Git repos

Primary choice: forge stores repositories on EFS.

- Pros: simple operationally, durable, shared across instances.
- Cons: can become IO bottleneck at very high scale.

Alternative (future): object-backed Git storage with caching layer.

### 8.2 Metadata and artifacts

- Metadata DB: PostgreSQL (RDS)
  - Reason: relational joins across repos, refs, files, metadata versions, ACL overlays.
  - Strong transactional updates for indexing status.
- Artifacts and previews: S3 with SSE-KMS encryption.
  - Object keys include tenant/owner/repo/ref/path hash.
  - Signed URLs for private previews.

Potential DynamoDB use (optional):

- high-throughput event deduplication table
- short-lived indexing job state cache

## 9. Operational Concerns

### 9.1 Reliability

- Multi-AZ RDS and EFS.
- ECS services across 2-3 AZs.
- SQS dead-letter queues for failed indexing events.
- Idempotent webhook processing via delivery ID dedupe key.

### 9.2 Rate limiting and abuse controls

- ALB + WAF rate rules.
- Per-user and per-token API quotas.
- Path-level safeguards for file fetch size and binary content limits.

### 9.3 Observability and audit

- Structured JSON logs with `requestId`, `userId`, `repo`, `action`.
- CloudWatch dashboards for p95 latency, error rates, queue lag.
- CloudTrail + immutable S3 log archive for security events.

### 9.4 Backup and DR

- RDS automated backups + PITR.
- EFS backup policy with retention tiers.
- S3 versioning + lifecycle to Glacier for preview artifacts.
- Documented RTO/RPO targets by tier.

### 9.5 Cost controls

- S3 lifecycle expiration for stale previews.
- Worker autoscaling by queue depth.
- OpenSearch optional and disabled by default in MVP.
- Separate dev/stage/prod accounts with budgets and alerts.

## 10. Multi-Tenancy Notes

Current target: organization-scoped tenancy with soft isolation.

Future hard isolation options:

- per-tenant S3 prefixes + KMS keys
- tenant-aware row-level security in Postgres
- dedicated forge instances for regulated tenants

## 11. Suggested Data Model (Postgres)

```text
users(id, external_sub, username, display_name, created_at)
orgs(id, slug, name)
repo_registry(id, forge_repo_id, owner_slug, name, visibility, default_branch, updated_at)
repo_acl_cache(id, repo_id, user_id, permission, expires_at)
repo_assets(id, repo_id, ref, path, kind, sha, size, updated_at)
circuit_metadata(id, asset_id, qubits, depth, gates, two_qubit_gates, gate_breakdown_json, indexed_at)
preview_artifacts(id, asset_id, s3_key, etag, width, height, created_at)
index_events(id, delivery_id, repo_id, ref, status, created_at, processed_at)
```

## 12. Deployment Topology (MVP)

```text
[Internet]
   |
[CloudFront] (optional)
   |
[ALB + WAF]
   |
+-----------------------------+
| ECS Service: Hub API (BFF)  |
| ECS Service: Webhook ingest |
| ECS Service: Index workers  |
+-----------------------------+
   |           |          |
 [RDS]       [SQS]      [S3]
   |
 [Forgejo/Gitea on ECS/EC2 + EFS]
```

## 13. Security Baseline

- TLS everywhere (in transit encryption).
- KMS encryption for S3, RDS, and secrets.
- Secrets Manager for forge tokens, DB credentials, webhook secrets.
- IAM least privilege roles per service.
- Signed webhook verification and replay-window checks.

## 14. Roadmap

## MVP (V1)

- Forge integration for repo list/tree/file APIs
- Basic authn/authz integration
- Circuit metadata extraction for `.qasm` and `.qasm3`
- S3 preview generation and retrieval endpoint
- Basic observability and DLQ handling

## V2

- Incremental indexing by commit diff
- Better Python/Cirq/QML parsers
- OpenSearch-backed code/circuit search
- richer run metadata linkage and status timeline
- stronger cache + permission reconciliation

## V3

- Multi-tenant hard isolation options
- policy engine integration (OPA/Cedar)
- enterprise compliance features (tenant CMK, eDiscovery hooks)
- advanced preview rendering and comparison views

## 15. Open Decisions

1. Forge choice: Forgejo/Gitea vs GitLab based on enterprise requirements.
2. ECS vs EKS for long-term platform standardization.
3. Whether to introduce OpenSearch at V1 or defer to V2 for cost reasons.
4. Signed URL duration and CDN cache invalidation strategy for previews.

## 16. Frontend Integration Contract (Current Hub MVP)

The `/hub` frontend route now expects a BFF contract that is Forgejo/Gitea-compatible and does not require Git internals reimplementation.

### 16.1 Client contract currently used by the frontend

- `getCurrentUser()` -> `GET /api/hub/me`
- `listRepos({ query, sort, visibility })` -> `GET /api/hub/repos`
- `getRepoDetails(owner, repo)` -> `GET /api/hub/repos/{owner}/{repo}`
- `getRepoTree(owner, repo, { ref, path })` -> `GET /api/hub/repos/{owner}/{repo}/tree`
- `getFile(owner, repo, { ref, path })` -> `GET /api/hub/repos/{owner}/{repo}/file`
- `getPullRequests(owner, repo, { state })` -> `GET /api/hub/repos/{owner}/{repo}/pull-requests`
- `getIssues(owner, repo, { state })` -> `GET /api/hub/repos/{owner}/{repo}/issues`
- `getCircuitMetadata(owner, repo, { ref, path })` -> `GET /api/hub/repos/{owner}/{repo}/circuit-metadata`
- `getCircuitPreview(owner, repo, { ref, path })` -> `GET /api/hub/repos/{owner}/{repo}/circuit-preview`
- `createRepo(payload)` -> `POST /api/hub/repos`
- `deleteRepo(owner, repo)` -> `DELETE /api/hub/repos/{owner}/{repo}`
- `ensureWriteBranch(owner, repo, payload)` -> `POST /api/hub/repos/{owner}/{repo}/branches/ensure-working`
- `createOrUpdateFile(owner, repo, payload)` -> `PUT /api/hub/repos/{owner}/{repo}/file`
- `deletePath(owner, repo, { ref, path, message })` -> `DELETE /api/hub/repos/{owner}/{repo}/file`
- `listCommits(owner, repo, { ref, limit })` -> `GET /api/hub/repos/{owner}/{repo}/commits`

### 16.2 Auth mode

Current frontend mode is bearer-token based with a mock token field to prepare for Cognito/OIDC integration.

Expected header:

- `Authorization: Bearer <token>`

### 16.3 Forge mapping guidance

QauliumHub BFF should map forge-native objects to normalized Hub responses:

- Forge repository list -> `GET /repos` normalized `owner/name/visibility/badgeCounts`
- Forge tree/list API -> `type/name/path/size`
- Forge file contents API -> `path/contentType/encoding/content`
- Forge PR/MR APIs -> normalized `id/title/author/state/comments/updatedAt`
- Forge issue APIs -> normalized `id/title/author/severity/status/updatedAt`

This keeps frontend behavior stable while allowing Forgejo/Gitea/GitLab adapters behind the BFF.

### 16.4 Edge-case policy baseline

- Path traversal and forbidden fragments must be blocked (`..`, absolute paths, `.git` internals).
- Inline editor file size should be capped (frontend currently assumes ~512KB ceiling for safety).
- Destructive repo deletion requires explicit typed confirmation in UI.
- Write operations default to a user-scoped working branch rather than mutating default branch directly.
- Each write action is committed with message, author, and changed paths for reproducibility.
