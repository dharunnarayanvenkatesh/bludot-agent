# High-Level Design

## 1. Product Goal

Bludot Agent is an AI-assisted logistics operations product.

The core user experience:

```text
Operator asks about a shipment
  -> agent inspects shipment, route, timeline, documents, tasks, and risks
  -> agent explains current state
  -> agent recommends operational actions
  -> agent performs safe actions
  -> agent requests approval before high-risk changes
```

The first product should be a working operations cockpit, not a generic agent framework and not a cloned logistics platform.

## 2. Design Reference

Eclipse Cargo Tracker is the domain reference.

We keep these ideas:

- shipment/cargo has a stable tracking identity
- itinerary/route plan is a replaceable value object
- route legs are value objects
- tracking/handling events are separate from shipment state
- application services coordinate workflows
- infrastructure adapters hide database and external systems

We do not copy its Jakarta EE implementation.

## 3. System Context

```text
                    +----------------------+
                    | Logistics Operator   |
                    +----------+-----------+
                               |
                               v
                    +----------------------+
                    | Web Operations UI    |
                    +----------+-----------+
                               |
                               v
                    +----------------------+
                    | Public API Gateway   |
                    +----------+-----------+
                               |
             +-----------------+-----------------+
             |                                   |
             v                                   v
  +----------------------+           +----------------------+
  | Agent Runtime        |           | Logistics App APIs   |
  | Pi-compatible tools  |           | Shipment/Task/etc.   |
  +----------+-----------+           +----------+-----------+
             |                                  |
             v                                  v
  +----------------------+           +----------------------+
  | Tool Gateway         |---------->| Application Services |
  +----------------------+           +----------+-----------+
                                                |
                                                v
                                     +----------------------+
                                     | Domain Model         |
                                     +----------+-----------+
                                                |
                                                v
                         +----------------------+----------------------+
                         |                                             |
                         v                                             v
              +----------------------+                    +----------------------+
              | Postgres             |                    | External Adapters    |
              | system of record     |                    | Fleetbase, carrier   |
              +----------------------+                    +----------------------+
```

## 4. Major Containers

### Web UI

Purpose:

- chat with the operations agent
- inspect shipment detail
- inspect timeline
- inspect route plan
- approve or deny high-risk actions
- manage exceptions and tasks

Publicly reachable in production.

### API Gateway

Purpose:

- expose HTTP API to the web UI
- enforce auth/session boundaries
- route requests to application services
- expose only approved agent tools

This is the only backend surface the UI should call.

### Agent Runtime

Purpose:

- run the Pi-compatible agent harness
- maintain conversation state
- decide which logistics tools to call
- produce operator-facing explanations

The agent runtime does not receive shell, database, or unrestricted HTTP access.

### Tool Gateway

Purpose:

- expose a small, typed tool catalog to the agent
- classify each tool as `READ`, `WRITE`, or `HIGH_RISK_WRITE`
- enforce approval before high-risk writes
- audit every tool call

This is the key safety boundary.

### Application Services

Purpose:

- implement use cases
- coordinate repositories, domain services, and integrations
- keep transaction boundaries clear

Initial services:

```text
ShipmentQueryService
ShipmentCommandService
TrackingTimelineService
RoutingService
ExceptionService
TaskService
ApprovalService
AgentActionService
```

### Worker

Purpose:

- process tracking events asynchronously
- recalculate shipment delivery state
- run risk assessment
- generate suggested exceptions/tasks
- send notifications later

### Postgres

Purpose:

- primary system of record
- shipments, route plans, legs, events, exceptions, tasks, approvals, audit log

### Redis / Queue

Purpose:

- background jobs
- short-lived approval sessions
- event processing queue

## 5. Core Domain Objects

```text
Shipment
RouteSpecification
RoutePlan
RouteLeg
TrackingEvent
Location
CarrierMovement
DeliveryState
DocumentRequirement
Exception
Task
ApprovalRequest
ToolAuditLog
```

The most important rule:

```text
Shipment stores current operational state.
TrackingEvent stores the history of facts.
DeliveryState is derived from both.
```

This follows Cargo Tracker's separation between cargo and handling events.

## 6. Agent Tool Surface

Initial tool catalog:

