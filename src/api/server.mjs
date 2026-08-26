import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRuntimeAgent } from "./runtime.mjs";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const uiDir = path.resolve(dirname, "../ui");
const port = Number(process.env.PORT ?? 8787);
const agent = createRuntimeAgent();

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === "POST" && request.url === "/api/chat") {
      const body = await readJson(request);
      sendJson(response, await agent.handle(String(body.message ?? "")));
      return;
    }

    if (request.method === "GET" && request.url?.startsWith("/api/health")) {
      sendJson(response, { ok: true, adapter: "mock" });
      return;
    }

    const file = request.url === "/" ? "index.html" : request.url?.replace(/^\//, "") ?? "index.html";
    const safeFile = path.normalize(file).replace(/^(\.\.[/\\])+/, "");
    const data = await readFile(path.join(uiDir, safeFile));
    response.writeHead(200, { "Content-Type": contentType(safeFile) });
    response.end(data);
  } catch (error) {
    sendJson(response, { error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});

server.listen(port, () => {
  console.log(`Logistics AI Agent POC listening on http://localhost:${port}`);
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

function contentType(file) {
  if (file.endsWith(".css")) return "text/css";
  if (file.endsWith(".js")) return "text/javascript";
  return "text/html";
}
