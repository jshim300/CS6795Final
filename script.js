"use strict";
const THRESHOLD = 0.7;   // strong enough to select immediately
const MINIMUM = 0.3;     // weakest option worth trying
const MEMORY = 4;        // number of recently examined options remembered
const TRIALS = 100;      // random menu orders per condition
const DEFAULT_STRENGTH = 0.1;

const LABELS = {
  profile: ["Profile", "Personal"], security: ["Security", "Access"],
  settings: ["Settings", "Preferences"], help: ["Help", "Resources"],
  activity: ["Activity", "Activity"], billing: ["Billing", "Billing"],
  documents: ["Documents", "Documents"], alerts: ["Alerts", "Updates"],
  analytics: ["Analytics", "Insights"], reports: ["Reports", "Summaries"],
  history: ["History", "Records"], tools: ["Tools", "Utilities"],

  editProfile: ["Edit Profile", "My Details"], photo: ["Profile Photo", "Appearance"], publicView: ["Public View", "Visibility"],
  password: ["Change Password", "Credentials"], twoFactor: ["Two-Factor Authentication", "Verification"], devices: ["Signed-in Devices", "Sessions"],
  notifications: ["Notifications", "Communication"], language: ["Language", "Region"], privacy: ["Privacy", "Permissions"],
  support: ["Contact Support", "Connect"], faq: ["FAQs", "Learn More"], guide: ["User Guide", "Getting Started"],
  logins: ["Recent Logins", "Entries"], actions: ["Recent Actions", "Timeline"], exportActivity: ["Export Activity", "Export"],
  payment: ["Payment Methods", "Wallet"], invoices: ["Invoices", "Statements"], plan: ["Subscription Plan", "Membership"],
  files: ["My Files", "Library"], shared: ["Shared Files", "Collaboration"], upload: ["Upload", "Add"],
  inbox: ["Message Inbox", "Inbox"], announcements: ["Announcements", "News"], reminders: ["Reminders", "Follow-ups"],
  usage: ["Usage Statistics", "Metrics"], trends: ["Trends", "Patterns"], compare: ["Compare Periods", "Compare"],
  monthly: ["Monthly Report", "Monthly"], custom: ["Custom Report", "Builder"], scheduled: ["Scheduled Reports", "Queue"],
  past: ["Past Changes", "Log"], archive: ["Archive", "Storage"], restore: ["Restore Items", "Recovery"],
  importData: ["Import Data", "Transfer"], integrations: ["Integrations", "Connections"], calculator: ["Calculator", "Helpers"]
};

const TREE = {
  profile: ["editProfile", "photo", "publicView"],
  security: ["password", "twoFactor", "devices"],
  settings: ["notifications", "language", "privacy"],
  help: ["support", "faq", "guide"],
  activity: ["logins", "actions", "exportActivity"],
  billing: ["payment", "invoices", "plan"],
  documents: ["files", "shared", "upload"],
  alerts: ["inbox", "announcements", "reminders"],
  analytics: ["usage", "trends", "compare"],
  reports: ["monthly", "custom", "scheduled"],
  history: ["past", "archive", "restore"],
  tools: ["importData", "integrations", "calculator"]
};

const ALL = Object.keys(TREE);
const MENUS = { 4: ALL.slice(0, 4), 12: ALL };
const TASKS = {
  password: { name: "Change your password", path: ["security", "password"], assoc: {
    security: [0.9, 0.5], settings: [0.5, 0.5], profile: [0.35, 0.45], help: [0.2, 0.25], tools: [0.15, 0.3], history: [0.15, 0.3],
    password: [0.95, 0.55], twoFactor: [0.45, 0.45], devices: [0.25, 0.35], privacy: [0.35, 0.4], editProfile: [0.25, 0.35], logins: [0.25, 0.3] } },
  name: { name: "Update your name", path: ["profile", "editProfile"], assoc: {
    profile: [0.9, 0.55], settings: [0.45, 0.5], security: [0.15, 0.3], documents: [0.15, 0.2], tools: [0.1, 0.25],
    editProfile: [0.95, 0.55], publicView: [0.4, 0.4], photo: [0.35, 0.45], privacy: [0.2, 0.3] } },
  email: { name: "Change email preferences", path: ["settings", "notifications"], assoc: {
    settings: [0.75, 0.55], alerts: [0.6, 0.55], profile: [0.4, 0.4], help: [0.15, 0.2], tools: [0.2, 0.25],
    notifications: [0.9, 0.55], inbox: [0.45, 0.5], reminders: [0.4, 0.35], announcements: [0.35, 0.35], privacy: [0.3, 0.35], editProfile: [0.25, 0.35] } },
  support: { name: "Contact customer support", path: ["help", "support"], assoc: {
    help: [0.9, 0.5], alerts: [0.2, 0.3], tools: [0.2, 0.4], documents: [0.1, 0.2], settings: [0.2, 0.25],
    support: [0.95, 0.5], faq: [0.5, 0.45], guide: [0.4, 0.4], inbox: [0.35, 0.35], integrations: [0.1, 0.35] } },
  twoFactor: { name: "Enable two-factor authentication", path: ["security", "twoFactor"], assoc: {
    security: [0.9, 0.5], settings: [0.5, 0.5], profile: [0.3, 0.4], tools: [0.15, 0.3], help: [0.15, 0.2],
    twoFactor: [0.95, 0.55], password: [0.45, 0.45], devices: [0.4, 0.4], privacy: [0.35, 0.4], logins: [0.3, 0.3] } }
};

