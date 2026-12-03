// Game service: all persistence goes through the small `KV` interface, which
// Devvit's `redis` client satisfies on the server. Tests and the local demo
// use the in-memory implementation in ./memoryKv.ts.
import type { DispatchResponse, FeedItem, LeaderRow, MyPlay, ShareResponse, StateResponse } from './api';
import {
  CREWS,
  TILES,
  applyPlay,
  bestScore,
  checkBuild,
  cityStats,
  dayNumber,
  eventForDay,
  isBuildingKind,
  liveStreak,
  msUntilNextDay,
  newProfile,
  parseTile,
  resolveDay,
  scoreCrews,
  serializeTile,
  shareText,
  shieldGoal,
  starsFor,
  starterCity,
  troubleMap,
  utcDay,
  validCrews,
  type City,
  type DayReport,
  type PlayerProfile,
} from './game';

export type KV = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, options?: { nx?: boolean; expiration?: Date }): Promise<string>;
  incrBy(key: string, value: number): Promise<number>;
  expire(key: string, seconds: number): Promise<void>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hSet(key: string, fieldValues: Record<string, string>): Promise<number>;
  hSetNX(key: string, field: string, value: string): Promise<number>;
  hIncrBy(key: string, field: string, value: number): Promise<number>;
  zAdd(key: string, ...members: { member: string; score: number }[]): Promise<number>;
  zIncrBy(key: string, member: string, value: number): Promise<number>;
  zRange(key: string, start: number | string, stop: number | string, options?: { reverse?: boolean; by: 'score' | 'lex' | 'rank' }): Promise<{ member: string; score: number }[]>;
  zCard(key: string): Promise<number>;
  zScore(key: string, member: string): Promise<number | undefined>;
  zRemRangeByRank(key: string, start: number, stop: number): Promise<number>;
};

export class GameError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const K = {
  tiles: 'city:tiles',
  meta: 'city:meta',
  xp: 'lb:xp',
  feed: 'feed',
  user: (u: string) => `user:${u}`,
  snap: (d: number) => `day:${d}:snapshot`,
  shield: (d: number) => `day:${d}:shield`,
  board: (d: number) => `day:${d}:board`,
  plays: (d: number) => `day:${d}:plays`,
  lock: (d: number) => `lock:resolve:${d}`,
};
const DAY_TTL = 60 * 60 * 24 * 30;
const MAX_CATCHUP_DAYS = 14;

type Snapshot = { trouble: number[]; par: number };

export class EchoCity {
  constructor(private kv: KV, private now: () => number = () => Date.now()) {}

  // ----- city -----
  async loadCity(): Promise<City> {
    const raw = await this.kv.hGetAll(K.tiles);
    const city: City = [];
    for (let i = 0; i < TILES; i++) city.push(parseTile(raw[String(i)]));
    return city;
  }

  private async saveCity(city: City): Promise<void> {
    const fields: Record<string, string> = {};
    city.forEach((t, i) => (fields[String(i)] = serializeTile(t)));
    await this.kv.hSet(K.tiles, fields);
  }

  /** Create the starter city once, then resolve any finished days. */
  async ensureCity(): Promise<void> {
    const today = utcDay(this.now());
    const created = await this.kv.hSetNX(K.meta, 'resolvedDay', String(today - 1));
    if (created === 1) {
      await this.saveCity(starterCity());
      await this.kv.hSet(K.meta, { daysHeld: '0', daysFailed: '0' });
      return;
    }
    const resolved = Number((await this.kv.hGet(K.meta, 'resolvedDay')) ?? today - 1);
    if (resolved >= today - 1) return;
    const lock = await this.kv.set(K.lock(today), '1', { nx: true, expiration: new Date(this.now() + 30_000) });
    if (!lock) return; // someone else is resolving
    let city = await this.loadCity();
    let report: DayReport | null = null;
    const from = Math.max(resolved + 1, today - MAX_CATCHUP_DAYS);
    for (let d = from; d <= today - 1; d++) {
      const snap = await this.snapshot(d, city);
      const shield = Number((await this.kv.get(K.shield(d))) ?? 0);
      const players = await this.kv.zCard(K.board(d));
      const r = resolveDay(d, city, snap.trouble, snap.par, shield, players);
      city = r.city;
      if (players > 0) {
        report = r.report;
        await this.kv.hIncrBy(K.meta, r.report.held ? 'daysHeld' : 'daysFailed', 1);
      }
    }
    await this.saveCity(city);
    const meta: Record<string, string> = { resolvedDay: String(today - 1) };
    if (report) meta.lastReport = JSON.stringify(report);
    await this.kv.hSet(K.meta, meta);
  }

