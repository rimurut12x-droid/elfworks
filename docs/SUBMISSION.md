# Netlify Unwrapped — submission (week 1, second entry)

Submit at https://www.netlify.com/unwrapped/submit/ (sign in with the Netlify account that owns the site).
Deadline: Monday 2026-12-07 23:59 PT = **2026-12-08 07:59 UTC**. Production deploys are paused on this account anyway (credits used up), so the judged deploy is the current one.

| Field | Answer |
| --- | --- |
| Name | 0xmaxzz |
| Email | (the email on your Netlify account) |
| App name | Elfworks |
| One-line description | Tell the elves who a gift is for, and an AI agent hand-builds them a one-of-a-kind interactive gift page that unwraps from a present. |
| Live Netlify site URL | https://elfworks.netlify.app |
| Netlify team | rimurut12x-droid’s team |
| Theme | Gifting |
| Netlify primitive | Agent Runners (plus Netlify Server) |
| How the app uses it (upload) | `docs/primitive.png` |
| How the app uses it (text) | Every gift is a real Netlify Agent Runner run. A Netlify Server process queues commissions and starts one agent at a time on a separate "workshop" site, with house rules in AGENTS.md and the person's details passed as data. It follows the run every 6 seconds, streams the agent's steps to the giver over Server-Sent Events, then reads the run's diff and accepts the gift only if it touches exactly gifts/<slug>/index.html. The agent's preview deploy serves the page; the recipient gets a wrapped present that unwraps into it. onShutdown/onStart keep the queue and in-flight run in Netlify Blobs across scale-to-zero. |
| Code link (optional) | https://github.com/rimurut12x-droid/elfworks |
| Demo video | https://youtu.be/xkIIYnacOlE |
| X handle | @0xmaxzz |

## Longer description (if there is a free-text field)

Elfworks is a gift shop where every gift is made from scratch. You tell the elves who it's for: three things they love, an inside joke, a message, the occasion and a vibe. A Netlify Agent Runner then writes a brand-new interactive web page about that one person. It might be a tiny game, a scrapbook or a card that reacts to taps. The page is deployed, and you get a link to send. The recipient sees a wrapped present, taps it, and unwraps something nobody else has.

The workshop itself is a Netlify Server process. It keeps the queue in memory, runs one agent at a time, and follows each run on a timer. It streams progress to the giver's tracking page over Server-Sent Events, and it saves everything to Netlify Blobs on shutdown. An agent run keeps going while the server sleeps, and the next instance picks it back up. Safety is built into the flow. The agent works on a separate site with no secrets, and user text reaches it only as a data block. The server reads the run's diff and rejects any gift that touches more than its own file.

Note for judges: the commission form is closed during judging. The team's free-plan credits ran out on test runs, and that pauses new agent runs and production deploys. The gallery gift and the whole flow are real Agent Runner output; the README explains how to run it on your own account.

## Social post (optional, #NetlifyUnwrapped)

> Made Elfworks: tell the elves who a gift is for, and a Netlify Agent Runner hand-builds them a one-of-a-kind gift page that unwraps from a present. A Netlify Server workshop queues the elves and checks their work. #NetlifyUnwrapped
> https://elfworks.netlify.app
