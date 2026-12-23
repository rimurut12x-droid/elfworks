// Elfworks workshop server. A long-lived Netlify Server process runs the gift
// queue: it hands one request at a time to a Netlify Agent Runner on the
// workshop site, follows the run while it works, streams every step to the
// people watching, checks the agent's diff, and only then delivers the gift.
import { onStart, onShutdown, onHealthCheck } from "@netlify/server";
import { getStore } from "@netlify/blobs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { GiftError, validate, makeSlug, buildPrompt, checkDiff, publicGift } from "./gifts.mjs";

const API = "https://api.netlify.com/api/v1";
const TOKEN = process.env.ELFWORKS_NETLIFY_TOKEN;
const WORKSHOP = process.env.WORKSHOP_SITE_ID;
const DAILY_CAP = Number(process.env.DAILY_CAP || 6);
const PER_IP_CAP = Number(process.env.PER_IP_CAP || 2);
const RUN_TIMEOUT_MS = 25 * 60 * 1000;
const MODEL = process.env.ELF_MODEL || "claude-haiku-5-5";

const gifts = new Map(); // id -> gift
const queue = []; // ids waiting for the elf
let active = null; // id being built right now
const watchers = new Map(); // id | "*" -> Set<SSE writer>
let day = { date: today(), count: 0, ips: {} };
const boot = { id: Math.random().toString(36).slice(2, 8), startedAt: Date.now(), resumed: 0 };

function today() {
  return new Date().toISOString().slice(0, 10);
}
const store = () => getStore({ name: "elfworks", consistency: "strong" });

// ---------- persistence ----------

const dirty = new Set();
async function save() {
  const ids = [...dirty];
  dirty.clear();
  await Promise.all(ids.map((id) => store().setJSON(`gift/${id}`, gifts.get(id)).catch((e) => console.log(`[elf] save ${id}: ${e.message}`))));
  await store().setJSON("state", { queue, active, day }).catch((e) => console.log(`[elf] save state: ${e.message}`));
}
function touch(g) {
  g.updatedAt = Date.now();
  dirty.add(g.id);
  broadcast(g);
}
setInterval(() => dirty.size && save(), 2000).unref();

onStart(async () => {
  try {
    const { blobs } = await store().list({ prefix: "gift/" });
    for (const { key } of blobs) {
      const g = await store().get(key, { type: "json" });
      if (g) gifts.set(g.id, g);
    }
    const st = await store().get("state", { type: "json" });
    if (st) {
      queue.push(...st.queue.filter((id) => gifts.has(id)));
      active = st.active && gifts.has(st.active) ? st.active : null;
      if (st.day?.date === today()) day = st.day;
    }
    // Gifts the elves made before launch, so the gallery is never empty.
    const seeds = JSON.parse(await readFile(join(import.meta.dirname, "seed.json"), "utf8"));
    for (const g of seeds) if (!gifts.has(g.id)) gifts.set(g.id, g);
    if (active) boot.resumed = 1;
    console.log(`[elf] instance ${boot.id} up: ${gifts.size} gifts, ${queue.length} queued, active=${active}`);
  } catch (e) {
    console.log(`[elf] restore skipped: ${e.message}`);
  }
});

onShutdown(async ({ drained }) => {
  // The agent keeps working on Netlify's side while we're gone; the next
  // instance reloads `active` from Blobs and picks up following it.
  for (const g of gifts.values()) dirty.add(g.id);
  await save();
  for (const set of watchers.values()) for (const w of set) w.close();
  await drained;
});

onHealthCheck(() => ({
  utilization: { gift_queue: Math.min(1, queue.length / 10) },
  namedMetrics: { queued: queue.length, building: active ? 1 : 0, gifts: gifts.size, made_today: day.count },
}));

// ---------- netlify api ----------

