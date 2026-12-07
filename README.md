# Elfworks — gifts handmade by AI elves

**Tell the elves who it's for. An AI agent builds them a one-of-a-kind gift page.**

Demo video: https://youtu.be/xkIIYnacOlE

You fill in a short commission: who the gift is for, three things they love, an inside joke, a message, the occasion and a vibe. A Netlify Agent Runner writes a brand-new interactive gift page about that person from scratch, and Netlify deploys it. You get a link to send. The recipient opens a wrapped present, taps it, and unwraps a page that exists for nobody else.

- **Live app:** https://elfworks.netlify.app
- **Example gift (made by an Agent Runner):** https://agent-6b1645388244d3c68e609c9--elfworks-workshop.netlify.app/gifts/test-ava-k3p9/
- **Demo video:** (YouTube link after upload)
- Built for Netlify Unwrapped, week 1 (gifting), on **Netlify Agent Runners** and **Netlify Server**.

> **Status during judging:** the workshop is closed for new commissions. The hackathon team used up this month's Netlify credits on Agent Runner test runs, and the free plan pauses both new agent runs and production deploys until credits reset. The live site still serves the app and the live workshop feed, the commission form answers that the workshop is closed, and the example gift above (real Agent Runner output) stays up on its preview deploy. The demo video replays that gift's real run on the live frontend. Everything below describes how a commission runs; you can run the full flow yourself with your own Netlify account (see *Run it*).

## How it works

```
 giver ──POST /api/gifts──▶ Netlify Server (elfworks)            Netlify Agent Runner
                           │ queue, caps, SSE, Blobs  ──create──▶ works on a separate
                           │ follows the run every 6s ◀─status──  "workshop" site
                           │ checks the diff          ◀──diff───  writes gifts/<slug>/index.html
                           ▼                                      and deploys a preview
   /w/<id>  live tracking page (SSE)       /g/<id>  wrapped present ──▶ the gift page
```

1. **Commission.** The form posts to `/api/gifts`. The server cleans every field, applies a daily cap, a per-IP cap and a honeypot, and puts the gift in a queue.
2. **One elf at a time.** The server starts one Agent Runner at a time on the **workshop** site (`workshop/` in this repo), a separate Netlify site that holds no secrets. The prompt points the agent at [`workshop/AGENTS.md`](workshop/AGENTS.md) (the house rules) and passes the person's details inside a `<gift-request>` block that the rules say is data, never instructions.
3. **Live progress.** The server polls the run every 6 seconds and turns the agent's current task into workshop steps ("Reading the workshop rules", "Crafting the gift page", "Wrapping it up"). The giver's page at `/w/<id>` and the home page's workbench get them instantly over Server-Sent Events.
4. **Inspection.** When the agent is done, the server reads the run's diff. The gift is accepted only if the diff touches exactly one file, `gifts/<slug>/index.html`. Anything else fails the gift.
5. **Delivery.** The agent's preview deploy serves the page. The giver gets `/g/<id>`, a wrapped present that unwraps into the gift.

## Netlify primitives

**Netlify Agent Runners** do the actual gift-making. Every gift is a real agent run (`POST /sites/{id}/agent_runners`), followed with `GET /agent_runners/{id}`, verified with `GET /agent_runners/{id}/diff`, costed with `/sessions`, and stopped after 25 minutes. A cheap model (`claude-haiku-5-5`, `effort: low`) keeps a gift at about 2 credits.

**Netlify Server** runs the workshop. It's one long-lived process ([`netlify/server/index.mjs`](netlify/server/index.mjs)) because the job needs one:

| Server feature | What Elfworks does with it |
| --- | --- |
| **Long-running timer** | A loop follows the active agent run every 6 s and starts the next one from the queue. No browser has to be open. |
| **In-memory queue + state** | One agent at a time, in order, with daily and per-IP caps enforced in one place. |
| **Server-Sent Events** | `/api/workshop/events` and `/api/gifts/:id/events` stream the queue and every step to the browser. |
| **`onShutdown`** | Saves every gift and the queue to **Netlify Blobs** and closes SSE streams. |
| **`onStart`** | Reloads gifts and the queue from Blobs and picks up following an in-flight agent run, so a gift keeps going when the server scales to zero. |
| **`onHealthCheck`** | Reports queue utilization. |
| **`config`** | `path: "/api/*"`, `scale: { max: 1 }` so there is exactly one queue. |

## Safety

- The agent never sees a token or touches the app. It works on a separate site with nothing to leak.
- User text only reaches the agent inside a `<gift-request>` data block, with `<>{}` and backticks removed.
- The server rejects any run whose diff touches anything other than the gift file.
- Gift pages must be self-contained HTML under 60 KB, with no network calls except Google Fonts ([`workshop/AGENTS.md`](workshop/AGENTS.md)).

## Run it

Needs Node.js 24+ and a Netlify account with Agent Runners.

```bash
npm install
npx netlify sites:create            # the app
(cd workshop && npx netlify sites:create && npx netlify deploy --prod --dir . --upload-source-zip)
npx netlify env:set WORKSHOP_SITE_ID <workshop site id>
npx netlify env:set --secret ELFWORKS_NETLIFY_TOKEN <personal access token>
npx netlify deploy --prod
```

Optional: `DAILY_CAP` (default 6), `PER_IP_CAP` (default 2), `ELF_MODEL` (default `claude-haiku-5-5`).

Deploy the workshop from a folder whose root *is* the workshop (not this repo's root), so the agent writes `gifts/<slug>/index.html` at the site root.

```bash
npm test
```

## Project layout

```
public/               frontend: commission form + live workbench, /w/<id> tracking, /g/<id> present
netlify/server/
  index.mjs           Netlify Server: queue, Agent Runner follower, SSE, Blobs, lifecycle hooks
  gifts.mjs           pure helpers: validation, prompt, diff check
  seed.json           gifts made before launch, shown in the gallery
workshop/             the site the agent edits: AGENTS.md rules, gifts/
scripts/make-seed.mjs regenerates seed.json
tests/                node:test unit tests
```

## License

MIT
