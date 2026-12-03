# Testing instructions for judges

**Demo subreddit:** r/echocity_daily_dev. Reddit created this as a **Private** playtest sub under 200 members. It cannot be switched to Public without a Reddit admin request. Per the hackathon rules, **devvit-dev-bot** (shown as "Devvit Admin Helper App") is installed so admins can join automatically. Moderators: u/bayu_creative, u/echocity-daily, u/devvit-dev-bot.
**Demo post:** https://www.reddit.com/r/echocity_daily_dev/comments/1yabfvz/echo_city_day_1_harvest_blight_dispatch_your_crews/

1. Open the demo post. The inline launch screen shows today's crisis, a live mini-map of the shared city, and the community shield.
2. Tap **Dispatch your crews**. The game opens in expanded mode and a 4-step tutorial highlights the event, map, shield and actions. Tap **?** any time to replay it.
3. Tap 3 lots to drop crews. The highlighted footprint follows today's shape. The live total updates. Tap a crew to recall it.
4. Tap **Lock in**. Crews clear the streets, and the result card shows score vs. par, stars, XP, streak and today's rank.
5. Tap **Build now** and pick a building. "today" marks the one that calms the current event. Tap a glowing lot, then **Build**. The building is now on the shared map for everyone.
6. Optional: **Comment my grid** posts a spoiler-free result comment. **Practice** starts an unscored puzzle. **🏆** opens the daily and all-time leaderboards and the city log.
7. Come back after 00:00 UTC. Yesterday's shield result shows (held, or which building was damaged), a new crisis begins, and your streak continues.

**Source repo:** https://github.com/profit44/echo-city-daily

**Local, no-Reddit option** (from the repo): `npm install && npm run demo`, then open `http://127.0.0.1:5173/game.html`. Use `?user=other` to act as a second player and `?dayOffset=1` to jump a day.
