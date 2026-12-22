// Narration with the macOS "Samantha" voice: one clip per sentence, laid end to end with short
// pauses. Writes src/words.ts: CLIPS (audio placement), WORDS (caption timings), SCENES (start of each scene).
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";

const RATE = process.env.RATE || "185";
// [scene, caption text, spoken text (optional)]
const S = [
  ["hook", "The best gifts are made for exactly one person."],
  ["hook", "But nobody has time to hand-build one."],
  ["title", "This is Elfworks.", "This is Elf-works."],
  ["title", "Gifts handmade by AI elves."],
  ["form", "Tell the elves who it's for: three things they love, an inside joke, and a message."],
  ["elf", "A Netlify Agent Runner picks up the job, follows the workshop rules, and writes a brand-new page about that one person."],
  ["elf", "You watch every step live."],
  ["unwrap", "They get a wrapped present. One tap, and it opens into a page nobody else has."],
  ["unwrap", "For Ava: a climbing game, with her cat Biscuit waiting at the top."],
  ["server", "A Netlify Server workshop runs one elf at a time and streams each step as it happens."],
  ["server", "Then it reads the agent's diff. One gift file, or the gift is rejected."],
  ["server", "Netlify Blobs keep the queue safe when the server scales to zero."],
  ["close", "Elfworks. Tell us who you love.", "Elf-works. Tell us who you love."],
];

mkdirSync("public/vo", { recursive: true });
const clips = [];
const words = [];
const scenes = {};
let t = 0.3;
let prevScene = null;
S.forEach(([scene, text, spoken], i) => {
  if (prevScene && scene !== prevScene) t += 0.55;
  if (!(scene in scenes)) scenes[scene] = Number(Math.max(0, t - 0.25).toFixed(3));
  prevScene = scene;
  const aiff = `/tmp/elf_vo_${i}.aiff`;
  const wav = `public/vo/s${String(i).padStart(2, "0")}.wav`;
  execFileSync("/usr/bin/say", ["-v", "Samantha", "-r", RATE, "-o", aiff, spoken || text]);
  execFileSync("/usr/bin/afconvert", ["-f", "WAVE", "-d", "LEI16@44100", aiff, wav]);
  const dur = Number(/estimated duration: ([\d.]+)/.exec(execFileSync("/usr/bin/afinfo", [wav]).toString())[1]);
  clips.push({ src: wav.replace("public/", ""), at: Number(t.toFixed(3)), dur: Number(dur.toFixed(3)) });
  const ws = text.split(" ");
  const weight = ws.map((w) => w.replace(/[^A-Za-z0-9]/g, "").length + 2);
  const total = weight.reduce((a, b) => a + b, 0);
  const pad = Math.min(0.12, dur * 0.05);
  let x = t + pad;
  ws.forEach((w, k) => {
    const d = (weight[k] / total) * (dur - 2 * pad);
    words.push({ t: w, s: Number(x.toFixed(3)), e: Number((x + d * 0.9).toFixed(3)) });
    x += d;
  });
  t += dur + 0.3;
});
console.log("narration ends at", t.toFixed(2), scenes);
writeFileSync("src/words.ts", `// Narration: macOS "Samantha" voice, one clip per sentence (make-voice.mjs). Word times are spread over each clip.\nexport const CLIPS = ${JSON.stringify(clips)};\nexport const WORDS = ${JSON.stringify(words)};\nexport const SCENES: Record<string, number> = ${JSON.stringify(scenes)};\nexport const END = ${t.toFixed(3)};\n`);
