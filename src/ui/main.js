const form = document.querySelector("#chatForm");
const input = document.querySelector("#messageInput");
const messages = document.querySelector("#messages");
const toolCalls = document.querySelector("#toolCalls");

addMessage("agent", "Try the scripted flow: What's happening with ABC123? Then ask: What can we do? Then: Handle it. Then: Approve.");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message) return;

  addMessage("user", message);
  input.value = nextPrompt(message);

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  const result = await response.json();
  addMessage("agent", result.message ?? result.error);
  renderTools(result.toolCalls ?? []);
});

function addMessage(role, text) {
  const item = document.createElement("article");
  item.className = `message ${role}`;
  item.textContent = text;
  messages.appendChild(item);
  messages.scrollTop = messages.scrollHeight;
}

function renderTools(calls) {
  toolCalls.replaceChildren(
    ...calls.map((call) => {
      const item = document.createElement("div");
      item.className = `tool ${call.risk.toLowerCase().replaceAll("_", "-")}`;
      item.innerHTML = `<strong>${call.tool}</strong><span>${call.risk}</span>`;
      return item;
    }),
  );
}

function nextPrompt(message) {
  const lower = message.toLowerCase();
  if (lower.includes("what's happening")) return "What can we do?";
  if (lower.includes("what can")) return "Handle it.";
  if (lower.includes("handle")) return "Approve.";
  return "";
}
