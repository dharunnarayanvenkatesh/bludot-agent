# Implementation Roadmap

## Phase 0: Preserve the Working POC

Keep:

```text
Pi-style tool boundary
MockLogisticsAdapter
FleetbaseAdapter as optional integration
chat UI
approval gate for route_change
```

Do not break the demo flow while productizing.

## Phase 1: Product Backend Skeleton

Add:

```text
src/domain
src/application
src/infrastructure
src/interfaces
```

Move current files:

Current | Target
--- | ---
src/adapters/types.ts | src/domain/logistics/ports/LogisticsAdapter.ts
src/logistics-tools/tools.ts | src/interfaces/agent-tools/logisticsTools.ts
src/agent/LogisticsAgent.ts | src/application/agent/LogisticsAgentService.ts
src/adapters/mock | src/infrastructure/logistics/mock
src/adapters/fleetbase | src/infrastructure/logistics/fleetbase

## Phase 2: Persistence

Add Postgres and migrations for:

```text
shipments
route_plans
route_legs
tracking_events
locations
carrier_movements
exceptions
tasks
approval_requests
tool_audit_log
```

Keep mock seed for `ABC123`.

## Phase 3: Event Ingestion

Add an event ingestion API:

```text
POST /events/tracking
```

Then process events asynchronously:

```text
tracking event saved
  -> worker recalculates shipment delivery state
  -> risk assessment runs
  -> exception suggestions generated
```

## Phase 4: Real Agent Runtime

Keep Pi as the harness. Make our product expose the tools cleanly:

```text
Pi extension -> tool gateway -> application services
```

The Pi integration must remain replaceable. Product domain code should not import Pi.

## Phase 5: Operations UI

Build screens for:

```text
Shipment detail
Timeline
Route plan
Exceptions
Tasks
Approval queue
Agent chat
```

Chat should be useful, but the operations UI should let humans inspect and override.

