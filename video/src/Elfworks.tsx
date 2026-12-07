import React from "react";
import { AbsoluteFill, Audio, Easing, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as loadGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { CLIPS, WORDS, SCENES as AT, END } from "./words";
import MARKS from "./marks.json";

const { fontFamily: DISPLAY } = loadFraunces("normal", { weights: ["800"], subsets: ["latin"] });
const { fontFamily: BODY } = loadGrotesk("normal", { weights: ["400", "500", "700"], subsets: ["latin"] });

export const FPS = 30;
const VO = 0.3;
const fr = (t: number) => Math.round((t + VO) * FPS);
export const DURATION = fr(END) + Math.round(3.2 * FPS);

const C = { bg: "#17132b", card: "#231d3d", cream: "#f6efe0", ink: "#1b1726", muted: "#b6afcf", gold: "#ffcf5a", red: "#e0466b", teal: "#3fd0b0", line: "rgba(246,239,224,0.16)" };
const SITE = "elfworks.netlify.app";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const prog = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });
const pop = (t: number, at: number, damping = 12) => spring({ frame: Math.round((t - at) * FPS), fps: FPS, config: { damping, stiffness: 170, mass: 0.8 } });
const useT = (from: number) => (useCurrentFrame() + from) / FPS - VO;
const mark = (what: string) => MARKS.marks.find((m) => m.what === what)?.t ?? 0;

/* ---------- shared ---------- */

const SENTENCES = (() => {
  const out: { s: number; words: { t: string; s: number; e: number }[] }[] = [];
  let cur: { t: string; s: number; e: number }[] = [];
  for (const w of WORDS) {
    cur.push(w);
    if (/[.!?:]$/.test(w.t) || cur.length >= 10) { out.push({ s: cur[0].s, words: cur }); cur = []; }
  }
  if (cur.length) out.push({ s: cur[0].s, words: cur });
  return out;
})();

const Captions: React.FC = () => {
  const t = useT(0);
  const i = SENTENCES.findIndex((x, k) => t >= x.s - 0.05 && t < (SENTENCES[k + 1]?.s ?? 99) - 0.05);
  if (i < 0 || t > END) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 10, padding: "0 200px", zIndex: 50 }}>
      {SENTENCES[i].words.map((w, k) => {
        const p = pop(t, w.s - 0.04, 14);
        const live = t >= w.s - 0.02 && t <= w.e + 0.12;
        return <span key={k} style={{ fontFamily: BODY, fontWeight: 700, fontSize: 40, letterSpacing: "-0.01em", color: live ? C.ink : C.cream, opacity: p, transform: `translateY(${(1 - p) * 16}px)`, background: live ? C.gold : "rgba(23,19,43,0.82)", padding: "2px 12px", borderRadius: 10 }}>{w.t}</span>;
      })}
    </div>
  );
};

const Sparkles: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 0.5 }}>
      {Array.from({ length: 60 }, (_, i) => {
        const x = (i * 137.5) % 1920;
        const y = (i * 263) % 1080;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(f / 22 + i));
        const s = 2 + (i % 3);
        return <div key={i} style={{ position: "absolute", left: x, top: y + Math.sin((f + i * 30) / 50) * 10, width: s, height: s, borderRadius: 99, background: i % 5 ? "#fff" : C.gold, opacity: tw }} />;
      })}
    </AbsoluteFill>
  );
};

