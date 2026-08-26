import { getLogisticsAdapter } from "../adapters/index.js";
import { LogisticsAgent } from "../agent/LogisticsAgent.js";
import { createLogisticsTools } from "../logistics-tools/tools.js";

const agent = new LogisticsAgent(createLogisticsTools(getLogisticsAdapter()));
const messages = ["What's happening with ABC123?", "What can we do?", "Handle it.", "Approve."];

for (const message of messages) {
  const result = await agent.handle(message);
  console.log(`\nUser: ${message}`);
  console.log(`Agent:\n${result.message}`);
}