const labelOf = (id, clarity) => LABELS[id][clarity === "clear" ? 0 : 1];
const strengthOf = (task, id, clarity) => {
  const a = TASKS[task].assoc[id];
  return a ? a[clarity === "clear" ? 0 : 1] : DEFAULT_STRENGTH;
};
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
const ordered = (ids, seed) => [...ids].sort((a, b) => hash(seed + ":" + a) - hash(seed + ":" + b));
function simulate(task, size, clarity, trial) {
  const goal = TASKS[task].path[1];
  const tried = new Set();            // paths that already failed
  const result = { examined: 0, errors: 0, success: false, trace: [] };
  const log = (text, menu, focus) =>
    result.trace.push({ text, menu, focus, examined: result.examined, errors: result.errors });

  function choose(options, menu) {
    const memory = [];
    for (const id of options) {
      if (tried.has(id)) continue;
      const strength = strengthOf(task, id, clarity);
      result.examined++;
      log(`Examined "${labelOf(id, clarity)}" (association ${strength.toFixed(2)})`, menu, id);
      if (strength >= THRESHOLD) return id;           // IF strong match, THEN select
      memory.push({ id, strength });
      if (memory.length > MEMORY) memory.shift();     // forget the oldest
    }
    memory.sort((a, b) => b.strength - a.strength);   // ELSE use best remembered
    return memory.length && memory[0].strength >= MINIMUM ? memory[0].id : null;
  }

  let category;
  while (!result.success && (category = choose(ordered(MENUS[size], trial), null))) {
    if (!TASKS[task].path.includes(category)) result.errors++;
    log(`Selected "${labelOf(category, clarity)}"`, category, null);

    let item;
    while ((item = choose(ordered(TREE[category], trial), category))) {
      log(`Selected "${labelOf(item, clarity)}"`, category, item);
      if (item === goal) { result.success = true; break; }
      result.errors++;
      tried.add(item);
      log("Wrong item. Backtrack.", category, null);
    }
    if (!result.success) {
      tried.add(category);
      log("Nothing else plausible here. Backtrack.", null, null);
    }
  }
  log(result.success ? "Task completed." : "Task failed: no plausible option remembered.",
      result.success ? category : null, result.success ? goal : null);
  return result;
}

function evaluate() {
  const rows = [];
  for (const size of [4, 12])
    for (const clarity of ["clear", "ambiguous"]) {
      let examined = 0, errors = 0, successes = 0, n = 0;
      for (const task of Object.keys(TASKS))
        for (let trial = 1; trial <= TRIALS; trial++) {
          const r = simulate(task, size, clarity, trial);
          examined += r.examined; errors += r.errors; successes += r.success; n++;
        }
      rows.push({ size, clarity, examined: examined / n, errors: errors / n, success: 100 * successes / n });
    }
  return rows;
}

const $ = id => document.getElementById(id);
let trial = 1, timer;

for (const [id, t] of Object.entries(TASKS)) $("task").add(new Option(t.name, id));

function drawMenu(category, focus) {
  const size = $("size").value, clarity = $("clarity").value;
  $("crumb").textContent = category ? "Home > " + labelOf(category, clarity) : "Home";
  $("menu").replaceChildren(...ordered(category ? TREE[category] : MENUS[size], trial).map(id => {
    const box = document.createElement("div");
    box.textContent = labelOf(id, clarity);
    box.className = id === focus ? "item focus" : "item";
    return box;
  }));
}

function reset() {
  clearInterval(timer);
  $("goal").textContent = "Goal: " + TASKS[$("task").value].name;
  $("log").replaceChildren();
  $("examined").textContent = $("errors").textContent = $("success").textContent = "-";
  drawMenu(null);
}

$("run").onclick = () => {
  reset();
  const result = simulate($("task").value, $("size").value, $("clarity").value, trial);
  let i = 0;
  timer = setInterval(() => {
    const step = result.trace[i++];
    const line = document.createElement("li");
    line.textContent = step.text;
    $("log").append(line);
    $("log").scrollTop = $("log").scrollHeight;
    drawMenu(step.menu, step.focus);
    $("examined").textContent = step.examined;
    $("errors").textContent = step.errors;
    if (i === result.trace.length) {
      $("success").textContent = result.success ? "Yes" : "No";
      clearInterval(timer);
    }
  }, 600);
};

$("shuffle").onclick = () => { trial++; reset(); };
["task", "size", "clarity"].forEach(id => $(id).onchange = reset);

$("evaluate").onclick = () => {
  $("results").innerHTML = "<tr><th>Options</th><th>Labels</th><th>Options examined</th><th>Incorrect selections</th><th>Success</th></tr>" +
    evaluate().map(r => `<tr><td>${r.size}</td><td>${r.clarity}</td><td>${r.examined.toFixed(2)}</td><td>${r.errors.toFixed(2)}</td><td>${r.success.toFixed(1)}%</td></tr>`).join("");
};

reset();
