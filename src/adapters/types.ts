export type ShipmentStatus =
  | "planned"
  | "in_transit"
  | "delayed"
  | "exception"
  | "delivered";

export interface Shipment {
  id: string;
  status: ShipmentStatus;
  origin: string;
  destination: string;
  currentLocation: string;
  expectedDeparture: string;
  actualDeparture?: string;
  documents: Array<{ name: string; status: "complete" | "missing" }>;
  risks: string[];
  activeExceptionIds: string[];
  taskIds: string[];
  selectedRouteId: string;
}

export interface TrackingEvent {
  id: string;
  shipmentId: string;
  at: string;
  location: string;
  type: string;
  message: string;
  severity: "info" | "warning" | "critical";
}

export interface RouteLeg {
  from: string;
  to: string;
  mode: "truck" | "ocean" | "air";
  carrier: string;
  plannedDeparture: string;
  plannedArrival: string;
  status: "planned" | "departed" | "at_risk" | "complete";
}

export interface Route {
  id: string;
  shipmentId: string;
  name: string;
  legs: RouteLeg[];
}

export interface RouteOption extends Route {
  tradeoff: string;
  etaImpactHours: number;
  connectionBufferHours: number;
  risk: "low" | "medium" | "high";
}

export interface CreateTaskInput {
  shipmentId: string;
  title: string;
  owner: string;
  dueAt: string;
  details: string;
}

export interface CreateExceptionInput {
  shipmentId: string;
  type: string;
  severity: "warning" | "critical";
  summary: string;
}

export interface LogisticsAdapter {
  getShipment(id: string): Promise<Shipment | null>;
  searchShipments(query: string): Promise<Shipment[]>;
  getTimeline(id: string): Promise<TrackingEvent[]>;
  getRoute(id: string): Promise<Route | null>;
  getRouteOptions(id: string): Promise<RouteOption[]>;
  createTask(input: CreateTaskInput): Promise<{ id: string; input: CreateTaskInput }>;
  createException(input: CreateExceptionInput): Promise<{ id: string; input: CreateExceptionInput }>;
  changeRoute(shipmentId: string, routeId: string): Promise<Route>;
}
