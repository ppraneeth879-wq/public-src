# Qaulium Cloud Backend Architecture Plan

## Scope for now

This document defines the backend and AWS plan that should support the new Qaulium Cloud frontend. The current frontend is intentionally powered by mock execution state and a local service contract. The backend described here is the production path, not a requirement for the current milestone.

## Product boundary

Qaulium Cloud should behave like a managed execution layer for quantum simulation and quantum-adjacent workflows.

Core responsibilities:

- accept circuit code, notebooks, parameters, and supporting files
- validate and normalize submissions
- route jobs to lightweight or heavy execution paths
- expose real-time job state and final results
- store logs, artifacts, metrics, and visualizable outputs
- support future integrations with external simulators and hardware providers

Non-goals for the first backend phase:

- full multi-tenant billing
- complex organization administration
- real hardware scheduling logic beyond provider adapters
- notebook collaboration and live multi-user editing

## Recommended AWS architecture

### High-level services

- Amazon API Gateway: public HTTPS API entrypoint for frontend and SDK clients
- Amazon Cognito: user authentication, session tokens, optional team access later
- AWS Lambda: low-latency request validation, lightweight jobs, orchestration entrypoints
- Amazon ECS on Fargate: containerized heavy simulation and provider-adapter workloads
- Amazon SQS: durable asynchronous job queueing and workload decoupling
- Amazon Step Functions: orchestration for multi-stage heavy jobs and provider workflows
- Amazon S3: code bundles, uploads, result bundles, logs, plots, notebook artifacts
- Amazon DynamoDB: job metadata, status, progress, queue timestamps, lightweight summaries
- Amazon RDS PostgreSQL: optional later for relational reporting, billing, collaboration, and search-heavy metadata
- Amazon CloudWatch: logs, metrics, alarms, dashboards, trace correlation
- AWS IAM: least-privilege access between API, workers, queues, and storage

### Deployment split

Use two execution lanes:

1. Lightweight lane

- best for quick validation, counts generation, small statevector jobs, template previews, circuit transpilation, static analysis
- request enters API Gateway
- Lambda validates payload and decides execution class
- lightweight jobs run directly in Lambda if they fit strict memory and duration constraints
- results are written to DynamoDB and optionally S3 if artifacts exist

2. Heavy lane

- best for density matrix, tensor network, chemistry workloads, large shot counts, external provider calls, or long-running tasks
- API Gateway calls Lambda submit handler
- Lambda stores job metadata in DynamoDB and uploads payload bundle to S3
- Lambda sends message to SQS and optionally starts a Step Functions state machine
- ECS/Fargate workers pull from SQS or are invoked by Step Functions for execution
- workers stream progress updates back to DynamoDB and CloudWatch
- final artifacts land in S3 and summary fields are updated in DynamoDB

## Recommended logical architecture

```text
Frontend
  -> API Gateway
    -> Lambda submit handler
      -> DynamoDB jobs table
      -> S3 job-input bucket
      -> SQS execution queue
      -> Step Functions for orchestrated runs
        -> ECS/Fargate worker
          -> S3 results bucket
          -> DynamoDB status updates
          -> CloudWatch logs and metrics

Frontend polling or push updates
  -> API Gateway WebSocket or REST status endpoint
    -> DynamoDB job state
    -> pre-signed S3 URLs for artifacts
```

## API design

Base path suggestion:

- `/v1/cloud/jobs`
- `/v1/cloud/templates`
- `/v1/cloud/artifacts`
- `/v1/cloud/providers`

### Core endpoints

`POST /v1/cloud/jobs`

Purpose:

- create a new job from pasted code, parameter selections, and optional file references

Request body:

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

Response:

```json
{
  "jobId": "qcjob_01JXYZ",
  "status": "queued",
  "stageLabel": "Queued for execution",
  "createdAt": "2026-03-15T14:30:00Z"
}
```

`GET /v1/cloud/jobs/{jobId}`

Purpose:

- fetch the latest status, progress, summary, and artifact references for a specific job

Response:

```json
{
  "jobId": "qcjob_01JXYZ",
  "status": "running",
  "progress": 64,
  "stageLabel": "Executing quantum workload",
  "summary": "Collecting counts and diagnostics.",
  "requestSummary": {
    "simulator": "statevector",
    "target": "aws-sv1-compatible",
    "shots": 1024,
    "outputMode": "counts",
    "attachments": 1
  },
  "metrics": null,
  "artifacts": [],
  "updatedAt": "2026-03-15T14:30:11Z"
}
```

`GET /v1/cloud/jobs/{jobId}/logs`

Purpose:

- retrieve structured execution logs, ideally paginated or cursor-based for long jobs

Response:

```json
{
  "items": [
    {
      "timestamp": "2026-03-15T14:30:04Z",
      "level": "info",
      "message": "Runtime statevector loaded with ideal noise profile."
    }
  ],
  "nextCursor": null
}
```

`GET /v1/cloud/jobs`

Purpose:

- list recent jobs for the signed-in user or workspace

Supported query params:

- `status`
- `limit`
- `cursor`

`POST /v1/cloud/uploads/presign`

Purpose:

- generate pre-signed S3 upload URLs for frontend file uploads before job submission

Response:

```json
{
  "uploadUrl": "https://...",
  "s3Key": "uploads/user-123/file-456.json",
  "expiresIn": 900
}
```

`GET /v1/cloud/templates`

Purpose:

- return curated starter templates and metadata

`POST /v1/cloud/jobs/{jobId}/rerun`

Purpose:

- clone configuration and input references from a prior job into a new queued job

## Frontend integration contract

The frontend mock service should be replaced later by a client wrapper around these methods:

- `submitJob(payload): Promise<{ jobId, status, stageLabel, createdAt }>`
- `getJob(jobId): Promise<JobRecord>`
- `listJobs(params): Promise<{ items, nextCursor }>`
- `getJobLogs(jobId, cursor?): Promise<{ items, nextCursor }>`
- `presignUpload(fileMeta): Promise<{ uploadUrl, s3Key, expiresIn }>`
- `rerunJob(jobId): Promise<{ jobId, status }>`

## Job execution flow

### Lightweight jobs

Good candidates:

- very small circuits
- low shot count preview runs
- transpilation-only jobs
- syntax validation
- static analysis and gate metrics

Flow:

1. API Gateway receives request.
2. Lambda validates code, quotas, payload size, and auth context.
3. Lambda classifies the job as lightweight.
4. Lambda executes directly or invokes a thin internal simulation service.
5. Lambda stores job summary in DynamoDB.
6. Artifacts larger than DynamoDB limits are written to S3.
7. API returns a completed or near-immediate status.

### Heavy jobs

Good candidates:

- density matrix simulation
- tensor network workloads
- chemistry and VQE pipelines
- notebook workflows requiring Python dependencies
- external provider execution
- jobs above Lambda memory or timeout budgets

Flow:

1. Submit Lambda validates and writes initial job record in DynamoDB.
2. Input payload and attachments are normalized into an S3 bundle.
3. Lambda places a message on SQS with job ID and execution class.
4. Optional Step Functions state machine coordinates staging, execution, retries, and finalization.
5. Fargate worker downloads bundle, executes workload, and streams structured progress.
6. Worker writes progress checkpoints to DynamoDB.
7. Worker writes artifacts, result bundles, and plot assets to S3.
8. Worker marks job `success` or `failed`, including machine-readable error details.
9. Frontend polls status endpoint or receives push events.

## Async queue design

### Recommended queues

- `cloud-jobs-interactive`
- `cloud-jobs-priority`
- `cloud-jobs-research`
- optional provider-specific queues later, such as `cloud-jobs-ionq` or `cloud-jobs-braket`

### Queue message shape

```json
{
  "jobId": "qcjob_01JXYZ",
  "tenantId": "tenant_123",
  "executionClass": "heavy",
  "queue": "priority",
  "inputBundleKey": "jobs/qcjob_01JXYZ/input.json",
  "target": "aws-tn1-compatible",
  "requestedAt": "2026-03-15T14:30:00Z"
}
```

### Retry strategy

- use SQS redrive policies and DLQs
- mark retryable vs non-retryable worker failures explicitly
- retry transient failures such as provider timeouts or container pull issues
- avoid automatic retries for deterministic code validation failures

### Worker scaling

- scale Fargate consumers based on SQS queue depth and age-of-oldest-message
- separate lightweight and heavy worker task definitions
- cap per-tenant concurrency to avoid noisy-neighbor issues

## Result storage strategy

### DynamoDB

Store:

- job ID
- user or tenant ID
- status
- progress
- stage label
- timestamps
- request summary
- compact metrics
- dominant result summary
- artifact manifest pointers
- latest log cursor or tail snippet

Do not store:

- large raw logs
- full count distributions for large result sets
- notebook bundles
- binary artifacts

### S3

Store:

- submitted input bundle
- uploaded user assets
- raw logs and structured log archives
- JSON result bundle
- CSV counts
- PNG or SVG visualization assets
- notebooks, reports, and optional parquet outputs later

Recommended bucket layout:

```text
s3://qaulium-cloud-inputs/{tenantId}/{jobId}/...
s3://qaulium-cloud-results/{tenantId}/{jobId}/bundle.json
s3://qaulium-cloud-results/{tenantId}/{jobId}/logs/execution.log
s3://qaulium-cloud-results/{tenantId}/{jobId}/artifacts/counts.csv
```

### Retention

- inputs: shorter retention for raw uploads unless explicitly saved
- results: configurable retention tiers by plan or workspace
- logs: move to S3 Glacier or expire based on compliance needs

## Authentication and authorization

Recommended first phase:

- Amazon Cognito user pools for auth
- JWT validation at API Gateway or Lambda authorizer
- tenant-aware claims for workspace scoping
- per-job ownership checks inside Lambda and API handlers

Authorization requirements:

- users can only list and fetch their own jobs or workspace jobs
- artifact download URLs should be pre-signed and short-lived
- uploads should be bound to authenticated identity and expected MIME types