  /** Frozen trouble map for a day, so everyone solves the same puzzle even as the city changes. */
  async snapshot(day: number, city?: City): Promise<Snapshot> {
    const raw = await this.kv.get(K.snap(day));
    if (raw) return JSON.parse(raw) as Snapshot;
    const c = city ?? (await this.loadCity());
    const trouble = troubleMap(day, c);
    const par = bestScore(trouble, eventForDay(day).shape).score;
    const snap: Snapshot = { trouble, par };
    await this.kv.set(K.snap(day), JSON.stringify(snap), { nx: true });
    await this.kv.expire(K.snap(day), DAY_TTL);
    // re-read in case another request won the race
    const stored = await this.kv.get(K.snap(day));
    return stored ? (JSON.parse(stored) as Snapshot) : snap;
  }

  // ----- players -----
  async profile(user: string): Promise<PlayerProfile> {
    const raw = await this.kv.hGetAll(K.user(user));
    const p = newProfile();
    for (const key of Object.keys(p) as (keyof PlayerProfile)[]) {
      const v = Number(raw[key]);
      if (raw[key] !== undefined && Number.isFinite(v)) p[key] = v;
    }
    return p;
  }

  private async saveProfile(user: string, p: PlayerProfile): Promise<void> {
    const f: Record<string, string> = {};
    for (const [k, v] of Object.entries(p)) f[k] = String(v);
    await this.kv.hSet(K.user(user), f);
  }

  private async getPlay(day: number, user: string): Promise<MyPlay | null> {
    const raw = await this.kv.hGet(K.plays(day), user);
    return raw ? (JSON.parse(raw) as MyPlay) : null;
  }

  private async pushFeed(user: string, text: string): Promise<void> {
    const ts = this.now();
    const item: FeedItem = { ts, user, text };
    await this.kv.zAdd(K.feed, { member: JSON.stringify(item), score: ts });
    await this.kv.zRemRangeByRank(K.feed, 0, -21); // keep newest 20
  }

  private async board(key: string, limit: number): Promise<LeaderRow[]> {
    const rows = await this.kv.zRange(key, 0, limit - 1, { by: 'rank', reverse: true });
    return rows.map((r, i) => ({ rank: i + 1, user: r.member, score: r.score }));
  }

  private async rankOf(key: string, user: string): Promise<number | null> {
    const score = await this.kv.zScore(key, user);
    if (score === undefined) return null;
    // count of members with a strictly higher score + 1 (ties share a rank)
    const higher = await this.kv.zRange(key, score + 0.5, '+inf', { by: 'score' });
    return higher.length + 1;
  }

  // ----- public API -----
  async state(user: string | null): Promise<StateResponse> {
    await this.ensureCity();
    const now = this.now();
    const day = utcDay(now);
    const ev = eventForDay(day);
    const city = await this.loadCity();
    const snap = await this.snapshot(day, city);
    const [shieldRaw, players, meta, today, allTime, feedRaw] = await Promise.all([
      this.kv.get(K.shield(day)),
      this.kv.zCard(K.board(day)),
      this.kv.hGetAll(K.meta),
      this.board(K.board(day), 10),
      this.board(K.xp, 10),
      this.kv.zRange(K.feed, 0, 7, { by: 'rank', reverse: true }),
    ]);
    let me: StateResponse['me'] = null;
    let myPlay: MyPlay | null = null;
    if (user) {
      const p = await this.profile(user);
      const [rankToday, rankAllTime] = await Promise.all([this.rankOf(K.board(day), user), this.rankOf(K.xp, user)]);
      me = { ...p, liveStreak: liveStreak(p, day), rankToday, rankAllTime };
      myPlay = await this.getPlay(day, user);
    }
    const feed: FeedItem[] = [];
    for (const f of feedRaw) {
      try {
        feed.push(JSON.parse(f.member) as FeedItem);
      } catch {
        /* skip corrupt entry */
      }
    }
    let lastReport: DayReport | null = null;
    if (meta.lastReport) {
      try {
        lastReport = JSON.parse(meta.lastReport) as DayReport;
      } catch {
        lastReport = null;
      }
    }
    return {
      type: 'state',
      now,
      day,
      dayNumber: dayNumber(day),
      msUntilNextDay: msUntilNextDay(now),
      username: user,
      event: { id: ev.id, name: ev.name, icon: ev.icon, blurb: ev.blurb, tip: ev.tip, shape: ev.shape, calmer: ev.calmer },
      trouble: snap.trouble,
      par: snap.par,
      city,
      stats: cityStats(city),
      shield: { value: Number(shieldRaw ?? 0), goal: shieldGoal(snap.par), players },
      lastReport,
      daysHeld: Number(meta.daysHeld ?? 0),
      daysFailed: Number(meta.daysFailed ?? 0),
      me,
      myPlay,
      today,
      allTime,
      feed,
    };
  }

