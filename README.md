# Echo City: The Daily Collective Challenge

A bite-sized daily puzzle for Reddit, built with **Devvit Web** as an Interactive Post. Every member of a subreddit shares **one city**. Each UTC day a new crisis hits it: heatwave, flash flood, blackout, pigeon uprising and more. You get **one 60-second dispatch** to clear as much trouble as you can. Then you use your building permit to change the shared city, which changes where trouble shows up tomorrow.

> Hackathon note: this app is an entry for *Reddit's Game of the Day Hackathon 2026*. It must stay **unpublished**: upload and playtest only. Do not run `devvit publish`.

## How to play

1. **Read today's crisis.** The banner shows the event, a tip, and today's **crew footprint** (Plus, Column, Row, Cross, Square or Hook).
2. **Drop 3 crews.** Tap lots on the 6×6 map. Each crew clears the trouble (the glowing numbers) under its footprint. Overlaps don't count twice. Tap a crew again to recall it. Your live total updates as you plan.
3. **Lock in.** The server scores your dispatch against **par**, the true optimum for the day, computed exhaustively. 1–3 stars: ≥60%, ≥85% and 100% of par.
4. **Charge the shield.** Your cleared trouble goes into the subreddit's **community shield**. If the shield reaches its goal (3× par) by midnight UTC, the city holds. If it doesn't, the building on the most troubled lot gets damaged. Quiet days with no players never hurt the city.
5. **Build.** Locking in earns one building permit: Homes, Power, Farm, Park or Clinic. Place it on an empty lot, or upgrade a matching building up to level 3. Every event has a *calmer* building (marked "today") that lowers trouble around it. Buildings also change which lots the next events hit, so the community's layout really shapes tomorrow's puzzle.
6. **Come back tomorrow.** Daily streaks, XP levels (Intern → Mayor → Legend), a daily leaderboard and an all-time leaderboard, a city log of who built what, and an optional spoiler-free **"Comment my grid"** result. **Practice** mode gives unlimited unscored puzzles on the current city.

Everyone gets the same puzzle on the same day. The trouble map is frozen at the start of the day, so the leaderboard stays fair even while the city changes.

## Features

| Feature | Where |
|---|---|
| Daily seeded challenge (8 events, shuffled per 8-day cycle, never the same twice in a row) | `src/shared/game.ts` → `eventForDay`, `troubleMap` |
| Exhaustive par / star rating | `bestScore`, `starsFor` |
| Shared city progression + end-of-day resolution | `resolveDay`, `EchoCity.ensureCity` |
| Individual progression: XP, levels, streak, best streak | `applyPlay`, `levelFor`, `liveStreak` |
| Leaderboards (today and all-time) + city log | Redis sorted sets in `src/shared/service.ts` |
| Community interaction | shared shield, shared map, city log, optional comment as user |
| Contextual 4-step tutorial (spotlight, skippable, replay with `?`) | `src/client/game.tsx` |
| Inline launch screen showing live city + shield | `src/client/splash.tsx` |
| Daily auto-post (scheduler cron 00:05 UTC) + moderator menu item | `devvit.json`, `src/server/routes/scheduler.ts` |
| Error handling: timeouts, retry screen, once-per-day guards, corrupt-data tolerance | `src/client/lib/api.ts`, `src/shared/service.ts` |

## Architecture