Optional later:

- SSO with SAML or OIDC for enterprise customers
- role-based access for admin, operator, viewer, and researcher roles

## Scaling considerations

### API layer

- API Gateway handles bursty frontend traffic well for submit and polling workloads
- introduce caching for templates and provider metadata
- if job polling becomes chatty, move to WebSocket push or Server-Sent Events via API Gateway or AppSync

### Compute

- keep Lambda for validation and fast-path jobs only
- push all memory-heavy or dependency-heavy work to ECS/Fargate
- use container images per workload family if simulator dependencies diverge significantly

### Data

- DynamoDB table design should support access by `tenantId + createdAt` and direct lookup by `jobId`
- if analytics and relational joins become important, mirror data into PostgreSQL or Redshift later

### Cost control

- enforce max shot and max qubit policy per queue and customer tier
- terminate long-running jobs with explicit deadlines
- store artifact manifests compactly and expire stale bundles automatically

## How lightweight vs heavy jobs should be handled

### Lightweight jobs

Use Lambda when all are true:

- predictable runtime under Lambda timeout budget
- bounded memory usage
- small result payloads
- no external simulator install or heavy native dependencies

Examples:

- syntax checks
- QASM normalization
- counts preview on small circuits
- static circuit analysis and gate metrics

### Heavy jobs

Use ECS/Fargate when any are true:

- runtime exceeds Lambda budget
- simulator requires large memory or native libraries
- job involves notebooks, chemistry, or optimization loops
- job needs provider SDKs or secure adapters
- job produces large logs or artifact bundles

Examples:

- VQE batches
- tensor network simulation
- density matrix simulation
- provider-hardware proxy runs
- multi-stage optimizer jobs

## Observability

Use CloudWatch for:

- per-endpoint latency and error rates
- queue depth and backlog age
- worker success and failure counts
- per-target execution time
- tenant quota alarms

Recommended trace IDs:

- request ID from API Gateway
- job ID propagated into Lambda, SQS messages, Step Functions, and worker logs

Recommended alerts:

- DLQ receives messages
- queue age exceeds threshold
- worker error rate spikes
- S3 artifact write failures
- auth failures spike

## Future real hardware and provider integrations

Use a provider adapter abstraction behind the worker layer.

Recommended adapter interface:

- `validateSubmission(request)`
- `preparePayload(request, assets)`
- `submitExecution(payload)`
- `pollExecution(externalJobId)`
- `cancelExecution(externalJobId)`
- `normalizeResults(providerPayload)`

Providers can include:

- Amazon Braket managed simulators and hardware targets
- IBM Runtime or Qiskit Runtime
- IonQ cloud API
- Rigetti QCS
- internal proprietary hardware proxy

Best practice:

- keep provider-specific credentials entirely server-side
- normalize all results into a single frontend-friendly schema
- persist both normalized and raw provider payloads for debugging when needed

## Suggested data model

### DynamoDB table: `qaulium-cloud-jobs`

Partition key:

- `tenantId`

Sort key:

- `createdAt#jobId`

Attributes:

- `jobId`
- `userId`
- `status`
- `progress`
- `stageLabel`
- `title`
- `templateId`
- `requestSummary`
- `metricsSummary`
- `artifactManifest`
- `inputBundleKey`
- `resultBundleKey`
- `latestLogTail`
- `createdAt`
- `updatedAt`
- `completedAt`
- `errorCode`
- `errorMessage`

Global secondary indexes:

- `jobId-index`
- `userId-createdAt-index`
- optional `status-createdAt-index` for operations dashboards

## Security notes

- validate all uploaded file types and sizes before presigning
- scan uploads if arbitrary assets are allowed
- isolate worker task roles from public-facing roles
- keep provider credentials in AWS Secrets Manager or Parameter Store
- use VPC endpoints where appropriate for private S3 and queue access
- encrypt S3, DynamoDB, and CloudWatch logs with KMS-managed keys

## Implementation phases

### Phase 1

- API Gateway
- Cognito
- Lambda submit and status handlers
- DynamoDB jobs table
- S3 inputs and results buckets
- SQS queues
- one ECS/Fargate worker image
- polling frontend integration

### Phase 2

- Step Functions orchestration for multi-stage jobs
- pre-signed uploads
- artifact browsing and retention policies
- provider adapter abstraction
- per-tenant quotas and concurrency guards

### Phase 3

- push-based updates via WebSocket or SSE
- enterprise auth and team workspaces
- notebook execution workloads
- external provider integrations
- billing and usage reporting

## Immediate backend handoff items

When backend work starts, build these first in order:

1. `POST /v1/cloud/jobs`
2. `GET /v1/cloud/jobs/{jobId}`
3. `GET /v1/cloud/jobs`
4. `POST /v1/cloud/uploads/presign`
5. one Fargate worker for heavy jobs
6. one lightweight Lambda fast-path for preview jobs

That set is enough to replace the current mock frontend flow without changing the page architecture.
