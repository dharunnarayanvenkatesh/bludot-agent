# Container Design

This is the target product topology. Build it in stages.

## Stage 1: Current POC

```text
web + api + agent + mock adapter
```

Runs with:

```text
npm run dev
```

Good for proving the agent/tool/approval loop.

## Stage 2: Product Monolith With Real Persistence

Use containers, but keep the domain in one backend service until boundaries prove themselves.

```text
web
api
postgres
redis
worker
```

Responsibilities:

Service | Responsibility
--- | ---
web | Chat and operations UI.
api | HTTP API, auth boundary, application services, logistics tools.
worker | Event ingestion, recalculation, notifications.
postgres | Operational state.
redis | Queue, short-lived approval sessions, background jobs.

This is the recommended next build step.

## Stage 3: Split Along Real Boundaries

Only split after Stage 2 has real workflows.

```text
web
api-gateway
agent-runtime
shipment-service
event-service
routing-service
ops-work-service
postgres-shipment
postgres-events
redis
worker
```

Service | Owns
--- | ---
agent-runtime | Conversation state, tool selection, approval checkpoints.
shipment-service | Shipment aggregate, route plan, delivery state.
event-service | Tracking event ingestion and timeline.
routing-service | Route options, optimization adapters, recovery plans.
ops-work-service | Exceptions, tasks, operational workflow.

## Network Exposure

Local development:

```text
web/api: localhost only
postgres: internal docker network
redis: internal docker network
```

Production:

```text
public internet -> web/api gateway only
private network -> services/databases
```

No service should expose Postgres, Redis, worker ports, or raw model/tool endpoints publicly.

## Environment Variables

```text
NODE_ENV
PORT
DATABASE_URL
REDIS_URL
LOGISTICS_ADAPTER
OPENAI_API_KEY
FLEETBASE_BASE_URL
FLEETBASE_API_KEY
APPROVAL_SESSION_SECRET
```

Secrets must never be committed.

## Docker Compose Direction

The compose file defines:

```text
api
web
worker
postgres
redis
mailhog
```

Start with one TypeScript backend codebase for `api` and `worker`; split code ownership later when the workflow is real.

Published local ports:

```text
web       127.0.0.1:8787
api       127.0.0.1:3000
postgres  127.0.0.1:5432
redis     127.0.0.1:6379
mailhog   127.0.0.1:8025 and 127.0.0.1:1025
```

These are development ports only. Production should expose only `web` and the API gateway.
