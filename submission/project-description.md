# Echo City: The Daily Collective Challenge

**Tagline:** One city. One crisis a day. Three crews. The whole subreddit is on the same team.

## Inspiration
Daily puzzles are a ritual. Reddit communities are already little towns. We wanted a daily game where your 60 seconds matter to everyone else in the subreddit, and where the community's choices shape tomorrow's puzzle.

## What it does
Every UTC day a new crisis hits the subreddit's shared city: Heatwave, Flash Flood, Rolling Blackout, Night Market, Snowstorm, Harvest Blight, Gridlock, or a Pigeon Uprising. Trouble glows across a 6×6 map. You get **three crews** with a footprint shape that changes daily (plus, column, row, cross, square, hook) and **one shot** to clear as much trouble as possible.

- Your score is compared to **par**, the true optimum, so 3 stars means you found the best dispatch.
- Everything you clear charges the subreddit's **community shield**. Fill it by midnight UTC and the city holds. Miss it and the worst-hit building is damaged, and the city remembers.
- Locking in earns a **building permit**. Place Homes, Power, Farms, Parks or Clinics on the shared map. Buildings calm some events and attract others, so the community's layout decides where tomorrow's trouble lands.
- Streaks, XP levels (Intern → Mayor → Legend), daily and all-time leaderboards, a live city log, and a spoiler-free emoji result you can post as a comment.
- Unlimited unscored **Practice** puzzles for anyone who wants more.

## How we built it
- **Devvit Web** Interactive Post: an inline launch screen with a live mini-city, and an expanded game view.
- React 19 client with hand-written CSS animations: echo ripples, ember glow, staggered tile pop, count-ups and confetti. Mobile-first, fits a 360×640 viewport without scrolling.
- Hono server on Devvit with **Redis** for all state. Atomic once-per-day gates, a frozen daily snapshot for fair leaderboards, and lazy end-of-day resolution.
- A pure, deterministic game core with seeded RNG and exhaustive par search over all 7,140 crew placements, covered by 34 automated tests. Headless-browser E2E QA at mobile and desktop sizes.
- Devvit scheduler posts a fresh daily challenge at 00:05 UTC.

## Challenges
- Keeping a shared, ever-changing city **fair** for a daily leaderboard. Solved by snapshotting each day's trouble map.
- Making one move feel meaningful in a big subreddit. Personal stars vs. par, plus the shared shield and permanent buildings.

## What's next
Seasonal events, district specialisations, and moderator-authored crisis days.

## Built with
Devvit Web, Reddit Redis, Devvit Scheduler, React, Hono, TypeScript, Vite, Vitest, Playwright.

## AI disclosure
Built with an AI coding assistant, which the hackathon overview allows. The game concept, design decisions and final product are the entrant's.
