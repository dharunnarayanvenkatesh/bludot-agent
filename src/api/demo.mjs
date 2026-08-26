import { createRuntimeAgent } from "./runtime.mjs";

const agent = createRuntimeAgent();
const messages = ["What's happening with ABC123?", "What can we do?", "Handle it.", "Approve."];

for (const message of messages) {
  const result = await agent.handle(message);
  console.log(`\nUser: ${message}`);
  console.log(`Agent:\n${result.message}`);
}
