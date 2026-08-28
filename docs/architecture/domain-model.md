# Domain Model

This model follows Eclipse Cargo Tracker's cargo/itinerary/leg/handling-event structure, adapted for an AI-assisted operations product.

## Aggregates

### Shipment

Shipment is the main aggregate root.

Identity:

```text
shipmentId
```

Responsibilities:

- Hold stable shipment identity.
- Hold origin, destination, customer, priority, and current lifecycle state.
- Hold the active `RoutePlan`.
- Hold document requirements.
- Hold current exception/task references.
- Recalculate derived delivery state when relevant events arrive.

Shipment should not own the full tracking event stream. It only stores current summarized state and references.

### TrackingEvent

TrackingEvent is a separate aggregate/event record.

Responsibilities:

- Represent facts that happened outside or inside the system.
- Preserve completion time and registration time separately.
- Support high-volume ingestion.
- Drive shipment state recalculation asynchronously.

Event examples:

```text
BOOKED
RECEIVED
LOADED
DEPARTED
ARRIVED
UNLOADED
CUSTOMS_HOLD
DOCUMENT_MISSING
EXCEPTION_CREATED
TASK_CREATED
ROUTE_CHANGED
DELIVERED
```

### Location

Location is reference data.

Responsibilities:

- Identify ports, warehouses, yards, airports, customer facilities, and vessels' reported locations.
- Normalize codes such as UN/LOCODE, IATA, or internal facility codes.

### CarrierMovement

CarrierMovement is the schedule for a carrier leg.

Responsibilities:

- Model vessel/voyage/flight/truck movement.
- Provide planned departure/arrival windows.
- Allow routing to bind a shipment leg to a movement.

## Value Objects

### RoutePlan

Equivalent to Cargo Tracker's itinerary.

RoutePlan is replaced wholesale during rerouting. Do not mutate individual legs in place as an operational shortcut.

Fields:

```text
routePlanId
name
legs[]
eta
riskLevel
```

### RouteLeg

Equivalent to Cargo Tracker's leg.

Fields:

```text
sequence
fromLocationId
toLocationId
mode
carrierMovementId
plannedDeparture
plannedArrival
status
```

### DeliveryState

Derived from shipment plus tracking events.

Fields:

```text
transportStatus
lastKnownLocation
nextExpectedEvent
etaStatus
misdirected
delayed
exceptionSummary
```

### RouteSpecification

What the shipment needs, independent of a chosen plan.

Fields:

```text
origin
destination
earliestDeparture
latestArrival
requiredModes
constraints
```

### DocumentRequirement

Fields:

```text
documentType
requiredBy
status
blocking
```

## Domain Services

### RoutingService

Finds candidate route plans for a route specification.

Important boundary: routing may call external APIs or optimization engines, but the domain sees only `RoutePlan` and `RouteOption`.

### RiskAssessmentService

Scores obvious operational risk:

- missed departure
- connection buffer collapse
- missing documents
- customs hold
- misdirected cargo
- stale tracking events

### PolicyService

Classifies actions:

```text
READ
WRITE
HIGH_RISK_WRITE
```

Route changes, cancellation, destination changes, and carrier booking changes require explicit approval.

## Application Services

Application services coordinate use cases. They should stay thin.

Core services:

```text
ShipmentQueryService
TrackingTimelineService
RoutePlanningService
ExceptionService
TaskService
ApprovalService
AgentActionService
```

The agent calls application services through tools. It should never call repositories directly.

