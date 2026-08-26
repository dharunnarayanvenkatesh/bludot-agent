import {
  CreateExceptionInput,
  CreateTaskInput,
  LogisticsAdapter,
  Route,
  RouteOption,
  Shipment,
  TrackingEvent,
} from "../types.js";

const shipment: Shipment = {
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

const currentRoute: Route = {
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

const alternateRoute: RouteOption = {
  id: "route-colombo-dubai-rotterdam",
  shipmentId: "ABC123",
  name: "Colombo -> Dubai -> Rotterdam recovery route",
  tradeoff: "Adds a Dubai relay but restores a reliable connection buffer.",
  etaImpactHours: 18,
  connectionBufferHours: 9,
  risk: "medium",
  legs: [
    {
      from: "Chennai",
      to: "Colombo",
      mode: "ocean",
      carrier: "BayLink Feeder",
      plannedDeparture: "2026-08-25T07:42:00+05:30",
      plannedArrival: "2026-08-26T13:10:00+05:30",
      status: "departed",
    },
    {
      from: "Colombo",
      to: "Dubai",
      mode: "ocean",
      carrier: "Gulf Relay",
      plannedDeparture: "2026-08-26T22:30:00+05:30",
      plannedArrival: "2026-09-02T08:00:00+04:00",
      status: "planned",
    },
    {
      from: "Dubai",
      to: "Rotterdam",
      mode: "ocean",
      carrier: "NorthSea Express",
      plannedDeparture: "2026-09-02T20:00:00+04:00",
      plannedArrival: "2026-09-17T03:00:00+02:00",
      status: "planned",
    },
  ],
};

const timeline: TrackingEvent[] = [
  {
    id: "evt-1",
    shipmentId: "ABC123",
    at: "2026-08-24T18:00:00+05:30",
    location: "Chennai",
    type: "departure_expected",
    message: "Expected departure missed.",
    severity: "warning",
  },
  {
    id: "evt-2",
    shipmentId: "ABC123",
    at: "2026-08-25T07:42:00+05:30",
    location: "Chennai",
    type: "departed",
    message: "Shipment departed Chennai 13h 42m late.",
    severity: "warning",
  },
  {
    id: "evt-3",
    shipmentId: "ABC123",
    at: "2026-08-25T09:10:00+05:30",
    location: "Operations desk",
    type: "document_exception",
    message: "Export Declaration still missing.",
    severity: "critical",
  },
];

export class MockLogisticsAdapter implements LogisticsAdapter {
  private shipment: Shipment = structuredClone(shipment);
  private route: Route = structuredClone(currentRoute);
  private timeline: TrackingEvent[] = structuredClone(timeline);

  async getShipment(id: string) {
    return id.toUpperCase() === this.shipment.id ? structuredClone(this.shipment) : null;
  }

  async searchShipments(query: string) {
    return this.shipment.id.includes(query.toUpperCase()) ? [structuredClone(this.shipment)] : [];
  }

  async getTimeline(id: string) {
    return id.toUpperCase() === this.shipment.id ? structuredClone(this.timeline) : [];
  }

  async getRoute(id: string) {
    return id.toUpperCase() === this.shipment.id ? structuredClone(this.route) : null;
  }

  async getRouteOptions(id: string) {
    return id.toUpperCase() === this.shipment.id ? [structuredClone(alternateRoute)] : [];
  }

  async createTask(input: CreateTaskInput) {
    const id = `task-${this.shipment.taskIds.length + 1}`;
    this.shipment.taskIds.push(id);
    this.timeline.unshift({
      id: `evt-task-${id}`,
      shipmentId: input.shipmentId,
      at: new Date().toISOString(),
      location: "Operations desk",
      type: "task_created",
      message: `Task created: ${input.title}`,
      severity: "info",
    });
    return { id, input };
  }

  async createException(input: CreateExceptionInput) {
    const id = `ex-${this.shipment.activeExceptionIds.length + 1}`;
    this.shipment.status = "exception";
    this.shipment.activeExceptionIds.push(id);
    this.timeline.unshift({
      id: `evt-ex-${id}`,
      shipmentId: input.shipmentId,
      at: new Date().toISOString(),
      location: "Operations desk",
      type: "exception_created",
      message: input.summary,
      severity: input.severity === "critical" ? "critical" : "warning",
    });
    return { id, input };
  }

  async changeRoute(shipmentId: string, routeId: string) {
    if (shipmentId.toUpperCase() !== this.shipment.id || routeId !== alternateRoute.id) {
      throw new Error(`Route ${routeId} is not available for shipment ${shipmentId}`);
    }

    this.shipment.selectedRouteId = routeId;
    this.route = structuredClone(alternateRoute);
    this.timeline.unshift({
      id: "evt-route-change",
      shipmentId,
      at: new Date().toISOString(),
      location: "Operations desk",
      type: "route_changed",
      message: `Route changed to ${alternateRoute.name}.`,
      severity: "info",
    });
    return structuredClone(this.route);
  }
}
