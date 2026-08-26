const initialShipment = {
  id: "ABC123",
  status: "delayed",
  origin: "Chennai",
  destination: "Rotterdam",
  currentLocation: "Bay of Bengal, en route to Colombo",
  expectedDeparture: "2026-08-24T18:00:00+05:30",
  actualDeparture: "2026-08-25T07:42:00+05:30",
  documents: [{ name: "Export Declaration", status: "missing" }],
  risks: [
    "Late Chennai departure reduced Colombo connection buffer from 14h to about 20m.",
    "Export Declaration is missing before transshipment document cutoff.",
  ],
  activeExceptionIds: [],
  taskIds: [],
  selectedRouteId: "route-colombo-rotterdam",
};

const currentRoute = {
  id: "route-colombo-rotterdam",
  shipmentId: "ABC123",
  name: "Chennai -> Colombo -> Rotterdam",
  legs: [
    {
      from: "Chennai",
      to: "Colombo",
      mode: "ocean",
      carrier: "BayLink Feeder",
      plannedDeparture: "2026-08-24T18:00:00+05:30",
      plannedArrival: "2026-08-26T13:10:00+05:30",
      status: "departed",
    },
    {
      from: "Colombo",
      to: "Rotterdam",
      mode: "ocean",
      carrier: "NorthSea Express",
      plannedDeparture: "2026-08-26T14:00:00+05:30",
      plannedArrival: "2026-09-16T09:00:00+02:00",
      status: "at_risk",
    },
  ],
};

const alternateRoute = {
  id: "route-colombo-dubai-rotterdam",
  shipmentId: "ABC123",
  name: "Colombo -> Dubai -> Rotterdam recovery route",
  tradeoff: "Adds a Dubai relay but restores a reliable connection buffer.",
  etaImpactHours: 18,
  connectionBufferHours: 9,
  risk: "medium",
  legs: [
    { from: "Chennai", to: "Colombo", mode: "ocean", carrier: "BayLink Feeder", plannedDeparture: "2026-08-25T07:42:00+05:30", plannedArrival: "2026-08-26T13:10:00+05:30", status: "departed" },
    { from: "Colombo", to: "Dubai", mode: "ocean", carrier: "Gulf Relay", plannedDeparture: "2026-08-26T22:30:00+05:30", plannedArrival: "2026-09-02T08:00:00+04:00", status: "planned" },
    { from: "Dubai", to: "Rotterdam", mode: "ocean", carrier: "NorthSea Express", plannedDeparture: "2026-09-02T20:00:00+04:00", plannedArrival: "2026-09-17T03:00:00+02:00", status: "planned" },
  ],
};

const initialTimeline = [
  { id: "evt-1", shipmentId: "ABC123", at: "2026-08-24T18:00:00+05:30", location: "Chennai", type: "departure_expected", message: "Expected departure missed.", severity: "warning" },
  { id: "evt-2", shipmentId: "ABC123", at: "2026-08-25T07:42:00+05:30", location: "Chennai", type: "departed", message: "Shipment departed Chennai 13h 42m late.", severity: "warning" },
  { id: "evt-3", shipmentId: "ABC123", at: "2026-08-25T09:10:00+05:30", location: "Operations desk", type: "document_exception", message: "Export Declaration still missing.", severity: "critical" },
];

export function createRuntimeAgent() {
  const adapter = createMockAdapter();
  let pendingApproval = null;

  return {
    async handle(message) {
      const normalized = message.toLowerCase();
      const shipmentId = extractShipmentId(message) ?? "ABC123";
      const toolCalls = [];

      if (pendingApproval && /\b(approve|approved|yes|go ahead|confirm)\b/i.test(message)) {
        const approval = pendingApproval;
        pendingApproval = null;
        const route = await call(adapter, "route_change", "HIGH_RISK_WRITE", approval, toolCalls);
        const verified = await call(adapter, "shipment_route", "READ", { id: approval.shipmentId }, toolCalls);
        return {
          message: [
            `Approved route change completed for ${approval.shipmentId}.`,
            `New route: ${route.name}.`,
            `Verified backend route: ${verified.name}.`,
            "The recovery route is now active.",
          ].join("\n"),
          toolCalls,
        };
      }

      if (normalized.includes("handle it")) {
        const exception = await call(adapter, "exception_create", "WRITE", {
          shipmentId,
          type: "connection_risk",
          severity: "critical",
          summary: "Late Chennai departure put the Colombo connection at risk.",
        }, toolCalls);
        const task = await call(adapter, "task_create", "WRITE", {
          shipmentId,
          title: "Obtain missing Export Declaration",
          owner: "Documentation desk",
          dueAt: "2026-08-26T11:00:00+05:30",
          details: "Export Declaration is required before Colombo transshipment cutoff.",
        }, toolCalls);
        const options = await call(adapter, "shipment_route_options", "READ", { id: shipmentId }, toolCalls);
        const best = options[0];
        if (best) pendingApproval = { shipmentId, routeId: best.id };
        return {
          message: [
            `Handled the safe actions for ${shipmentId}:`,
            `- Created exception ${exception.id} for the Colombo connection risk.`,
            `- Created task ${task.id} for the missing Export Declaration.`,
            best ? `- Found alternate route "${best.name}" with ${best.connectionBufferHours}h buffer and ${best.etaImpactHours}h ETA impact.` : "- No alternate route was available.",
            best ? "Changing the route is high risk. Please reply `Approve` before I change it." : "No route approval is needed right now.",
          ].join("\n"),
          toolCalls,
          approvalRequired: pendingApproval,
        };
      }

      if (normalized.includes("what can") || normalized.includes("options") || normalized.includes("do?")) {
        const options = await call(adapter, "shipment_route_options", "READ", { id: shipmentId }, toolCalls);
        return { message: formatActions(shipmentId, options), toolCalls };
      }

      const shipment = await call(adapter, "shipment_get", "READ", { id: shipmentId }, toolCalls);
      const timeline = await call(adapter, "shipment_timeline", "READ", { id: shipmentId }, toolCalls);
      const route = await call(adapter, "shipment_route", "READ", { id: shipmentId }, toolCalls);
      return {
        message: shipment ? formatShipmentSummary(shipment, timeline, route) : `I could not find shipment ${shipmentId}.`,
        toolCalls,
      };
    },
  };
}

