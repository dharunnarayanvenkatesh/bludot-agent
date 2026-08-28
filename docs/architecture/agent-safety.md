# Agent Safety Model

The logistics agent is an operations assistant. It does not get unrestricted system access.

## Tool Classes

### READ

Runs automatically.

Examples:

```text
shipment_get
shipment_search
shipment_timeline
shipment_route
shipment_route_options
document_status
exception_list
task_list
```

### WRITE

Runs automatically when scoped and reversible.

Examples:

```text
exception_create
task_create
note_create
document_followup_create
```

### HIGH_RISK_WRITE

Requires explicit user approval every time.

Examples:

```text
route_change
destination_change
shipment_cancel
carrier_booking_confirm
customer_notify_external
customs_submission
```

## Approval Flow

```text
Agent proposes high-risk action
  -> API creates approval request
  -> UI shows exact action and consequences
  -> user approves
  -> tool executes once
  -> backend verifies new state
  -> agent reports result
```

Approval must be action-specific. A user approval for one route change cannot authorize future route changes.

## Denied Access

The agent must not receive:

```text
shell
raw database access
unscoped HTTP client
filesystem writes
secret access
deployment controls
```

## Audit Log

Every tool execution should record:

```text
toolName
riskClass
input
resultSummary
actor
conversationId
approvalRequestId
timestamp
```

For sensitive fields, store redacted input plus secure references.

