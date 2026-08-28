# Bludot Agent Architecture

Bludot Agent is a logistics operations agent product. Eclipse Cargo Tracker is the domain architecture reference, especially its separation of interface, application, domain, and infrastructure layers.

We are not copying Cargo Tracker's Jakarta EE stack. We are applying its logistics model and DDD boundaries to a TypeScript/container-first product.

## Reference Sources

- Eclipse Cargo Tracker overview: https://eclipse-ee4j.github.io/cargotracker/
- Cargo Tracker layers: https://jakarta.ee/learn/docs/cargotracker-documentation/current/layers/main/main.html
- Cargo Tracker characterization: https://jakarta.ee/learn/docs/cargotracker-documentation/current/characterization/main/main.html
- Cargo Tracker source: https://github.com/eclipse-ee4j/cargotracker

## Product Shape

```text
User
  -> Web UI
  -> API Gateway
  -> Agent Runtime
  -> Logistics Tools
  -> Application Services
  -> Domain Model
  -> Repositories / Integrations
```

The agent is not allowed to bypass the product API. It uses explicit logistics tools with safety classes.

Start here:

- [High-level design](high-level-design.md)

## Cargo Tracker Ideas We Keep

- Shipment/cargo has a stable tracking identity.
- Route/itinerary is a value object that can be replaced as a whole.
- Legs are value objects inside an itinerary.
- Tracking/handling events are separate from shipment because event volume can be high.
- Application services are thin use-case coordinators.
- Repositories hide persistence.
- External routing is an infrastructure service behind a domain-facing interface.

## Cargo Tracker Ideas We Adapt

Cargo Tracker term | Bludot term | Notes
--- | --- | ---
Cargo | Shipment | Aggregate root for operational shipment state.
TrackingId | ShipmentId | Public ID such as `ABC123`.
Itinerary | RoutePlan | Value object made of route legs.
Leg | RouteLeg | Immutable planned movement segment.
HandlingEvent | TrackingEvent | Separate aggregate/event stream.
Voyage | CarrierMovement | Carrier schedule or transport movement.
RoutingService | RoutingService | Domain-facing service for options/recovery routes.
Delivery | ShipmentDeliveryState | Derived state from route plus events.

## First Real Product Slice

The next engineering slice should replace the single in-memory mock with:

```text
api
agent-runtime
shipment-service
event-service
routing-service
postgres
redis
worker
web
```

The POC still starts with one command. Containers should be useful, not decorative.

## Non-Goals

- Do not build a generic agent framework.
- Do not give the agent shell, SQL console, or arbitrary network access.
- Do not clone a messy logistics platform and pretend it is the product.
- Do not start with microservices before there is a real domain boundary.