```
devvit.json            Devvit Web config (post entrypoints, server, permissions, menu, trigger, scheduler)
src/client/            Web view (React 19, plain CSS animations)
  splash.html/.tsx     inline post (launch screen): today's event, mini city, shield, Play button
  game.html/.tsx       expanded game: dispatch → reveal → result → build → done / practice
  ui/Board.tsx         6×6 city grid, crew footprints, heat, build ghosts
  lib/api.ts           fetch wrapper with timeout + friendly errors
src/server/            Hono server running on Devvit (`@devvit/web/server`)
  routes/api.ts        GET /api/state, POST /api/dispatch, /api/build, /api/share
  routes/menu.ts       mod menu: create today's post
  routes/triggers.ts   onAppInstall: create first post
  routes/scheduler.ts  daily cron: create the day's post
src/shared/
  game.ts              pure deterministic game logic (no I/O)
  service.ts           game service on a small KV interface (Devvit `redis` satisfies it)
  memoryKv.ts          in-memory KV for tests and the local demo
  api.ts               request/response types
tests/                 Vitest unit + service + route tests
demo/                  Reddit-free local demo (mocks `@devvit/web/client`, runs the real service in-browser)
qa/e2e.mjs             headless Chromium end-to-end QA at 390×844, 360×640 and 1280×800
assets/icon.png        1024×1024 app icon
```

**Redis keys** (scoped to the app installation, so one city per subreddit): `city:tiles` (hash), `city:meta` (hash), `day:{d}:snapshot`, `day:{d}:shield`, `day:{d}:board` (zset), `day:{d}:plays` (hash, `hSetNX` once-per-day gate), `user:{name}` (hash), `lb:xp` (zset), `feed` (zset, trimmed to 20). Day keys expire after 30 days.

Only Devvit-provided APIs are used: `redis`, `reddit.getCurrentUsername`, `reddit.submitCustomPost`, `reddit.submitComment` (user-initiated only), `context`, the scheduler, and on the client `requestExpandedMode` and `showLoginPrompt`. No external HTTP, no paid APIs.

## Install, build and run

Requirements: Node.js ≥ 24.18 (see the Devvit quickstart) and a Reddit account connected to developers.reddit.com.

```bash
npm install
npm run check        # typecheck + lint + tests + production build
npm run demo         # local Reddit-free demo at http://127.0.0.1:5173/game.html
```

To run on Reddit, the **owner** does these steps. They need your own Reddit login.

```bash
npx devvit login                 # opens a browser to authorise your Reddit account
npx devvit upload                # uploads a private, unpublished version (creates developers.reddit.com/apps/echocity-daily)
npx devvit playtest r/YOUR_SUB   # installs on a test subreddit you moderate (<200 members) and live-reloads
```

Then, in your subreddit, open the subreddit menu (⋯) → **"Echo City: create today's post"**. Installing the app also auto-creates the first post. **Do not run `devvit publish`** during the hackathon.

If the app name `echocity-daily` is taken, change `name` in `devvit.json` (3–20 chars, lowercase letters, digits, dashes).

## Testing

```bash
npm test                         # 34 Vitest tests: seeds, scoring/par optimality, streaks, resolution, persistence, routes
npm run demo:build && npm run demo:preview &   # serves demo-dist on :4173
npm run qa                       # headless Chromium E2E; screenshots → qa-screenshots/
```

Demo URL switches: `?user=name` (play as another user), `?dayOffset=1` (jump to tomorrow: day resolution and streak), `?reset=1` (wipe demo data), `?anon=1` (logged-out view), `?offline=1` (error screen).

**Manual Reddit test plan:**
1. Open the post. The launch screen shows today's event and shield.
2. Tap Play. The tutorial appears once.
3. Place 3 crews and lock in. Check the result card and that the shield increased.
4. Build. The building shows for a second account too.
5. Reload. Progress persists.
6. Next UTC day: yesterday's report shows, and the streak is now 2.

### Known limitations
- The city resolves lazily on the first request after UTC midnight, guarded by a short Redis lock.
- In playtest and other unapproved versions, Devvit posts `runAs: 'USER'` comments from the app account unless the app owner is the one acting (per Devvit "User Actions" docs).
- Polling (every 20 s) keeps the shield and log fresh. Devvit Realtime is not used.

## Credits

Original game design and code. Built with help from an AI coding assistant, which the hackathon allows. Template: `reddit/devvit-template-react` (BSD-3-Clause).
