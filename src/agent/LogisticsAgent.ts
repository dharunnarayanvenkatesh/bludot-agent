import { LogisticsTool } from "../logistics-tools/tools.js";
import { RouteOption, Shipment, TrackingEvent } from "../adapters/types.js";

interface PendingApproval {
  tool: "route_change";
  shipmentId: string;
  routeId: string;
}

export interface AgentTurnResult {
  message: string;
  toolCalls: Array<{ tool: string; risk: string; result: unknown }>;
  approvalRequired?: PendingApproval;
}

export class LogisticsAgent {
  private pendingApproval: PendingApproval | null = null;

  constructor(private readonly tools: LogisticsTool[]) {}

  async handle(message: string): Promise<AgentTurnResult> {
    const normalized = message.toLowerCase();
    const shipmentId = this.extractShipmentId(message) ?? "ABC123";
    const toolCalls: AgentTurnResult["toolCalls"] = [];

    if (this.pendingApproval && /\b(approve|approved|yes|go ahead|confirm)\b/i.test(message)) {
      const approval = this.pendingApproval;
      this.pendingApproval = null;
      const route = await this.call("route_change", approval, toolCalls);
      const verified = await this.call("shipment_route", { id: approval.shipmentId }, toolCalls);
      return {
        message: [
          `Approved route change completed for ${approval.shipmentId}.`,
          `New route: ${(route as any).name}.`,
          `Verified backend route: ${(verified as any).name}.`,
          "The recovery route is now active.",
        ].join("\n"),
        toolCalls,
      };
    }

    if (normalized.includes("handle it")) {
      const exception = await this.call(
        "exception_create",
        {
          shipmentId,
          type: "connection_risk",
          severity: "critical",
          summary: "Late Chennai departure put the Colombo connection at risk.",
        },
        toolCalls,
      );
      const task = await this.call(
        "task_create",
        {
          shipmentId,
          title: "Obtain missing Export Declaration",
          owner: "Documentation desk",
          dueAt: "2026-08-26T11:00:00+05:30",
          details: "Export Declaration is required before Colombo transshipment cutoff.",
        },
        toolCalls,
      );
      const options = (await this.call("shipment_route_options", { id: shipmentId }, toolCalls)) as RouteOption[];
      const best = options[0];
      if (best) {
        this.pendingApproval = { tool: "route_change", shipmentId, routeId: best.id };
      }
      return {
        message: [
          `Handled the safe actions for ${shipmentId}:`,
          `- Created exception ${(exception as any).id} for the Colombo connection risk.`,
          `- Created task ${(task as any).id} for the missing Export Declaration.`,
          best
            ? `- Found alternate route "${best.name}" with ${best.connectionBufferHours}h buffer and ${best.etaImpactHours}h ETA impact.`
            : "- No alternate route was available.",
          best
            ? "Changing the route is high risk. Please reply `Approve` before I change it."
            : "No route approval is needed right now.",
        ].join("\n"),
        toolCalls,
        approvalRequired: this.pendingApproval ?? undefined,
      };
    }

    if (normalized.includes("what can") || normalized.includes("options") || normalized.includes("do?")) {
      const options = (await this.call("shipment_route_options", { id: shipmentId }, toolCalls)) as RouteOption[];
      return {
        message: this.formatActions(shipmentId, options),
        toolCalls,
      };
    }

    const shipment = (await this.call("shipment_get", { id: shipmentId }, toolCalls)) as Shipment | null;
    const timeline = (await this.call("shipment_timeline", { id: shipmentId }, toolCalls)) as TrackingEvent[];
    const route = await this.call("shipment_route", { id: shipmentId }, toolCalls);

    if (!shipment) {
      return {
        message: `I could not find shipment ${shipmentId}.`,
        toolCalls,
      };
    }

    return {
      message: this.formatShipmentSummary(shipment, timeline, route as any),
      toolCalls,
    };
  }

  private async call(name: string, params: Record<string, any>, toolCalls: AgentTurnResult["toolCalls"]) {
    const tool = this.tools.find((candidate) => candidate.name === name);
    if (!tool) throw new Error(`Tool ${name} is not registered`);
    if (tool.risk === "HIGH_RISK_WRITE" && name === "route_change" && !this.pendingApproval) {
      throw new Error("route_change requires explicit approval.");
    }
    const result = await tool.execute(params);
    toolCalls.push({ tool: tool.name, risk: tool.risk, result });
    return result;
  }

  private extractShipmentId(message: string) {
    return message.match(/\b[A-Z]{2,}\d{2,}\b/i)?.[0].toUpperCase();
  }

  private formatShipmentSummary(shipment: Shipment, timeline: TrackingEvent[], route: any) {
    const missingDocs = shipment.documents.filter((doc) => doc.status === "missing").map((doc) => doc.name);
    const legs = route?.legs?.map((leg: any) => `${leg.from} -> ${leg.to} (${leg.status}, ${leg.carrier})`) ?? [];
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

  private formatActions(shipmentId: string, options: RouteOption[]) {
    const routeText = options.length
      ? options
          .map(
            (option) =>
              `- Consider ${option.name}: ${option.tradeoff} Buffer ${option.connectionBufferHours}h, ETA impact ${option.etaImpactHours}h, risk ${option.risk}.`,
          )
          .join("\n")
      : "- No alternate route options found.";

    return [
      `For ${shipmentId}, I would take these operational actions:`,
      "- Create a critical exception for the reduced Colombo connection buffer.",
      "- Create a documentation follow-up task for the missing Export Declaration.",
      routeText,
      "I can do the safe writes automatically. I will ask before changing the route.",
    ].join("\n");
  }
}
