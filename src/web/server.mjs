import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const uiDir = path.resolve(dirname, "../ui");
const port = Number(process.env.PORT ?? 8787);
const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:3000";

const server = http.createServer(async (request, response) => {
  try {
    if (request.url?.startsWith("/api/")) {
      proxyApi(request, response);
      return;
    }

    const file = request.url === "/" ? "index.html" : request.url?.replace(/^\//, "") ?? "index.html";
    const safeFile = path.normalize(file).replace(/^(\.\.[/\\])+/, "");
    const filePath = path.join(uiDir, safeFile);
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) throw new Error("Not found");

    response.writeHead(200, { "Content-Type": contentType(safeFile) });
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain" });
    response.end("Not found");
  }
});

server.listen(port, () => {
  console.log(`Bludot web listening on http://localhost:${port}`);
});

function proxyApi(request, response) {
  const target = new URL(request.url ?? "/", apiBaseUrl);
  const proxyRequest = http.request(
    target,
    {
      method: request.method,
      headers: {
        ...request.headers,
        host: target.host,
      },
    },
    (proxyResponse) => {
      response.writeHead(proxyResponse.statusCode ?? 502, proxyResponse.headers);
      proxyResponse.pipe(response);
    },
  );

  proxyRequest.on("error", (error) => {
    response.writeHead(502, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: `API unavailable: ${error.message}` }));
  });

  request.pipe(proxyRequest);
}

function contentType(file) {
  if (file.endsWith(".css")) return "text/css";
  if (file.endsWith(".js")) return "text/javascript";
  return "text/html";
}
