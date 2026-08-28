import http from "node:http";
import { createRuntimeAgent } from "./runtime.mjs";

const port = Number(process.env.PORT ?? 3000);
const agent = createRuntimeAgent();

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === "POST" && request.url === "/api/chat") {
      const body = await readJson(request);
      sendJson(response, await agent.handle(String(body.message ?? "")));
      return;
    }

    if (request.method === "GET" && request.url === "/api/dashboard") {
      sendJson(response, agent.snapshot());
      return;
    }

    if (request.method === "POST" && request.url === "/api/approvals/route-change/approve") {
      sendJson(response, await agent.approveRouteChange());
      return;
    }

    if (request.method === "POST" && request.url === "/api/tasks/resolve") {
      const body = await readJson(request);
      sendJson(response, agent.resolveTask(String(body.id ?? "")));
      return;
    }

    if (request.method === "POST" && request.url === "/api/exceptions/resolve") {
      const body = await readJson(request);
      sendJson(response, agent.resolveException(String(body.id ?? "")));
      return;
    }

    if (request.method === "GET" && request.url?.startsWith("/api/health")) {
      sendJson(response, { ok: true, adapter: "mock" });
      return;
    }

    sendJson(response, { error: "Not found" }, 404);
  } catch (error) {
    sendJson(response, { error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});

server.listen(port, () => {
  console.log(`Bludot API listening on http://localhost:${port}`);
});

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function sendJson(response, value, status = 200) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(value, null, 2));
}