async function api(path, init = {}) {
  const r = await fetch(API + path, { ...init, headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json", ...(init.headers ?? {}) } });
  const text = await r.text();
  if (!r.ok) throw new Error(`Netlify API ${r.status}: ${text.slice(0, 200)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// ---------- the elf loop ----------

function step(g, title, message = "") {
  const last = g.steps.at(-1);
  if (last && last.title === title) return;
  g.steps.push({ at: Date.now(), title: String(title).slice(0, 160), message: String(message).slice(0, 240) });
  if (g.steps.length > 60) g.steps.splice(0, g.steps.length - 60);
  touch(g);
}

function finish(g, status, extra = {}) {
  Object.assign(g, { status, doneAt: Date.now() }, extra);
  touch(g);
  if (active === g.id) active = null;
  broadcastQueue();
}

async function startNext() {
  if (active || !queue.length || !TOKEN || !WORKSHOP) return;
  const id = queue.shift();
  const g = gifts.get(id);
  if (!g) return;
  active = id;
  g.status = "building";
  g.startedAt = Date.now();
  step(g, "Elf assigned", "Your request is on the workbench.");
  broadcastQueue();
  try {
    const run = await api(`/sites/${WORKSHOP}/agent_runners`, {
      method: "POST",
      body: JSON.stringify({ prompt: buildPrompt(g.request, g.slug), effort: "low", model: MODEL }),
    });
    g.runId = run.id;
    touch(g);
  } catch (e) {
    console.log(`[elf] start ${id}: ${e.message}`);
    finish(g, "failed", { error: "The workshop is out of elf-power right now. Try again later." });
  }
}

const QUIET = /^(run command|read|write|edit|glob|grep|bash|todo)/i;
function friendly(t) {
  const s = String(t ?? "").trim();
  if (!s) return null;
  if (/environment ready/i.test(s)) return "Workbench set up";
  if (/agents\.md/i.test(s)) return "Reading the workshop rules";
  if (/gifts\/.+index\.html/i.test(s) && /write|creat/i.test(s)) return "Crafting the gift page";
  if (/deploy/i.test(s)) return "Wrapping it up (deploying a preview)";
  if (QUIET.test(s)) return null;
  return s.length > 120 ? s.slice(0, 117) + "…" : s;
}

async function follow() {
  if (!active) return startNext();
  const g = gifts.get(active);
  if (!g?.runId) return;
  if (Date.now() - g.startedAt > RUN_TIMEOUT_MS) {
    api(`/agent_runners/${g.runId}/stop`, { method: "POST" }).catch(() => {});
    return finish(g, "failed", { error: "The elf took too long and went for cocoa." });
  }
  let run;
  try {
    run = await api(`/agent_runners/${g.runId}`);
  } catch (e) {
    return console.log(`[elf] poll ${g.id}: ${e.message}`);
  }
  const label = friendly(run.current_task);
  if (label) step(g, label);
  if (run.state === "new" || run.state === "running") return;

  if (run.state !== "done") return finish(g, "failed", { error: `The elf couldn't finish (${run.state}).` });

  g.status = "checking";
  step(g, "Inspecting the elf's work", "Making sure only the gift page changed.");
  try {
    const diff = await api(`/agent_runners/${g.runId}/diff`);
    const text = typeof diff === "string" ? diff : diff.diff ?? diff.result_diff ?? JSON.stringify(diff);
    const check = checkDiff(text || run.result_diff, g.slug);
    const sessions = await api(`/agent_runners/${g.runId}/sessions?per_page=5`).catch(() => []);
    const credits = (Array.isArray(sessions) ? sessions : []).reduce((a, s) => a + (s.usage?.total_credits_cost ?? 0), 0);
    if (!check.ok) return finish(g, "failed", { error: check.reason, credits });
    const base = run.latest_session_deploy_url || sessions.find?.((s) => s.deploy_url)?.deploy_url;
    if (!base) return finish(g, "failed", { error: "The gift was built but never wrapped (no preview deploy).", credits });
    step(g, "Gift wrapped!", "Ready to send.");
    finish(g, "ready", { url: `${base.replace(/\/$/, "")}/gifts/${g.slug}/`, credits });
  } catch (e) {
    console.log(`[elf] finish ${g.id}: ${e.message}`);
    finish(g, "failed", { error: "Couldn't inspect the elf's work." });
  }
}

let busy = false;
setInterval(async () => {
  if (busy) return;
  busy = true;
  try {
    await follow();
  } finally {
    busy = false;
  }
}, 6000).unref();

// ---------- live updates (Server-Sent Events) ----------

function sse(key) {
  const enc = new TextEncoder();
  let ctrl;
  let ping;
  const w = {
    send: (obj) => {
      try {
        ctrl.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
      } catch {}
    },
    close: () => {
      try {
        ctrl.close();
      } catch {}
    },
  };
  const stream = new ReadableStream({
    start(c) {
      ctrl = c;
      if (!watchers.has(key)) watchers.set(key, new Set());
      watchers.get(key).add(w);
      ping = setInterval(() => w.send({ t: "ping" }), 20000);
    },
    cancel() {
      clearInterval(ping);
      watchers.get(key)?.delete(w);
    },
  });
  return { w, response: new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } }) };
}

