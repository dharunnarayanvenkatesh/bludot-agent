const form = document.querySelector("#chatForm");
const input = document.querySelector("#messageInput");
const messages = document.querySelector("#messages");
const toolCalls = document.querySelector("#toolCalls");
const navLinks = [...document.querySelectorAll(".nav-link")];
const viewTitle = document.querySelector("#viewTitle");
const viewAction = document.querySelector("#viewAction");
const viewContent = document.querySelector("#viewContent");
const summaryCards = [...document.querySelectorAll(".summary-card")];

let state = null;
let activeView = "exceptions";

const viewMeta = {
  shipments: { title: "Shipment Board", action: "Refresh ETAs", icon: "sync" },
  exceptions: { title: "Active Exceptions", action: "Sort: Priority", icon: "sort" },
  approvals: { title: "Operations Approvals", action: "Review Queue", icon: "rule" },
  tasks: { title: "Task Queue", action: "Group: Owner", icon: "view_list" },
};

addMessage(
  "agent",
  "Ask about ABC123, request options, then say Handle it. I will stop and ask before a route change.",
);

navLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    setView(link.dataset.view);
  });
});

summaryCards.forEach((card) => {
  card.addEventListener("click", () => {
    if (card.dataset.view) setView(card.dataset.view);
  });
});

