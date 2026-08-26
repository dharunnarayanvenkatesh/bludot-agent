import { getLogisticsAdapter } from "../adapters/index.js";
import { createLogisticsTools } from "../logistics-tools/tools.js";

export async function createLogisticsPiSession() {
  const pi = await loadPiSdk();
  const adapter = getLogisticsAdapter();
  const customTools = createLogisticsTools(adapter).map((tool) =>
    pi.defineTool({
      name: tool.name,
      label: tool.label,
      description: `${tool.description} Risk: ${tool.risk}.`,
      parameters: tool.parameters,
      execute: async (_toolCallId: string, params: Record<string, any>) => ({
        content: [{ type: "text", text: JSON.stringify(await tool.execute(params), null, 2) }],
        details: { risk: tool.risk },
      }),
    }),
  );

  return pi.createAgentSession({
    tools: [],
    customTools,
    sessionManager: pi.SessionManager.inMemory(),
  });
}

async function loadPiSdk(): Promise<any> {
  try {
    return await import("@earendil-works/pi-coding-agent");
  } catch {
    try {
      return await import("@mariozechner/pi-coding-agent");
    } catch {
      throw new Error(
        "Install Pi to use the SDK bridge: npm install @earendil-works/pi-coding-agent",
      );
    }
  }
}
