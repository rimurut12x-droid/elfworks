// Writes netlify/server/seed.json: gifts the elves made before launch (real Agent Runner output),
// so the gallery is never empty. Run: node scripts/make-seed.mjs
import { writeFileSync } from "node:fs";

const at = Date.UTC(2026, 11, 7, 5, 40);
const steps = (t) =>
  ["Request received", "Elf assigned", "Reading the workshop rules", "Crafting the gift page", "Wrapping it up (deploying a preview)", "Inspecting the elf's work", "Gift wrapped!"].map((title) => ({ at: t, title }));
const mk = (id, slug, url, request, credits, t) => ({
  id, slug, url, credits, seed: true,
  request: { ...request, gallery: true },
  status: "ready", createdAt: t, startedAt: t, doneAt: t + 60_000, steps: steps(t),
});

const seeds = [
  mk("a1b2c3d4e5f6", "test-ava-k3p9", "https://agent-6b1645388244d3c68e609c9--elfworks-workshop.netlify.app/gifts/test-ava-k3p9/",
    { recipient: "Ava", giver: "Sam", occasion: "Holidays", loves: ["rock climbing", "matcha", "her cat Biscuit"], joke: "the time we got lost looking for the secret crag", message: "Thanks for dragging me up every wall this year. Next year we find the secret crag.", vibe: "playful" }, 74.45, at - 3_600_000),
];
writeFileSync(new URL("../netlify/server/seed.json", import.meta.url), JSON.stringify(seeds, null, 1));
console.log(`wrote ${seeds.length} seeds`);