viewContent.addEventListener("click", async (event) => {
  const action = event.target.closest("[data-action]");
  if (!action) return;

  const id = action.dataset.id;
  if (action.dataset.action === "ask-agent") {
    await sendChat(`What's happening with ${id}?`);
  }
  if (action.dataset.action === "handle") {
    await sendChat("Handle it.");
  }
  if (action.dataset.action === "approve-route") {
    const result = await postJson("/api/approvals/route-change/approve", {});
    addMessage("agent", result.message);
    renderTools(result.toolCalls ?? []);
    await loadDashboard();
    setView("approvals");
  }
  if (action.dataset.action === "resolve-task") {
    await postJson("/api/tasks/resolve", { id });
    await loadDashboard();
    setView("tasks");
  }
  if (action.dataset.action === "resolve-exception") {
    await postJson("/api/exceptions/resolve", { id });
    await loadDashboard();
    setView("exceptions");
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await sendChat(input.value.trim());
});

loadDashboard();

async function sendChat(message) {
  if (!message) return;

  addMessage("user", message);
  input.value = nextPrompt(message);

  const result = await postJson("/api/chat", { message });
  addMessage("agent", result.message ?? result.error);
  renderTools(result.toolCalls ?? []);
  await loadDashboard();
}

async function loadDashboard() {
  const response = await fetch("/api/dashboard");
  state = await response.json();
  updateSummary();
  renderActiveView();
}

function setView(view) {
  activeView = view || "exceptions";
  navLinks.forEach((link) => link.classList.toggle("active", link.dataset.view === activeView));
  renderActiveView();
}

function renderActiveView() {
  if (!state) return;
  const meta = viewMeta[activeView];
  viewTitle.textContent = meta.title;
  viewAction.innerHTML = `<span class="material-symbols-outlined">${meta.icon}</span>${meta.action}`;

  if (activeView === "shipments") renderShipments();
  if (activeView === "exceptions") renderExceptions();
  if (activeView === "approvals") renderApprovals();
  if (activeView === "tasks") renderTasks();
}

function renderShipments() {
  viewContent.innerHTML = state.shipments
    .map((shipment) => {
      const riskClass = shipment.status === "delayed" || shipment.status === "exception" ? "urgent" : "";
      const docText = shipment.documents?.find((doc) => doc.status === "missing")?.name ?? "Docs clear";
      return `
        <article class="exception-card ${riskClass}">
          <div>
            <div class="card-meta">
              <span class="badge ${riskClass ? "critical" : "moderate"}"><i></i>${label(shipment.status)}</span>
              <code>ID: ${shipment.id}</code>
              <small><span class="material-symbols-outlined">pin_drop</span>${escapeHtml(shortLocation(shipment.currentLocation))}</small>
            </div>
            <h3>${escapeHtml(shipment.origin)} -> ${escapeHtml(shipment.destination)}</h3>
            <p>${escapeHtml(shipment.risks[0] ?? "No active risk.")}</p>
            <div class="lane-card">
              <span><small>Origin</small><strong>${escapeHtml(shipment.origin)}</strong></span>
              <span class="material-symbols-outlined">arrow_right_alt</span>
              <span><small>Current</small><strong>${escapeHtml(shortLocation(shipment.currentLocation))}</strong></span>
              <span class="material-symbols-outlined">arrow_right_alt</span>
              <span><small>Destination</small><strong>${escapeHtml(shipment.destination)}</strong></span>
            </div>
          </div>
          <div class="card-actions">
            <button class="primary-action" type="button" data-action="ask-agent" data-id="${shipment.id}">
              <span class="material-symbols-outlined">smart_toy</span>Ask Agent
            </button>
            <button class="secondary-action" type="button" data-action="handle" data-id="${shipment.id}">
              <span class="material-symbols-outlined">build_circle</span>Handle
            </button>
            <button class="chip-button" type="button">${escapeHtml(docText)}</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderExceptions() {
  const exceptions = state.exceptions.filter((item) => item.status !== "resolved");
  viewContent.innerHTML = exceptions.length
    ? exceptions.map(renderException).join("")
    : `<div class="empty-state">No active exceptions.</div>`;
}

function renderException(exception) {
  const critical = exception.severity === "critical";
  return `
    <article class="exception-card ${critical ? "urgent" : ""}">
      <div>
        <div class="card-meta">
          <span class="badge ${critical ? "critical" : "moderate"}"><i></i>${critical ? "High Risk" : "Moderate"}</span>
          <code>ID: ${escapeHtml(exception.shipmentId)}</code>
          <small><span class="material-symbols-outlined">schedule</span>${formatDate(exception.createdAt)}</small>
        </div>
        <h3>${escapeHtml(titleFromType(exception.type))}</h3>
        <p>${escapeHtml(exception.summary)}</p>
      </div>
      <div class="card-actions">
        <button class="primary-action" type="button" data-action="ask-agent" data-id="${exception.shipmentId}">
          <span class="material-symbols-outlined">smart_toy</span>Ask Agent
        </button>
        <button class="ghost-action" type="button" data-action="resolve-exception" data-id="${exception.id}">
          <span class="material-symbols-outlined">check_circle</span>Resolve
        </button>
      </div>
    </article>
  `;
}

function renderApprovals() {
  viewContent.innerHTML = state.approvals.length
    ? state.approvals.map((approval) => `
      <article class="exception-card urgent">
        <div>
          <div class="card-meta">
            <span class="badge critical"><i></i>${escapeHtml(label(approval.type))}</span>
            <code>${escapeHtml(approval.id)}</code>
            <small><span class="material-symbols-outlined">schedule</span>${formatDate(approval.requestedAt)}</small>
          </div>
          <h3>Approve Route Change for ${escapeHtml(approval.shipmentId)}</h3>
          <p>${escapeHtml(approval.summary)} ${escapeHtml(approval.impact)}</p>
          <div class="lane-card">
            <span><small>Route</small><strong>${escapeHtml(approval.routeId)}</strong></span>
            <span class="material-symbols-outlined">verified</span>
            <span><small>Status</small><strong>Human approval required</strong></span>
          </div>
        </div>
        <div class="card-actions">
          <button class="primary-action" type="button" data-action="approve-route">
            <span class="material-symbols-outlined">done</span>Approve
          </button>
          <button class="secondary-action" type="button" data-action="ask-agent" data-id="${approval.shipmentId}">
            <span class="material-symbols-outlined">visibility</span>Inspect
          </button>
        </div>
      </article>
    `).join("")
    : `<div class="empty-state">No pending approvals. Say "Handle it." in chat to create one.</div>`;
}

function renderTasks() {
  viewContent.innerHTML = state.tasks.length
    ? state.tasks.map((task) => `
      <article class="exception-card ${task.status === "done" ? "done-card" : ""}">
        <div>
          <div class="card-meta">
            <span class="badge ${task.status === "done" ? "moderate" : "critical"}"><i></i>${escapeHtml(label(task.status))}</span>
            <code>${escapeHtml(task.id)}</code>
            <small><span class="material-symbols-outlined">person</span>${escapeHtml(task.owner)}</small>
          </div>
          <h3>${escapeHtml(task.title)}</h3>
          <p>${escapeHtml(task.details)} Due ${formatDate(task.dueAt)} for ${escapeHtml(task.shipmentId)}.</p>
        </div>
        <div class="card-actions">
          <button class="secondary-action" type="button" data-action="ask-agent" data-id="${task.shipmentId}">
            <span class="material-symbols-outlined">smart_toy</span>Ask Agent
          </button>
          <button class="primary-action" type="button" data-action="resolve-task" data-id="${task.id}" ${task.status === "done" ? "disabled" : ""}>
            <span class="material-symbols-outlined">task_alt</span>${task.status === "done" ? "Done" : "Mark Done"}
          </button>
        </div>
      </article>
    `).join("")
    : `<div class="empty-state">No tasks yet.</div>`;
}

function updateSummary() {
  const [critical, moderate, low, action] = summaryCards;
  critical.querySelector("strong").textContent = state.summary.critical;
  moderate.querySelector("strong").textContent = state.summary.moderate;
  low.querySelector("strong").textContent = state.summary.tasksOpen;
  low.querySelector("em").textContent = "Open tasks";
  action.querySelector("p").textContent = `${state.summary.approvalsPending} approval pending`;
}

function addMessage(role, text) {
  const item = document.createElement("article");
  item.className = `message ${role}`;
  item.textContent = text;
  messages.appendChild(item);
  messages.scrollTop = messages.scrollHeight;
}

function renderTools(calls) {
  if (!calls.length) {
    toolCalls.innerHTML = `<div class="empty-state">No tool calls yet.</div>`;
    return;
  }

  toolCalls.replaceChildren(
    ...calls.map((call) => {
      const item = document.createElement("div");
      item.className = `tool ${call.risk.toLowerCase().replaceAll("_", "-")}`;
      item.innerHTML = `
        <div>
          <strong>${escapeHtml(call.tool)}</strong>
          <span>${escapeHtml(call.risk)}</span>
        </div>
        <small>${escapeHtml(summarizeResult(call.result))}</small>
      `;
      return item;
    }),
  );
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.json();
}

function summarizeResult(result) {
  if (!result) return "No result";
  if (Array.isArray(result)) return `${result.length} record${result.length === 1 ? "" : "s"}`;
  if (result.id && result.name) return `${result.id}: ${result.name}`;
  if (result.id) return `Created or read ${result.id}`;
  if (result.status) return `${result.status}`;
  if (result.ok) return "Completed";
  return "Completed";
}

function nextPrompt(message) {
  const lower = message.toLowerCase();
  if (lower.includes("what's happening")) return "What can we do?";
  if (lower.includes("what can")) return "Handle it.";
  if (lower.includes("handle")) return "Approve.";
  return "";
}

function label(value) {
  return String(value).replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function shortLocation(value) {
  return String(value).split(",")[0];
}

function titleFromType(type) {
  return label(type);
}

function formatDate(value) {
  if (!value) return "No date";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
