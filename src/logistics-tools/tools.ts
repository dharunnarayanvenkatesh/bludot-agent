import { LogisticsAdapter } from "../adapters/types.js";

export type ToolRisk = "READ" | "WRITE" | "HIGH_RISK_WRITE";

export interface LogisticsTool {
  name: string;
  label: string;
  risk: ToolRisk;
  description: string;
  parameters: unknown;
  execute(params: Record<string, any>): Promise<unknown>;
}

export function createLogisticsTools(adapter: LogisticsAdapter): LogisticsTool[] {
  return [
    {
      name: "shipment_get",
      label: "Get shipment",
      risk: "READ",
      description: "Read the current shipment record by shipment id.",
      parameters: objectSchema({ id: stringSchema() }),
      execute: ({ id }) => adapter.getShipment(id),
    },
    {
      name: "shipment_search",
      label: "Search shipments",
      risk: "READ",
      description: "Search shipments by id or query text.",
      parameters: objectSchema({ query: stringSchema() }),
      execute: ({ query }) => adapter.searchShipments(query),
    },
    {
      name: "shipment_timeline",
      label: "Get shipment timeline",
      risk: "READ",
      description: "Read recent tracking events for a shipment.",
      parameters: objectSchema({ id: stringSchema() }),
      execute: ({ id }) => adapter.getTimeline(id),
    },
    {
      name: "shipment_route",
      label: "Get shipment route",
      risk: "READ",
      description: "Read the current route and legs for a shipment.",
      parameters: objectSchema({ id: stringSchema() }),
      execute: ({ id }) => adapter.getRoute(id),
    },
    {
      name: "shipment_route_options",
      label: "Get route options",
      risk: "READ",
      description: "Read possible route alternatives for a shipment.",
      parameters: objectSchema({ id: stringSchema() }),
      execute: ({ id }) => adapter.getRouteOptions(id),
    },
    {
      name: "exception_create",
      label: "Create exception",
      risk: "WRITE",
      description: "Create an operational shipment exception. Safe write.",
      parameters: objectSchema({
        shipmentId: stringSchema(),
        type: stringSchema(),
        severity: { type: "string", enum: ["warning", "critical"] },
        summary: stringSchema(),
      }),
      execute: (params) => adapter.createException(params as any),
    },
    {
      name: "task_create",
      label: "Create task",
      risk: "WRITE",
      description: "Create a follow-up task. Safe write.",
      parameters: objectSchema({
        shipmentId: stringSchema(),
        title: stringSchema(),
        owner: stringSchema(),
        dueAt: stringSchema(),
        details: stringSchema(),
      }),
      execute: (params) => adapter.createTask(params as any),
    },
    {
      name: "route_change",
      label: "Change route",
      risk: "HIGH_RISK_WRITE",
      description: "Change the shipment route. Requires explicit user approval.",
      parameters: objectSchema({ shipmentId: stringSchema(), routeId: stringSchema() }),
      execute: ({ shipmentId, routeId }) => adapter.changeRoute(shipmentId, routeId),
    },
  ];
}

function stringSchema() {
  return { type: "string" };
}

function objectSchema(properties: Record<string, unknown>) {
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}