function createMockAdapter() {
  const shipment = structuredClone(initialShipment);
  let route = structuredClone(currentRoute);
  const timeline = structuredClone(initialTimeline);

  return {
    shipment_get: ({ id }) => id.toUpperCase() === shipment.id ? structuredClone(shipment) : null,
    shipment_timeline: ({ id }) => id.toUpperCase() === shipment.id ? structuredClone(timeline) : [],
    shipment_route: ({ id }) => id.toUpperCase() === shipment.id ? structuredClone(route) : null,
    shipment_route_options: ({ id }) => id.toUpperCase() === shipment.id ? [structuredClone(alternateRoute)] : [],
    exception_create: (input) => {
      const id = `ex-${shipment.activeExceptionIds.length + 1}`;
      shipment.status = "exception";
      shipment.activeExceptionIds.push(id);
      timeline.unshift({ id: `evt-ex-${id}`, shipmentId: input.shipmentId, at: new Date().toISOString(), location: "Operations desk", type: "exception_created", message: input.summary, severity: input.severity });
      return { id, input };
    },
    task_create: (input) => {
      const id = `task-${shipment.taskIds.length + 1}`;
      shipment.taskIds.push(id);
      timeline.unshift({ id: `evt-task-${id}`, shipmentId: input.shipmentId, at: new Date().toISOString(), location: "Operations desk", type: "task_created", message: `Task created: ${input.title}`, severity: "info" });
      return { id, input };
    },
    route_change: ({ shipmentId, routeId }) => {
      if (shipmentId.toUpperCase() !== shipment.id || routeId !== alternateRoute.id) throw new Error("Route option is not available.");
      shipment.selectedRouteId = routeId;
      route = structuredClone(alternateRoute);
      timeline.unshift({ id: "evt-route-change", shipmentId, at: new Date().toISOString(), location: "Operations desk", type: "route_changed", message: `Route changed to ${alternateRoute.name}.`, severity: "info" });
      return structuredClone(route);
    },
  };
}

async function call(adapter, tool, risk, params, toolCalls) {
  const result = await adapter[tool](params);
  toolCalls.push({ tool, risk, result });
  return result;
}

function extractShipmentId(message) {
  return message.match(/\b[A-Z]{2,}\d{2,}\b/i)?.[0].toUpperCase();
}

function formatShipmentSummary(shipment, timeline, route) {
  const missingDocs = shipment.documents.filter((doc) => doc.status === "missing").map((doc) => doc.name);
  const legs = route?.legs?.map((leg) => `${leg.from} -> ${leg.to} (${leg.status}, ${leg.carrier})`) ?? [];
  const recent = timeline.slice(0, 4).map((event) => `${event.at}: ${event.message}`);
  return [
    `${shipment.id} is ${shipment.status} and currently at ${shipment.currentLocation}.`,
    `Route: ${route?.name ?? `${shipment.origin} -> ${shipment.destination}`}.`,
    `Delay: expected departure was ${shipment.expectedDeparture}; actual departure was ${shipment.actualDeparture}.`,
    `Risk: ${shipment.risks.join(" ")}`,
    missingDocs.length ? `Missing document: ${missingDocs.join(", ")}.` : "Documents look complete.",
    `Legs:\n- ${legs.join("\n- ")}`,
    `Recent events:\n- ${recent.join("\n- ")}`,
  ].join("\n\n");
}

function formatActions(shipmentId, options) {
  const routeText = options.length
    ? options.map((option) => `- Consider ${option.name}: ${option.tradeoff} Buffer ${option.connectionBufferHours}h, ETA impact ${option.etaImpactHours}h, risk ${option.risk}.`).join("\n")
    : "- No alternate route options found.";
  return [
    `For ${shipmentId}, I would take these operational actions:`,
    "- Create a critical exception for the reduced Colombo connection buffer.",
    "- Create a documentation follow-up task for the missing Export Declaration.",
    routeText,
    "I can do the safe writes automatically. I will ask before changing the route.",
  ].join("\n");
}
