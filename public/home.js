const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const BOXES = ["🎁", "🎀", "📦", "🧸", "✨", "🎄"];

function renderQueue(q) {
  $("capPill").innerHTML = `<b>${q.madeToday}</b> of ${q.cap} gifts made today`;
  const b = q.building;
  $("benchElf").classList.toggle("idle", !b);
  if (b) {
    const mins = Math.max(0, Math.round((Date.now() - b.startedAt) / 60000));
    $("benchTitle").innerHTML = `Building a <b>${esc(b.vibe)}</b> ${esc(b.occasion.toLowerCase())} gift for <b>${esc(b.recipient)}</b> · ${mins} min`;
    $("benchSteps").innerHTML = b.steps.map((s) => `<li>${esc(s.title)}</li>`).join("");
  } else {
    $("benchTitle").textContent = "The elf is waiting for a request.";
    $("benchSteps").innerHTML = "";
  }
  $("benchStats").innerHTML = `<span class="pill"><b>${q.waiting}</b> waiting in line</span><span class="pill">one Agent Runner at a time</span>`;
  const up = q.upSec < 120 ? `${q.upSec}s` : `${Math.round(q.upSec / 60)}m`;
  $("inst").innerHTML = `Workshop server instance <b>${esc(q.instance)}</b> · up ${up}${q.resumed ? " · resumed an in-flight elf after a restart" : ""}`;
  if (q.gallery.length) {
    $("gallery").innerHTML = q.gallery
      .map((g, i) => `<a class="tile" href="/g/${g.id}"><span class="box">${BOXES[i % BOXES.length]}</span><b>For ${esc(g.recipient)}</b><small>${esc(g.vibe)} · ${esc(g.occasion)}</small><small>loves ${esc(g.loves.join(", "))}</small></a>`)
      .join("");
  }
}

function listen() {
  const es = new EventSource("/api/workshop/events");
  es.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === "queue") renderQueue(m);
  };
  es.onerror = () => {
    $("inst").textContent = "Reconnecting to the workshop…";
  };
}
listen();

$("form").onsubmit = async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const body = {
    recipient: f.get("recipient"),
    giver: f.get("giver"),
    loves: [f.get("love1"), f.get("love2"), f.get("love3")],
    joke: f.get("joke"),
    message: f.get("message"),
    occasion: f.get("occasion"),
    vibe: f.get("vibe"),
    gallery: f.get("gallery") === "on",
    website: f.get("website"),
  };
  $("go").disabled = true;
  $("err").textContent = "";
  try {
    const r = await fetch("/api/gifts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "Something went wrong.");
    localStorage.setItem("elfworks.last", j.id);
    location.href = `/w/${j.id}`;
  } catch (err) {
    $("err").textContent = err.message;
    $("go").disabled = false;
  }
};
