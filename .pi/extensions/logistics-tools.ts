import { getLogisticsAdapter } from "../../src/adapters/index.js";
import { createLogisticsTools } from "../../src/logistics-tools/tools.js";

export default function logisticsToolsExtension(pi: any) {
  const adapter = getLogisticsAdapter();
  const tools = createLogisticsTools(adapter);

  for (const tool of tools) {
    pi.registerTool({
      name: tool.name,
      label: tool.label,
      description: `${tool.description} Risk classification: ${tool.risk}.`,
      parameters: tool.parameters,
      execute: async (_toolCallId: string, params: Record<string, any>, ctx: any) => {
        if (tool.risk === "HIGH_RISK_WRITE") {
          const approved = await requestApproval(ctx, `Approve ${tool.name} for ${params.shipmentId}?`);
          if (!approved) {
            return {
              content: [{ type: "text", text: `${tool.name} was not approved and did not run.` }],
              details: { risk: tool.risk, approved: false },
            };
          }
        }

        const result = await tool.execute(params);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          details: { risk: tool.risk, approved: tool.risk !== "HIGH_RISK_WRITE" },
        };
      },
    });
  }
}

async function requestApproval(ctx: any, message: string) {
  if (ctx?.ui?.confirm) return Boolean(await ctx.ui.confirm({ message }));
  if (ctx?.ui?.input) {
    const answer = await ctx.ui.input({ message: `${message} Type APPROVE to continue.` });
    return String(answer).trim().toUpperCase() === "APPROVE";
  }
  throw new Error(`${message} Approval UI is unavailable.`);
}