  async dispatch(user: string | null, crews: unknown): Promise<DispatchResponse> {
    if (!user) throw new GameError('Log in to Reddit to dispatch crews.', 401);
    if (!validCrews(crews)) throw new GameError(`Place exactly ${CREWS} crews on different lots.`);
    await this.ensureCity();
    const day = utcDay(this.now());
    const ev = eventForDay(day);
    const snap = await this.snapshot(day);
    const score = scoreCrews(crews, snap.trouble, ev.shape);
    const stars = starsFor(score, snap.par);
    const prev = await this.profile(user);
    const { profile, xpGained } = applyPlay(prev, day, score, stars);
    const play: MyPlay = { crews, score, stars, xpGained, built: null, commented: false };
    // atomic once-per-day gate
    const fresh = await this.kv.hSetNX(K.plays(day), user, JSON.stringify(play));
    if (fresh !== 1) throw new GameError('You already dispatched crews today. Come back tomorrow!', 409);
    await this.kv.expire(K.plays(day), DAY_TTL);
    await this.saveProfile(user, profile);
    await this.kv.zAdd(K.board(day), { member: user, score });
    await this.kv.expire(K.board(day), DAY_TTL);
    await this.kv.zIncrBy(K.xp, user, xpGained);
    await this.kv.incrBy(K.shield(day), score);
    await this.kv.expire(K.shield(day), DAY_TTL);
    await this.pushFeed(user, `cleared ${score} trouble ${'⭐'.repeat(stars)}`);
    return { type: 'dispatch', play, state: await this.state(user) };
  }

  async build(user: string | null, tile: unknown, kind: unknown): Promise<StateResponse> {
    if (!user) throw new GameError('Log in to Reddit to build.', 401);
    if (typeof tile !== 'number' || !isBuildingKind(kind)) throw new GameError('Pick a lot and a building.');
    const day = utcDay(this.now());
    const play = await this.getPlay(day, user);
    if (!play) throw new GameError('Dispatch your crews first. Building permits are earned!', 403);
    if (play.built) throw new GameError('You already used today’s building permit.', 409);
    const city = await this.loadCity();
    const check = checkBuild(city, tile, kind);
    if (!check.ok) throw new GameError(check.reason);
    play.built = { tile, kind };
    await this.kv.hSet(K.plays(day), { [user]: JSON.stringify(play) });
    await this.kv.hSet(K.tiles, { [String(tile)]: serializeTile(check.result) });
    const p = await this.profile(user);
    p.builds += 1;
    p.xp += 15;
    await this.saveProfile(user, p);
    await this.kv.zIncrBy(K.xp, user, 15);
    const lvl = check.result ? check.result.level : 1;
    await this.pushFeed(user, lvl > 1 ? `upgraded a ${kind} to L${lvl}` : `built a ${kind}`);
    return this.state(user);
  }

  async shareText(user: string | null): Promise<string> {
    if (!user) throw new GameError('Log in to share.', 401);
    const day = utcDay(this.now());
    const play = await this.getPlay(day, user);
    if (!play) throw new GameError('Play today’s dispatch first.', 403);
    const snap = await this.snapshot(day);
    const p = await this.profile(user);
    return shareText(day, play.crews, snap.trouble, play.score, snap.par, liveStreak(p, day));
  }

  async markCommented(user: string): Promise<ShareResponse['posted']> {
    const day = utcDay(this.now());
    const play = await this.getPlay(day, user);
    if (!play) return false;
    if (!play.commented) {
      play.commented = true;
      await this.kv.hSet(K.plays(day), { [user]: JSON.stringify(play) });
      await this.pushFeed(user, 'posted their result in the comments 💬');
    }
    return true;
  }
}
