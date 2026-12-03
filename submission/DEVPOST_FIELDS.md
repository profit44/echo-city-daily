# Devpost submission fields — Echo City

Ready-to-paste values for [Reddit’s Game of the Day Hackathon 2026](https://redditgameofday2026.devpost.com/).

The live Devpost “Enter a Submission” form requires a login, so exact on-form labels for custom “Additional Details” questions were **not** opened in this preparation step. The required vs optional items below come from the official rules (`https://redditgameofday2026.devpost.com/rules`, section “Submission Requirements”) and from Devpost’s standard submission steps. If the form shows extra custom questions, paste the matching link or note from this file; do not invent answers.

Deadline: **8 Dec 2026, 6:00 pm Pacific Time** (9 Dec 2026, 09:00 WIB).  
Judging: 9–16 Dec 2026 PT. Winners announced on or around **17 Dec 2026, 3:00 pm Pacific Time** (18 Dec 2026, 06:00 WIB).

Do **not** run `devvit publish` or `npm run launch`. The app stays unpublished / private on Devvit, which the official overview prefers.

---

## Required vs optional (official hackathon rules)

### Required

- A Project built with Reddit’s Developer Platform (Devvit Web, Interactive Posts).
- **Text description** explaining features and functionality (Devpost “Project story”).
- **App listing** URL in the form `https://developers.reddit.com/apps/{app-name}`.
- A detailed **README.md in the app root** describing the game and how to play (already in the repo root; not a Devpost form field, but a submission requirement).
- **Demo post:** a link to (a) the test subreddit and (b) a public post running the game. Official testing note: post in a public subreddit with fewer than 200 members, **or** install [devvit-dev-bot](https://developers.reddit.com/apps/devvit-dev-bot) so admins can join automatically.
- Complete every field the Devpost form itself marks as required (standard ones are usually **Project name**, **Tagline**, **Project story**, **Built with**, and agreement to the official rules). Thumbnail / gallery images are part of the standard form; treat the thumbnail as required if the form marks it so.

### Optional (official rules)

- **Demonstration video** — optional. If provided: under 1 minute (judges are not required to watch beyond 1 minute); should show the project running on the device it was built for; must be publicly visible on YouTube, Vimeo, Facebook Video, or Youku, and the link pasted on the form. (Devpost’s help article also commonly lists YouTube / Vimeo / Youku for the embed.)
- **Public code repository** URL.
- **Developer Platform feedback** survey, to qualify for the Most Valuable Feedback prize.

This is **not** a ported game and does not use existing third-party game IP. If the form asks whether the project is a port / “Best Ported Daily Game,” answer **No**.

---

## Step 2 — Project Overview

### Project name

```
Echo City
```

### Tagline (81 characters, including spaces and punctuation)

Devpost organizer docs list a 140-character tagline limit. If this form’s counter is lower, use the short backup.

```
One city. One crisis a day. Three crews. The whole subreddit is on the same team.
```

Short backup (55 characters), only if the form rejects the line above:

```
One city. One crisis a day. Three crews. Hold the line.
```

### Thumbnail image

File: `assets/icon.png` in the repo (the Devvit marketing icon).  
Devpost: JPG, PNG or GIF, 5 MB max; 3:2 ratio recommended. The icon is square, so if the form looks cropped, a 3:2 crop of a gameplay screenshot is better: `qa-screenshots/mobile-00-splash.png` or `qa-screenshots/reddit-01-post.png`.

---

## Step 3 — Project Details

### Project story

Paste the sections below. They match `submission/project-description.md`. Devpost may offer extra headings (“Accomplishments that we’re proud of”, “What we learned”); those were not written for this project — leave them empty or omit them. Do not invent accomplishments.

**Inspiration**

Daily puzzles are a ritual. Reddit communities are already little towns. We wanted a daily game where your 60 seconds matter to everyone else in the subreddit, and where the community's choices shape tomorrow's puzzle.

**What it does**

Every UTC day a new crisis hits the subreddit's shared city: Heatwave, Flash Flood, Rolling Blackout, Night Market, Snowstorm, Harvest Blight, Gridlock, or a Pigeon Uprising. Trouble glows across a 6×6 map. You get **three crews** with a footprint shape that changes daily (plus, column, row, cross, square, hook) and **one shot** to clear as much trouble as possible.

- Your score is compared to **par**, the true optimum, so 3 stars means you found the best dispatch.
- Everything you clear charges the subreddit's **community shield**. Fill it by midnight UTC and the city holds. Miss it and the worst-hit building is damaged, and the city remembers.
- Locking in earns a **building permit**. Place Homes, Power, Farms, Parks or Clinics on the shared map. Buildings calm some events and attract others, so the community's layout decides where tomorrow's trouble lands.
- Streaks, XP levels (Intern → Mayor → Legend), daily and all-time leaderboards, a live city log, and a spoiler-free emoji result you can post as a comment.
- Unlimited unscored **Practice** puzzles for anyone who wants more.

**How we built it**

- **Devvit Web** Interactive Post: an inline launch screen with a live mini-city, and an expanded game view.
- React 19 client with hand-written CSS animations: echo ripples, ember glow, staggered tile pop, count-ups and confetti. Mobile-first, fits a 360×640 viewport without scrolling.
- Hono server on Devvit with **Redis** for all state. Atomic once-per-day gates, a frozen daily snapshot for fair leaderboards, and lazy end-of-day resolution.
- A pure, deterministic game core with seeded RNG and exhaustive par search over all 7,140 crew placements, covered by 34 automated tests. Headless-browser E2E QA at mobile and desktop sizes.
- Devvit scheduler posts a fresh daily challenge at 00:05 UTC.

**Challenges**

- Keeping a shared, ever-changing city **fair** for a daily leaderboard. Solved by snapshotting each day's trouble map.
- Making one move feel meaningful in a big subreddit. Personal stars vs. par, plus the shared shield and permanent buildings.

**What's next**

Seasonal events, district specialisations, and moderator-authored crisis days.

**AI disclosure** (include this in the story or an “Additional info” box if there is room; the hackathon overview allows AI use)

Built with an AI coding assistant, which the hackathon overview allows. The game concept, design decisions and final product are the entrant's.

### Built with tags

Add these (25 maximum). Spellings can be adjusted to whatever the tag autocomplete offers:

- Devvit Web
- Devvit
- Redis
- React
- Hono
- TypeScript
- Vite
- Vitest
- Playwright

### Try it out / website / links

If the form has a generic “Try it out” or website field, use the demo post (this is what judges are asked to play):

```
https://www.reddit.com/r/echocity_daily_dev/comments/1yabfvz/echo_city_day_1_harvest_blight_dispatch_your_crews/
```

Also add, if extra URL slots exist:

- App listing: `https://developers.reddit.com/apps/echocity-daily`
- Subreddit: `https://www.reddit.com/r/echocity_daily_dev/`
- Source repo: `https://github.com/profit44/echo-city-daily`

### Image gallery (suggested, optional but useful)

From the repo, in this order if the form allows several images:

1. `qa-screenshots/reddit-01-post.png` — the game running in the Reddit demo post
2. `qa-screenshots/mobile-00-splash.png` — launch screen
3. `qa-screenshots/mobile-03-crews-placed.png` — three crews placed
4. `qa-screenshots/mobile-05-result.png` — result card
5. `qa-screenshots/mobile-06-build-select.png` — building
6. `qa-screenshots/mobile-08-leaderboard.png` — leaderboard
7. `assets/icon.png`

### Video demo link (optional in the official rules)

A 1080p MP4 is ready at `/workspace/echo-city-video/ECHO_CITY_DEMO.mp4` (34.2 seconds, under the 1-minute cap). It is a **local demo** recording (`npm run demo` + Playwright) of the same game client, not a recording of the Reddit post. This run shows Day 3: Night Market and a score of 20 vs par 29.

Upload it publicly to the WONTEN YouTube channel (Unlisted or Public is fine as long as the Devpost embed can play it), then paste the YouTube URL here and on the form:

```
[PASTE YOUTUBE URL AFTER UPLOAD]
```

Suggested YouTube title: `Echo City — demo (Reddit Game of the Day Hackathon 2026)`  
Suggested description: `Local demo of Echo City, a daily collective city-defence puzzle built with Devvit Web. Demo post: https://www.reddit.com/r/echocity_daily_dev/comments/1yabfvz/echo_city_day_1_harvest_blight_dispatch_your_crews/`

---

## Step 4 — Additional Details (expected custom questions)

Paste these into whichever similarly worded fields appear. Exact labels were not verified on the logged-in form.

### App listing URL (required by official rules)

```
https://developers.reddit.com/apps/echocity-daily
```

### Test subreddit (required by official rules)

```
https://www.reddit.com/r/echocity_daily_dev/
```

or, if the field wants the name only:

```
r/echocity_daily_dev
```

**Important note to include if there is a comment / explanation box:** Reddit created `r/echocity_daily_dev` as a **Private** playtest subreddit under 200 members. It cannot be switched to Public without a Reddit admin request. Per the hackathon rules, **devvit-dev-bot** (shown as “Devvit Admin Helper App”) is installed so admins can join automatically. Moderators: u/bayu_creative, u/echocity-daily, u/devvit-dev-bot.

### Demo post URL (required by official rules)

```
https://www.reddit.com/r/echocity_daily_dev/comments/1yabfvz/echo_city_day_1_harvest_blight_dispatch_your_crews/
```

### Public repository URL (optional in official rules)

```
https://github.com/profit44/echo-city-daily
```

### Testing instructions

If the form has a testing-instructions box, paste `submission/testing-instructions.md` (already includes the repo URL and the private-sub / devvit-dev-bot note).

### Is this a ported daily game? / existing IP?

```
No. Echo City is an original game created for this hackathon. It is not a port and does not use existing third-party game IP.
```

---

## Testing instructions (full text, ready to paste)

Demo subreddit: r/echocity_daily_dev. Reddit created this as a Private playtest sub under 200 members. It cannot be switched to Public without a Reddit admin request. Per the hackathon rules, devvit-dev-bot (shown as "Devvit Admin Helper App") is installed so admins can join automatically. Moderators: u/bayu_creative, u/echocity-daily, u/devvit-dev-bot.

Demo post: https://www.reddit.com/r/echocity_daily_dev/comments/1yabfvz/echo_city_day_1_harvest_blight_dispatch_your_crews/

1. Open the demo post. The inline launch screen shows today's crisis, a live mini-map of the shared city, and the community shield.
2. Tap **Dispatch your crews**. The game opens in expanded mode and a 4-step tutorial highlights the event, map, shield and actions. Tap **?** any time to replay it.
3. Tap 3 lots to drop crews. The highlighted footprint follows today's shape. The live total updates. Tap a crew to recall it.
4. Tap **Lock in**. Crews clear the streets, and the result card shows score vs. par, stars, XP, streak and today's rank.
5. Tap **Build now** and pick a building. "today" marks the one that calms the current event. Tap a glowing lot, then **Build**. The building is now on the shared map for everyone.
6. Optional: **Comment my grid** posts a spoiler-free result comment. **Practice** starts an unscored puzzle. **🏆** opens the daily and all-time leaderboards and the city log.
7. Come back after 00:00 UTC. Yesterday's shield result shows (held, or which building was damaged), a new crisis begins, and your streak continues.

Source repo: https://github.com/profit44/echo-city-daily

Local, no-Reddit option (from the repo): `npm install && npm run demo`, then open `http://127.0.0.1:5173/game.html`. Use `?user=other` to act as a second player and `?dayOffset=1` to jump a day.

---

## After submit

The official rules say you may keep editing the submission until the Submission Period ends. After the deadline, the submitted materials cannot be changed.

Optional: complete Reddit’s developer satisfaction survey if you want to be considered for the Feedback Awards. The survey is a separate form from this Devpost project.
