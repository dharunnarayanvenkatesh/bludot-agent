# Logistics AI Agent POC

Small working POC for an AI logistics operations agent:

```text
User -> Pi Agent Runtime -> Logistics Tools -> LogisticsAdapter -> Fleetbase or Mock
```

The mock backend is the default so the end-to-end flow works immediately. Fleetbase integration is implemented as an opt-in HTTP adapter.

## Architecture Direction

This product now uses Eclipse Cargo Tracker as its domain architecture reference:

- [High-level design](docs/architecture/high-level-design.md)
- [Architecture notes](docs/architecture/README.md)
- [Domain model](docs/architecture/domain-model.md)
- [Container design](docs/architecture/containers.md)
- [Agent safety model](docs/architecture/agent-safety.md)
- [Implementation roadmap](docs/architecture/implementation-roadmap.md)

The important idea: keep the agent thin and tool-bound, then build the logistics backend around shipment, route plan, leg, tracking event, exception, task, and approval concepts.

## What Works

- Ask what is happening with shipment `ABC123`.
- Inspect shipment status, location, delay, route legs, tracking events, and risks.
- Ask what can be done.
- Say `Handle it.` and the agent creates safe writes:
  - critical exception for the Colombo connection risk
  - documentation follow-up task for missing Export Declaration
- The agent finds an alternate route.
- It asks for approval before `route_change`.
- Say `Approve.` and it changes the mock backend route, then verifies it.

## Run

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:8787
```

Run the scripted terminal demo:

```bash
npm run demo
```

Docker:

```bash
docker compose up --build
```

This starts the local product stack:

```text
web       http://localhost:8787
api       http://localhost:3000/api/health
worker    background event/risk worker placeholder
postgres  localhost:5432
redis     localhost:6379
mailhog   http://localhost:8025
```

Only local loopback ports are published. Postgres, Redis, and Mailhog are for local development.

Stop everything:

```bash
docker compose down
```

## Pi Integration

This repo keeps Pi mostly untouched.

- Project-local extension: `.pi/extensions/logistics-tools.ts`
- SDK bridge: `src/pi-integration/createPiSession.ts`
- Shared tools: `src/logistics-tools/tools.ts`

In a Pi project session, the extension registers:

```text
shipment_get
shipment_search
shipment_timeline
shipment_route
shipment_route_options
exception_create
task_create
route_change
```

Tool safety classes:

```text
READ              auto-run
WRITE             auto-run for safe task/exception creation
HIGH_RISK_WRITE   requires explicit approval
```

Install Pi separately if you want to run the actual Pi CLI/runtime:

```bash
npm install @earendil-works/pi-coding-agent
```

Then run Pi from this repository so it can discover `.pi/extensions`.

## Fleetbase Mode

Set:

```bash
LOGISTICS_ADAPTER=fleetbase
FLEETBASE_BASE_URL=http://localhost:8000
FLEETBASE_API_KEY=your-key
```

The Fleetbase adapter lives at:

```text
src/adapters/fleetbase/FleetbaseAdapter.ts
```

It maps Fleetbase order/activity/route-style HTTP resources into the `LogisticsAdapter` interface. Endpoint names may need small adjustments for your Fleetbase deployment or custom modules.

## Demo Shipment

```text
ABC123
Chennai -> Colombo -> Rotterdam
Expected departure: Aug 24 18:00
Actual departure:   Aug 25 07:42
Problem: late departure reduced Colombo connection buffer significantly.
Also: Export Declaration missing.
```

## Repository Layout

```text
.pi/extensions/                 Pi tool extension
src/pi-integration/             Pi SDK bridge
src/logistics-tools/            Tool definitions and safety classes
src/adapters/types.ts           LogisticsAdapter interface
src/adapters/mock/              Working mock backend
src/adapters/fleetbase/         Fleetbase adapter
src/api/                        Simple HTTP API and scripted demo
src/web/                        Static UI server and API proxy
src/worker/                     Background worker container entrypoint
src/agent/                      Thin logistics agent orchestration
src/ui/                         Minimal chat UI
docker-compose.yml
README.md
```