const BG: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(1300px 700px at 80% -10%, rgba(255,207,90,0.16), transparent 60%), radial-gradient(1000px 600px at -10% 110%, rgba(224,70,107,0.2), transparent 60%), ${C.bg}` }} />
);

const Present: React.FC<{ size: number; c1?: string; c2?: string; lid?: number; style?: React.CSSProperties }> = ({ size, c1 = C.red, c2 = "#f59ab0", lid = 0, style }) => (
  <div style={{ position: "relative", width: size, height: size * 0.9, ...style }}>
    <div style={{ position: "absolute", inset: 0, borderRadius: size * 0.08, background: `repeating-linear-gradient(45deg, ${c1} 0 ${size * 0.1}px, ${c2} ${size * 0.1}px ${size * 0.2}px)`, boxShadow: `0 ${size * 0.08}px ${size * 0.2}px rgba(0,0,0,0.4)` }} />
    <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: size * 0.15, transform: "translateX(-50%)", background: C.gold }} />
    <div style={{ position: "absolute", top: "50%", left: 0, right: 0, height: size * 0.15, transform: "translateY(-50%)", background: C.gold }} />
    <div style={{ position: "absolute", top: -size * 0.26 - lid * size * 0.5, left: "50%", transform: `translateX(-50%) rotate(${lid * -30}deg)`, fontSize: size * 0.38, opacity: 1 - lid }}>🎀</div>
  </div>
);

const Headline: React.FC<{ text: string; t: number; at: number; size?: number; color?: string; hot?: string[] }> = ({ text, t, at, size = 96, color = C.cream, hot = [] }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: size * 0.24, justifyContent: "center", maxWidth: 1600 }}>
    {text.split(" ").map((w, i) => {
      const k = pop(t, at + i * 0.07);
      const h = hot.some((x) => w.toLowerCase().startsWith(x));
      return <span key={i} style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: size, letterSpacing: "-0.03em", lineHeight: 1.05, color: h ? C.gold : color, fontStyle: h ? "italic" : "normal", display: "inline-block", opacity: k, transform: `translateY(${(1 - k) * 40}px)`, filter: `blur(${(1 - k) * 8}px)` }}>{w}</span>;
    })}
  </div>
);

const Browser: React.FC<{ from: number; rate: number; w: number; url: string; style?: React.CSSProperties }> = ({ from, rate, w, url, style }) => {
  const h = (w * 900) / 1440;
  return (
    <div style={{ width: w, borderRadius: 18, overflow: "hidden", background: "#100d20", boxShadow: "0 40px 90px rgba(0,0,0,0.55)", border: `2px solid ${C.line}`, ...style }}>
      <div style={{ height: 42, display: "flex", alignItems: "center", gap: 8, padding: "0 16px", background: "#1b1633" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 12, height: 12, borderRadius: 9, background: c }} />)}
        <div style={{ marginLeft: 16, flex: 1, height: 26, borderRadius: 8, background: "rgba(255,255,255,0.07)", color: C.muted, fontFamily: BODY, fontSize: 16, display: "flex", alignItems: "center", paddingLeft: 12 }}>{url}</div>
      </div>
      <OffthreadVideo src={staticFile("screen.webm")} trimBefore={Math.round(from * FPS)} playbackRate={rate} muted style={{ width: w, height: h, display: "block" }} />
    </div>
  );
};

const Tag: React.FC<{ children: React.ReactNode; t: number; at: number; style?: React.CSSProperties; color?: string }> = ({ children, t, at, style, color = C.gold }) => {
  const k = pop(t, at);
  return <div style={{ position: "absolute", fontFamily: BODY, fontWeight: 700, fontSize: 32, background: color, color: C.ink, padding: "10px 22px", borderRadius: 14, transform: `scale(${k}) rotate(-2deg)`, opacity: k, boxShadow: "0 8px 0 rgba(0,0,0,0.25)", zIndex: 10, ...style }}>{children}</div>;
};

const fit = (a: number, b: number, len: number) => ({ from: Math.max(0, a), rate: Math.min(1.8, Math.max(0.8, (b - a) / len)) });

/* ---------- scenes ---------- */

const Hook: React.FC<{ from: number }> = ({ from }) => {
  const t = useT(from);
  const second = CLIPS[1].at - 0.1;
  const ps = [
    { x: 230, y: 690, s: 200, c1: "#e0466b", c2: "#f59ab0", at: 0.2 },
    { x: 1480, y: 650, s: 230, c1: "#2c8c74", c2: "#3fd0b0", at: 0.4 },
    { x: 520, y: 150, s: 130, c1: "#6b4fd8", c2: "#b9a7ff", at: 0.6 },
    { x: 1310, y: 140, s: 150, c1: "#d9822b", c2: "#ffcf5a", at: 0.8 },
  ];
  return (
    <AbsoluteFill>
      {ps.map((g, i) => {
        const k = pop(t, g.at, 10);
        return <div key={i} style={{ position: "absolute", left: g.x, top: g.y + Math.sin((t + i) * 2) * 8, transform: `scale(${k}) rotate(${(i % 2 ? 1 : -1) * 8}deg)` }}><Present size={g.s} c1={g.c1} c2={g.c2} /></div>;
      })}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: 60 }}>
        <div style={{ opacity: 1 - prog(t, second - 0.3, second) }}>
          <Headline text="The best gifts are made for exactly one person." t={t} at={0.3} size={92} hot={["exactly", "one"]} />
        </div>
        <div style={{ position: "absolute", opacity: prog(t, second - 0.1, second + 0.2) }}>
          <Headline text="Who has time to hand-build one?" t={t} at={second} size={100} hot={["hand-build"]} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Title: React.FC<{ from: number }> = ({ from }) => {
  const t = useT(from);
  const k = pop(t, AT.title + 0.2, 9);
  const sub = pop(t, CLIPS[3].at);
  const elf = pop(t, CLIPS[3].at + 0.2, 8);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: 80 }}>
      <div style={{ fontSize: 150, transform: `scale(${elf}) rotate(${Math.sin(t * 4) * 6}deg)`, marginBottom: 10 }}>🧝</div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 230, letterSpacing: "-0.04em", color: C.cream, transform: `scale(${k})`, lineHeight: 1 }}>
        Elf<span style={{ color: C.gold }}>works</span>
      </div>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 48, color: C.muted, opacity: sub, transform: `translateY(${(1 - sub) * 20}px)`, marginTop: 18 }}>Gifts handmade by AI elves.</div>
    </AbsoluteFill>
  );
};

const Screen: React.FC<{ from: number; seg: { from: number; rate: number }; url: string; url2?: [number, string]; tags?: { at: number; until?: number; text: string; x: number; y: number; color?: string }[] }> = ({ from, seg, url, url2, tags = [] }) => {
  const t = useT(from);
  const k = pop(t, from / FPS - VO, 16);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 250, top: 46, transform: `translateY(${(1 - k) * 60}px)`, opacity: k }}>
        <Browser from={seg.from} rate={seg.rate} w={1420} url={url2 && t >= url2[0] ? url2[1] : url} />
      </div>
      {tags.map((g, i) => <div key={i} style={{ opacity: g.until ? 1 - prog(t, g.until, g.until + 0.3) : 1 }}><Tag t={t} at={g.at} color={g.color} style={{ left: g.x, top: g.y }}>{g.text}</Tag></div>)}
    </AbsoluteFill>
  );
};

const Node: React.FC<{ x: number; y: number; w: number; h: number; kicker: string; title: string; lines: string[]; t: number; at: number; accent?: string; hot?: boolean }> = ({ x, y, w, h, kicker, title, lines, t, at, accent = C.gold, hot }) => {
  const k = pop(t, at, 14);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 24, background: hot ? C.cream : C.card, color: hot ? C.ink : C.cream, border: `2px solid ${hot ? "transparent" : accent}`, padding: 26, opacity: k, transform: `scale(${0.85 + 0.15 * k})`, boxShadow: "0 30px 70px rgba(0,0,0,0.4)" }}>
      <div style={{ fontFamily: BODY, fontWeight: 700, fontSize: 18, letterSpacing: "0.1em", textTransform: "uppercase", color: hot ? "#8a6a10" : accent }}>{kicker}</div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 40, margin: "6px 0 12px" }}>{title}</div>
      {lines.map((l, i) => {
        const q = pop(t, at + 0.25 + i * 0.3);
        return <div key={i} style={{ fontFamily: BODY, fontWeight: 500, fontSize: 27, lineHeight: 1.5, opacity: q, transform: `translateX(${(1 - q) * 20}px)` }}>{l}</div>;
      })}
    </div>
  );
};

const Server: React.FC<{ from: number }> = ({ from }) => {
  const t = useT(from);
  const a = AT.server;
  const diffAt = CLIPS[10].at;
  const blobAt = CLIPS[11].at;
  const lane = (x: number, y: number, w: number, at: number, color = C.gold) => {
    const v = prog(t, at, at + 0.5);
    return (
      <div style={{ position: "absolute", left: x, top: y, width: w * v, height: 6, borderRadius: 3, background: color }}>
        {v > 0.95 && <div style={{ position: "absolute", top: -7, left: `${((t * 0.9) % 1) * 100}%`, width: 20, height: 20, borderRadius: 99, background: C.cream, boxShadow: `0 0 16px ${color}` }} />}
      </div>
    );
  };
  const verdict = pop(t, diffAt + 1.6, 9);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Headline text="Netlify Server runs the workshop" t={t} at={a + 0.1} size={76} hot={["workshop"]} />
      </div>
      <Node x={90} y={250} w={400} h={360} t={t} at={a + 0.3} kicker="Giver" title="Commission" lines={["POST /api/gifts", "live steps over SSE", "at /w/<id>"]} />
      {lane(490, 430, 120, a + 0.8)}
      <Node x={610} y={220} w={560} h={420} t={t} at={a + 0.6} hot kicker="Netlify Server" title="The workshop" lines={["🧾 queue + daily caps", "🧝 one elf at a time", "⏱️ follows the run every 6 s", "📡 streams every step"]} />
      {lane(1170, 430, 120, a + 1.4, C.teal)}
      <Node x={1290} y={250} w={540} h={360} t={t} at={a + 1.2} accent={C.teal} kicker="Netlify Agent Runner" title="The elf" lines={["reads AGENTS.md rules", "writes gifts/<slug>/index.html", "deploys a preview"]} />
      <div style={{ position: "absolute", left: 610, top: 680, width: 700, borderRadius: 20, background: C.card, border: `2px solid ${C.line}`, padding: "18px 24px", opacity: prog(t, diffAt, diffAt + 0.4), fontFamily: "Menlo, monospace", fontSize: 24, color: C.cream }}>
        <div style={{ color: C.muted }}>GET /agent_runners/&#123;id&#125;/diff</div>
        <div style={{ color: C.teal, opacity: prog(t, diffAt + 0.6, diffAt + 0.9) }}>+++ b/gifts/ava-k3p9/index.html</div>
        <div style={{ color: "#ff8fa8", opacity: prog(t, diffAt + 1.0, diffAt + 1.3), textDecoration: "line-through" }}>+++ b/netlify.toml</div>
      </div>
      <div style={{ position: "absolute", left: 1340, top: 700, fontFamily: BODY, fontWeight: 700, fontSize: 30, color: C.ink, background: C.gold, padding: "10px 20px", borderRadius: 14, transform: `scale(${verdict}) rotate(-3deg)`, opacity: verdict }}>one file, or rejected</div>
      <div style={{ position: "absolute", left: 90, top: 680, width: 400, borderRadius: 20, background: C.card, border: `2px solid ${C.teal}`, padding: "18px 24px", opacity: prog(t, blobAt, blobAt + 0.4), transform: `translateY(${(1 - prog(t, blobAt, blobAt + 0.4)) * 20}px)` }}>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 32, color: C.cream }}>Netlify Blobs</div>
        <div style={{ fontFamily: BODY, fontSize: 24, color: C.muted, lineHeight: 1.45 }}>onShutdown saves the queue, onStart resumes the elf</div>
      </div>
    </AbsoluteFill>
  );
};

const Close: React.FC<{ from: number }> = ({ from }) => {
  const t = useT(from);
  const k = pop(t, AT.close + 0.1, 10);
  const lid = prog(t, AT.close + 0.4, AT.close + 1.1);
  const url = pop(t, END - 0.6);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: 90 }}>
      <div style={{ marginBottom: 50, transform: `scale(${pop(t, AT.close, 9)})` }}><Present size={170} lid={lid} /></div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 190, letterSpacing: "-0.04em", color: C.cream, transform: `scale(${k})`, lineHeight: 1 }}>Elf<span style={{ color: C.gold }}>works</span></div>
      <div style={{ marginTop: 28, fontFamily: BODY, fontWeight: 700, fontSize: 46, color: C.ink, background: C.gold, padding: "10px 30px", borderRadius: 16, opacity: url, transform: `translateY(${(1 - url) * 20}px)` }}>{SITE}</div>
      <div style={{ marginTop: 22, fontFamily: BODY, fontSize: 28, color: C.muted, opacity: url }}>Netlify Agent Runners + Netlify Server · #NetlifyUnwrapped</div>
    </AbsoluteFill>
  );
};

/* ---------- timeline ---------- */

export const Elfworks: React.FC = () => {
  const S = (k: string) => fr(AT[k]);
  const order = ["hook", "title", "form", "elf", "unwrap", "server", "close"];
  const next = (k: string) => (order[order.indexOf(k) + 1] ? S(order[order.indexOf(k) + 1]) : DURATION);
  const dur = (k: string) => next(k) - S(k);
  const len = (k: string) => dur(k) / FPS;

  const formSeg = fit(mark("form") - 0.3, mark("form-done"), len("form"));
  const elfSeg = fit(mark("track") + 0.2, mark("track-done"), len("elf"));
  const unSeg = fit(mark("present") - 0.8, mark("end"), len("unwrap"));
  const giftIn = AT.unwrap + (mark("gift") - 1 - unSeg.from) / unSeg.rate;
  const redirect = AT.unwrap + (mark("unwrap") + 0.75 - unSeg.from) / unSeg.rate;

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <BG />
      <Sparkles />
      <Sequence from={0} durationInFrames={S("title")}><Hook from={0} /></Sequence>
      <Sequence from={S("title")} durationInFrames={dur("title")}><Title from={S("title")} /></Sequence>
      <Sequence from={S("form")} durationInFrames={dur("form")}>
        <Screen from={S("form")} seg={formSeg} url={SITE} tags={[{ at: AT.form + 0.8, text: "3 things they love + an inside joke", x: 90, y: 860 }]} />
      </Sequence>
      <Sequence from={S("elf")} durationInFrames={dur("elf")}>
        <Screen from={S("elf")} seg={elfSeg} url={`${SITE}/w/a1b2c3d4e5f6`} tags={[{ at: AT.elf + 0.6, text: "A real Agent Runner run, step by step", x: 90, y: 860, color: C.teal }]} />
      </Sequence>
      <Sequence from={S("unwrap")} durationInFrames={dur("unwrap")}>
        <Screen from={S("unwrap")} seg={unSeg} url={`${SITE}/g/a1b2c3d4e5f6`} url2={[redirect, "agent-6b1645388244d3c68e609c9--elfworks-workshop.netlify.app/gifts/test-ava-k3p9/"]} tags={[{ at: AT.unwrap + 0.5, until: redirect + 1.5, text: "Tap to unwrap 🎁", x: 90, y: 860 }, { at: giftIn, text: "Written from scratch by the elf", x: 1300, y: 860, color: C.teal }]} />
      </Sequence>
      <Sequence from={S("server")} durationInFrames={dur("server")}><Server from={S("server")} /></Sequence>
      <Sequence from={S("close")} durationInFrames={dur("close")}><Close from={S("close")} /></Sequence>
      <Captions />
      {CLIPS.map((c, i) => <Sequence key={i} from={fr(c.at)}><Audio src={staticFile(c.src)} /></Sequence>)}
      <Audio src={staticFile("music.wav")} volume={(f) => interpolate(f, [0, 20, DURATION - 45, DURATION], [0, 0.15, 0.15, 0], clamp)} />
    </AbsoluteFill>
  );
};
