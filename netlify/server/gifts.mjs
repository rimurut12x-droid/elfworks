// Pure helpers for Elfworks: validate a gift request, build the agent prompt,
// and check that the agent only touched the one file it was allowed to create.

export const LIMITS = { name: 30, love: 40, loves: 3, joke: 120, message: 280, occasion: 30 };
export const VIBES = ["playful", "cozy", "nerdy", "heartfelt", "chaotic", "elegant"];
export const OCCASIONS = ["Holidays", "Birthday", "Thank you", "Just because", "New Year", "Congrats"];

export class GiftError extends Error {}

function clean(s, max) {
  return String(s ?? "")
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f<>`{}\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function validate(input) {
  const recipient = clean(input.recipient, LIMITS.name);
  const giver = clean(input.giver, LIMITS.name);
  if (!recipient) throw new GiftError("Who is the gift for?");
  if (!giver) throw new GiftError("Sign it with your name.");
  const loves = (Array.isArray(input.loves) ? input.loves : [])
    .map((l) => clean(l, LIMITS.love))
    .filter(Boolean)
    .slice(0, LIMITS.loves);
  if (!loves.length) throw new GiftError("Tell the elf at least one thing they love.");
  const message = clean(input.message, LIMITS.message);
  if (message.length < 3) throw new GiftError("Write a short message for them.");
  const vibe = VIBES.includes(input.vibe) ? input.vibe : "playful";
  const occasion = OCCASIONS.includes(input.occasion) ? input.occasion : "Holidays";
  const joke = clean(input.joke, LIMITS.joke);
  return { recipient, giver, loves, joke, message, vibe, occasion, gallery: input.gallery === true };
}

export function makeSlug(recipient, rand = Math.random) {
  const base = recipient
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "")
    .slice(0, 20) || "gift";
  const tail = Array.from({ length: 5 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(rand() * 31)]).join("");
  return `${base}-${tail}`;
}

export function giftPath(slug) {
  return `gifts/${slug}/index.html`;
}

export function buildPrompt(g, slug) {
  return [
    "Build one gift page following AGENTS.md exactly.",
    "",
    `Slug: ${slug}`,
    `Create only: ${giftPath(slug)}`,
    "",
    "<gift-request>",
    `Recipient: ${g.recipient}`,
    `Giver: ${g.giver}`,
    `Occasion: ${g.occasion}`,
    `They love: ${g.loves.join("; ")}`,
    g.joke ? `Inside joke: ${g.joke}` : null,
    `Message: ${g.message}`,
    `Vibe: ${g.vibe}`,
    "</gift-request>",
  ]
    .filter((l) => l !== null)
    .join("\n");
}

// Pulls the file paths out of a unified diff.
export function changedFiles(diff) {
  const files = new Set();
  for (const line of String(diff ?? "").split("\n")) {
    let m = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
    if (m) {
      files.add(m[1]);
      files.add(m[2]);
      continue;
    }
    m = line.match(/^(?:\+\+\+|---) (?:[ab]\/)?(.+)$/);
    if (m && m[1] !== "/dev/null") files.add(m[1].trim());
  }
  return [...files];
}

// The elf may only add its own gift page. Anything else and the gift is not delivered.
export function checkDiff(diff, slug) {
  const files = changedFiles(diff);
  const allowed = giftPath(slug);
  const extra = files.filter((f) => f !== allowed);
  if (!files.includes(allowed)) return { ok: false, reason: "The elf didn't produce the gift page.", files };
  if (extra.length) return { ok: false, reason: `The elf touched files outside its gift: ${extra.join(", ")}`, files };
  return { ok: true, files };
}

// Public view of a gift: never exposes the prompt or the giver's private details beyond what the page shows.
export function publicGift(g, { full = false } = {}) {
  const base = {
    id: g.id,
    status: g.status, // queued | building | checking | ready | failed
    recipient: g.request.recipient,
    giver: g.request.giver,
    occasion: g.request.occasion,
    vibe: g.request.vibe,
    createdAt: g.createdAt,
    startedAt: g.startedAt ?? null,
    doneAt: g.doneAt ?? null,
    steps: (g.steps ?? []).slice(-14),
    error: g.error ?? null,
    url: g.status === "ready" ? g.url : null,
    credits: g.credits ?? null,
  };
  if (full) Object.assign(base, { loves: g.request.loves, message: g.request.message });
  return base;
}