```text
shipment_get                 READ
shipment_search              READ
shipment_timeline            READ
shipment_route               READ
shipment_route_options       READ
exception_create             WRITE
task_create                  WRITE
route_change                 HIGH_RISK_WRITE
```

Near-term additions:

```text
document_status              READ
document_followup_create     WRITE
approval_get                 READ
approval_resolve             HIGH_RISK_WRITE
carrier_schedule_search      READ
```

The agent never gets:

```text
shell
raw SQL
filesystem writes
deployment access
unscoped HTTP requests
secret access
```

## 7. Primary User Flows

### Flow A: Shipment Investigation

```text
User: What's happening with ABC123?

Agent:
  1. shipment_get
  2. shipment_timeline
  3. shipment_route
  4. shipment_route_options when risk is detected
  5. respond with status, location, delay, route, events, documents, risks
```

### Flow B: Recommended Actions

```text
User: What can we do?

Agent:
  1. inspect risk summary
  2. inspect route options
  3. propose safe actions
  4. propose high-risk actions separately
```

### Flow C: Handle It

```text
User: Handle it.

Agent:
  1. create exception
  2. create document follow-up task
  3. find alternate route
  4. create approval request for route change
  5. stop before route_change
```

### Flow D: Approved Route Change

```text
User: Approve.

Agent:
  1. validate approval request
  2. route_change
  3. shipment_route
  4. report verified success
```

## 8. Data Flow

### Read Path

```text
UI
  -> API
  -> Agent Runtime
  -> Tool Gateway
  -> Application Service
  -> Repository
  -> Postgres
```

### Safe Write Path

```text
Agent
  -> Tool Gateway
  -> Application Service
  -> Domain validation
  -> Repository write
  -> Audit log
  -> Agent response
```

### High-Risk Write Path

```text
Agent proposes route change
  -> ApprovalService creates ApprovalRequest
  -> UI asks human
  -> human approves
  -> Tool Gateway validates one-time approval
  -> Application Service executes route change
  -> Audit log
  -> Agent verifies and reports
```

### Event Ingestion Path

```text
Carrier/Fleetbase/manual event
  -> Event API
  -> TrackingEvent persisted
  -> queue job
  -> worker recalculates DeliveryState
  -> RiskAssessmentService
  -> suggested actions
```

## 9. Deployment Shape

Local development:

```text
docker compose
  web
  api
  worker
  postgres
  redis
```

Production:

```text
public:
  web
  api gateway

private:
  worker
  postgres
  redis
  external integration adapters
```

Only `web` and `api` should be reachable from outside.

## 10. First Real Build Milestone

Milestone name:

```text
M1: Cargo Tracker inspired operational cockpit
```

Scope:

- preserve existing demo conversation
- add real backend layering
- add Postgres persistence
- seed `ABC123`
- add tool audit log
- add approval request table
- containerize `api`, `worker`, `postgres`, `redis`
- keep UI minimal but operational

Out of scope for M1:

- full Fleetbase replacement
- marketplace integrations
- advanced route optimization
- billing
- multitenant org model
- real-time GPS stream

## 11. Key Engineering Decisions

Decision | Direction
--- | ---
Architecture reference | Eclipse Cargo Tracker domain model
Primary runtime | Pi-compatible agent harness
Backend language | TypeScript first
Persistence | Postgres
Queue | Redis-backed worker queue
Agent access | Tool-only
Route changes | Approval required
Tracking events | Separate event stream
Route plan mutation | Replace whole route plan
Fleetbase/HaulSync | Reference/integration only, not product core

## 12. Risks

Risk | Mitigation
--- | ---
Agent performs unsafe action | Tool gateway plus approval service
Domain becomes CRUD soup | Cargo Tracker style aggregates and value objects
Event volume bloats shipment aggregate | TrackingEvent stored separately
Overengineering too early | Stage 2 product monolith before microservices
Integration APIs differ by logistics backend | Adapter ports around our domain model
Operator does not trust the agent | Always show tool calls, evidence, and approval gates

## 13. Success Criteria

The HLD is successful when a developer can answer:

- where does the agent run?
- what can the agent access?
- where does shipment truth live?
- how are events modeled?
- who approves route changes?
- which containers exist in local development?
- what is M1 and what is excluded?