function queueView() {
  const cur = active ? gifts.get(active) : null;
  return {
    t: "queue",
    building: cur ? { recipient: cur.request.recipient, occasion: cur.request.occasion, vibe: cur.request.vibe, startedAt: cur.startedAt, steps: cur.steps.slice(-6) } : null,
    waiting: queue.length,
    madeToday: day.count,
    cap: DAILY_CAP,
    instance: boot.id,
    upSec: Math.round((Date.now() - boot.startedAt) / 1000),
    resumed: boot.resumed,
    gallery: gallery(),
  };
}
function gallery() {
  return [...gifts.values()]
    .filter((g) => g.status === "ready" && g.request.gallery)
    .sort((a, b) => b.doneAt - a.doneAt)
    .slice(0, 12)
    .map((g) => ({ id: g.id, recipient: g.request.recipient, occasion: g.request.occasion, vibe: g.request.vibe, loves: g.request.loves }));
}
function broadcastQueue() {
  const v = queueView();
  for (const w of watchers.get("*") ?? []) w.send(v);
}
function broadcast(g) {
  const pos = queue.indexOf(g.id);
  for (const w of watchers.get(g.id) ?? []) w.send({ t: "gift", gift: publicGift(g, { full: true }), position: pos >= 0 ? pos + 1 : 0 });
  if (g.id === active) broadcastQueue();
}

// ---------- http ----------

const json = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

export default async (req, context) => {
  const url = new URL(req.url);
  const p = url.pathname;

  if (p === "/api/gifts" && req.method === "POST") {
    if (day.date !== today()) day = { date: today(), count: 0, ips: {} };
    let input;
    try {
      input = await req.json();
    } catch {
      return json({ error: "Bad request." }, 400);
    }
    if (input.website) return json({ error: "Bad request." }, 400); // honeypot
    if (!TOKEN || !WORKSHOP) return json({ error: "The workshop is closed for setup. Browse the gallery for now!" }, 503);
    try {
      const request = validate(input);
      if (day.count >= DAILY_CAP) return json({ error: `The elves made ${DAILY_CAP} gifts today and are napping. Come back tomorrow (UTC), or browse the gallery.` }, 429);
      const ip = context?.ip ?? "?";
      if ((day.ips[ip] ?? 0) >= PER_IP_CAP) return json({ error: "You've commissioned your share of gifts today. The elves thank you!" }, 429);
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      const g = { id, slug: makeSlug(request.recipient), request, status: "queued", steps: [], createdAt: Date.now() };
      gifts.set(id, g);
      queue.push(id);
      day.count += 1;
      day.ips[ip] = (day.ips[ip] ?? 0) + 1;
      step(g, "Request received", `${queue.length} in line`);
      broadcastQueue();
      void startNext();
      return json({ id });
    } catch (e) {
      if (e instanceof GiftError) return json({ error: e.message }, 400);
      throw e;
    }
  }

  let m = p.match(/^\/api\/gifts\/([a-f0-9]{12})(\/events)?$/);
  if (m) {
    const g = gifts.get(m[1]);
    if (!g) return json({ error: "No such gift." }, 404);
    if (m[2]) {
      const { w, response } = sse(g.id);
      const pos = queue.indexOf(g.id);
      w.send({ t: "gift", gift: publicGift(g, { full: true }), position: pos >= 0 ? pos + 1 : 0 });
      return response;
    }
    // The recipient view only needs who it's from and where to open it.
    return json(publicGift(g));
  }

  if (p === "/api/workshop/events") {
    const { w, response } = sse("*");
    w.send(queueView());
    return response;
  }
  if (p === "/api/workshop") return json(queueView());

  return json({ error: "Not found" }, 404);
};

export const config = {
  path: "/api/*",
  includedFiles: ["seed.json"],
  scale: { max: 1 }, // one workshop, one queue
};
