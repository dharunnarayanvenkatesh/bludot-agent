import {
  CreateExceptionInput,
  CreateTaskInput,
  LogisticsAdapter,
  Route,
  RouteOption,
  Shipment,
  TrackingEvent,
} from "../types.js";

interface FleetbaseAdapterConfig {
  baseUrl: string;
  apiKey: string;
}

export class FleetbaseAdapter implements LogisticsAdapter {
  constructor(private readonly config: FleetbaseAdapterConfig) {}

  async getShipment(id: string): Promise<Shipment | null> {
    const order = await this.request<any>(`/orders/${encodeURIComponent(id)}`);
    if (!order) return null;

    return {
      id: order.public_id ?? order.id ?? id,
      status: this.mapStatus(order.status),
      origin: order.payload?.pickup?.name ?? order.pickup?.name ?? "Unknown origin",
      destination: order.payload?.dropoff?.name ?? order.dropoff?.name ?? "Unknown destination",
      currentLocation: order.current_location?.name ?? order.tracking?.location ?? "Unknown",
      expectedDeparture: order.meta?.expected_departure ?? order.scheduled_at ?? "",
      actualDeparture: order.meta?.actual_departure,
      documents: (order.meta?.documents ?? []).map((doc: any) => ({
        name: doc.name,
        status: doc.status === "missing" ? "missing" : "complete",
      })),
      risks: order.meta?.risks ?? [],
      activeExceptionIds: order.meta?.exception_ids ?? [],
      taskIds: order.meta?.task_ids ?? [],
      selectedRouteId: order.meta?.selected_route_id ?? order.route_id ?? "",
    };
  }

  async searchShipments(query: string): Promise<Shipment[]> {
    const response = await this.request<any>(`/orders?query=${encodeURIComponent(query)}`);
    const orders = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
    const shipments = await Promise.all(
      orders.map((order: any) => this.getShipment(order.public_id ?? order.id)),
    );
    return shipments.filter((item): item is Shipment => Boolean(item));
  }

  async getTimeline(id: string): Promise<TrackingEvent[]> {
    const response = await this.request<any>(`/orders/${encodeURIComponent(id)}/activities`);
    const events = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
    return events.map((event: any, index: number) => ({
      id: event.id ?? `fleetbase-event-${index}`,
      shipmentId: id,
      at: event.created_at ?? new Date().toISOString(),
      location: event.location?.name ?? event.place?.name ?? "Unknown",
      type: event.code ?? event.type ?? "activity",
      message: event.message ?? event.description ?? "Fleetbase activity recorded.",
      severity: this.mapSeverity(event.severity),
    }));
  }

  async getRoute(id: string): Promise<Route | null> {
    const response = await this.request<any>(`/orders/${encodeURIComponent(id)}/route`);
    if (!response) return null;
    return this.mapRoute(id, response.data ?? response);
  }

  async getRouteOptions(id: string): Promise<RouteOption[]> {
    const response = await this.request<any>(`/orders/${encodeURIComponent(id)}/route-options`);
    const options = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
    return options.map((option: any) => ({
      ...this.mapRoute(id, option),
      tradeoff: option.tradeoff ?? "Operational alternative from Fleetbase.",
      etaImpactHours: Number(option.eta_impact_hours ?? 0),
      connectionBufferHours: Number(option.connection_buffer_hours ?? 0),
      risk: option.risk ?? "medium",
    }));
  }

  async createTask(input: CreateTaskInput) {
    const response = await this.request<any>("/tasks", {
      method: "POST",
      body: JSON.stringify({
        order_id: input.shipmentId,
        title: input.title,
        owner: input.owner,
        due_at: input.dueAt,
        details: input.details,
      }),
    });
    return { id: response?.id ?? response?.data?.id ?? "fleetbase-task", input };
  }

  async createException(input: CreateExceptionInput) {
    const response = await this.request<any>("/exceptions", {
      method: "POST",
      body: JSON.stringify({
        order_id: input.shipmentId,
        type: input.type,
        severity: input.severity,
        summary: input.summary,
      }),
    });
    return { id: response?.id ?? response?.data?.id ?? "fleetbase-exception", input };
  }

  async changeRoute(shipmentId: string, routeId: string): Promise<Route> {
    const response = await this.request<any>(`/orders/${encodeURIComponent(shipmentId)}/route`, {
      method: "PATCH",
      body: JSON.stringify({ route_id: routeId }),
    });
    return this.mapRoute(shipmentId, response?.data ?? response);
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = new URL(path, this.config.baseUrl).toString();
    const response = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...init.headers,
      },
    });

    if (response.status === 404) return null as T;
    if (!response.ok) {
      throw new Error(`Fleetbase request failed: ${response.status} ${response.statusText}`);
    }
    return (await response.json()) as T;
  }

  private mapRoute(shipmentId: string, route: any): Route {
    return {
      id: route.id ?? route.public_id ?? "fleetbase-route",
      shipmentId,
      name: route.name ?? "Fleetbase route",
      legs: (route.legs ?? route.waypoints ?? []).map((leg: any) => ({
        from: leg.from ?? leg.origin?.name ?? "Unknown",
        to: leg.to ?? leg.destination?.name ?? "Unknown",
        mode: leg.mode ?? "truck",
        carrier: leg.carrier ?? "Fleetbase carrier",
        plannedDeparture: leg.planned_departure ?? leg.departure_at ?? "",
        plannedArrival: leg.planned_arrival ?? leg.arrival_at ?? "",
        status: leg.status ?? "planned",
      })),
    };
  }

  private mapStatus(status: string): Shipment["status"] {
    if (["delayed", "exception", "delivered", "planned"].includes(status)) return status as Shipment["status"];
    return status === "completed" ? "delivered" : "in_transit";
  }

  private mapSeverity(severity: string): TrackingEvent["severity"] {
    return severity === "critical" || severity === "warning" ? severity : "info";
  }
}
