// Records the live Elfworks site. /api/gifts/<ava> is answered from seed.json (a real Agent Runner gift),
// and the tracking page replays that run's real steps, because the live workshop is closed.
import { chromium } from "/Users/rico/gstack/node_modules/playwright/index.mjs";
import { mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync } from "node:fs";
const BASE = "https://elfworks.netlify.app";
const OUT = `${process.env.HOME}/.elf-rec/out`; mkdirSync(OUT, { recursive: true });
const seed = JSON.parse(readFileSync("/Users/rico/BOT TRADE/netlify-w1b/netlify/server/seed.json", "utf8"))[0];
const exe = `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1254/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const t0 = Date.now(); const marks = [];
const mark = (what) => { const m = { t: +((Date.now() - t0) / 1000).toFixed(2), what }; marks.push(m); console.log(m.t, what); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: `${OUT}/v`, size: { width: 1440, height: 900 } } });
const pub = (g, status, n) => ({ id: g.id, recipient: g.request.recipient, giver: g.request.giver, vibe: g.request.vibe, occasion: g.request.occasion, loves: g.request.loves, status, url: status === "ready" ? g.url : null, startedAt: Date.now() - 95_000, steps: g.steps.slice(0, n) });
let conn = 0;
await ctx.route(`**/api/gifts/${seed.id}/events`, (r) => {
  conn++;
  const n = Math.min(seed.steps.length, conn + 1);
  const status = n >= seed.steps.length ? "ready" : n >= 6 ? "checking" : "building";
  r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: `retry: 1400\ndata: ${JSON.stringify({ t: "gift", gift: pub(seed, status, n), position: 0 })}\n\n` });
});
await ctx.route(`**/api/gifts/${seed.id}`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(pub(seed, "ready", 7)) }));
const p = await ctx.newPage();
await p.goto(BASE); await sleep(2500); mark("home");
const type = async (sel, text) => { await p.click(sel); await p.fill(sel, ""); await p.type(sel, text, { delay: 40 }); };
mark("form");
await type('input[name="recipient"]', "Grandpa Joe");
await type('input[name="giver"]', "Mia");
await type('input[name="love1"]', "chess");
await type('input[name="love2"]', "old jazz records");
await type('input[name="love3"]', "his giant garden tomatoes");
await type('input[name="joke"]', "he still claims the 2019 tomato was 3 pounds");
await type('textarea[name="message"]', "Thank you for teaching me every opening I know.");
await p.selectOption('select[name="vibe"]', "cozy").catch(() => {});
await sleep(1200); mark("form-done");
await p.goto(`${BASE}/w/${seed.id}`); mark("track");
await sleep(10500); mark("track-done");
await p.goto(`${BASE}/g/${seed.id}`); await sleep(2200); mark("present");
await p.evaluate(() => document.getElementById("present").click()); mark("unwrap");
await p.waitForURL(/agent-/, { timeout: 20000 }); await sleep(2500); mark("gift");
// play with the gift page a bit
for (let i = 0; i < 6; i++) { await p.mouse.click(720, 450 + (i % 3) * 40); await sleep(700); }
await p.mouse.wheel(0, 500); await sleep(1500); await p.mouse.wheel(0, 600); await sleep(2000);
mark("end");
await ctx.close(); await browser.close();
const d = `${OUT}/v`; const f = readdirSync(d).find((x) => x.endsWith(".webm"));
renameSync(`${d}/${f}`, `${OUT}/screen.webm`);
writeFileSync(`${OUT}/marks.json`, JSON.stringify({ marks }));
