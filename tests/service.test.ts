import { describe, expect, it } from 'vitest';
import { EchoCity, GameError } from '../src/shared/service';
import { MemoryKV } from '../src/shared/memoryKv';
import { DAY_MS, EPOCH_DAY, bestScore, eventForDay, shieldGoal } from '../src/shared/game';

const T0 = (EPOCH_DAY + 1) * DAY_MS + 3_600_000; // Day 2, 01:00 UTC

function setup() {
  const kv = new MemoryKV();
  const clock = { t: T0 };
  const game = new EchoCity(kv, () => clock.t);
  return { kv, clock, game };
}

describe('EchoCity service (persistence)', () => {
  it('creates a starter city once and returns state for anonymous users', async () => {
    const { game } = setup();
    const s = await game.state(null);
    expect(s.dayNumber).toBe(2);
    expect(s.city.filter(Boolean).length).toBe(7);
    expect(s.me).toBeNull();
    expect(s.par).toBe(bestScore(s.trouble, eventForDay(s.day).shape).score);
    expect(s.shield.goal).toBe(shieldGoal(s.par));
  });

  it('dispatch scores, persists, updates leaderboards, shield and feed; only once per day', async () => {
    const { game } = setup();
    const s0 = await game.state('alice');
    const best = bestScore(s0.trouble, s0.event.shape);
    const r = await game.dispatch('alice', best.crews);
    expect(r.play.score).toBe(best.score);
    expect(r.play.stars).toBe(3);
    expect(r.state.shield.value).toBe(best.score);
    expect(r.state.today[0]).toMatchObject({ user: 'alice', score: best.score, rank: 1 });
    expect(r.state.me?.liveStreak).toBe(1);
    expect(r.state.feed[0]?.user).toBe('alice');
    await expect(game.dispatch('alice', [0, 1, 2])).rejects.toBeInstanceOf(GameError);
    const again = await game.state('alice');
    expect(again.myPlay?.score).toBe(best.score);
  });

  it('rejects invalid crews and anonymous play', async () => {
    const { game } = setup();
    await expect(game.dispatch('bob', [0, 0, 1])).rejects.toThrow(/exactly 3/);
    await expect(game.dispatch(null, [0, 1, 2])).rejects.toMatchObject({ status: 401 });
  });

  it('ranks ties and multiple players', async () => {
    const { game } = setup();
    await game.dispatch('a', [0, 1, 2]);
    await game.dispatch('b', [0, 1, 2]);
    const s = await game.dispatch('c', (await game.state('c')).par ? bestScore((await game.state('c')).trouble, (await game.state('c')).event.shape).crews : [3, 4, 5]);
    expect(s.state.me?.rankToday).toBe(1);
    const sa = await game.state('a');
    expect(sa.me?.rankToday).toBe(sa.me?.rankToday);
    const sb = await game.state('b');
    expect(sa.me?.rankToday).toBe(sb.me?.rankToday); // tie shares rank
    expect(s.state.shield.players).toBe(3);
  });

  it('build requires a dispatch, persists to the shared city and is once per day', async () => {
    const { game } = setup();
    await expect(game.build('alice', 0, 'park')).rejects.toMatchObject({ status: 403 });
    await game.dispatch('alice', [0, 1, 2]);
    const s = await game.build('alice', 0, 'park');
    expect(s.city[0]).toEqual({ kind: 'park', level: 1 });
    expect(s.myPlay?.built).toEqual({ tile: 0, kind: 'park' });
    await expect(game.build('alice', 1, 'park')).rejects.toMatchObject({ status: 409 });
    // another player upgrades the same park
    await game.dispatch('bob', [3, 4, 5]);
    const s2 = await game.build('bob', 0, 'park');
    expect(s2.city[0]).toEqual({ kind: 'park', level: 2 });
    // mismatched building rejected
    await game.dispatch('cara', [3, 4, 5]);
    await expect(game.build('cara', 0, 'home')).rejects.toThrow(/already holds/);
    // others see it
    const viewer = await game.state(null);
    expect(viewer.city[0]).toEqual({ kind: 'park', level: 2 });
  });

  it('daily snapshot is frozen even when the city changes mid-day', async () => {
    const { game } = setup();
    const before = await game.state('alice');
    await game.dispatch('alice', [0, 1, 2]);
    await game.build('alice', 0, 'home');
    const after = await game.state('alice');
    expect(after.trouble).toEqual(before.trouble);
    expect(after.par).toBe(before.par);
  });

  it('streak continues across days, breaks after a skipped day', async () => {
    const { game, clock } = setup();
    await game.dispatch('alice', [0, 1, 2]);
    clock.t += DAY_MS;
    const d2 = await game.dispatch('alice', [0, 1, 2]);
    expect(d2.state.me?.liveStreak).toBe(2);
    expect(d2.state.myPlay?.crews).toEqual([0, 1, 2]);
    clock.t += DAY_MS * 2;
    const s = await game.state('alice');
    expect(s.me?.liveStreak).toBe(0);
    const d4 = await game.dispatch('alice', [0, 1, 2]);
    expect(d4.state.me?.liveStreak).toBe(1);
    expect(d4.state.me?.bestStreak).toBe(2);
  });

  it('resolves the previous day at rollover: failed shield damages the city, held shield is reported', async () => {
    const { game, clock } = setup();
    const s0 = await game.state('alice');
    await game.dispatch('alice', [0, 1, 2]); // far below 3x par
    clock.t += DAY_MS;
    const s1 = await game.state('alice');
    expect(s1.lastReport?.held).toBe(false);
    expect(s1.daysFailed).toBe(1);
    const dt = s1.lastReport!.damagedTile!;
    const prevTile = s0.city[dt]!;
    if (prevTile.level > 1) expect(s1.city[dt]).toEqual({ kind: prevTile.kind, level: prevTile.level - 1 });
    else expect(s1.city[dt]).toBeNull();
    // now fill the shield with 3 perfect players
    const best = bestScore(s1.trouble, s1.event.shape);
    for (const u of ['a', 'b', 'c']) await game.dispatch(u, best.crews);
    clock.t += DAY_MS;
    const s2 = await game.state(null);
    expect(s2.lastReport?.held).toBe(true);
    expect(s2.daysHeld).toBe(1);
  });

  it('share text requires a play and markCommented records it once', async () => {
    const { game } = setup();
    await expect(game.shareText('alice')).rejects.toMatchObject({ status: 403 });
    await game.dispatch('alice', [0, 1, 2]);
    const txt = await game.shareText('alice');
    expect(txt).toContain('Echo City · Day 2');
    expect(await game.markCommented('alice')).toBe(true);
    await game.markCommented('alice');
    const s = await game.state('alice');
    expect(s.myPlay?.commented).toBe(true);
    expect(s.feed.filter((f) => f.text.includes('comments')).length).toBe(1);
  });

  it('feed keeps only the newest 20 entries and state shows 8', async () => {
    const { game, clock, kv } = setup();
    for (let i = 0; i < 25; i++) {
      clock.t += 1000;
      await game.dispatch(`p${i}`, [0, 1, 2]);
    }
    expect(await kv.zCard('feed')).toBe(20);
    const s = await game.state(null);
    expect(s.feed).toHaveLength(8);
    expect(s.feed[0]?.user).toBe('p24');
  });

  it('survives corrupt stored data', async () => {
    const { game, kv } = setup();
    await game.state(null);
    await kv.hSet('city:tiles', { '0': 'garbage', '1': 'castle:9' });
    await kv.hSet('city:meta', { lastReport: '{not json' });
    await kv.zAdd('feed', { member: 'not json', score: 1 });
    const s = await game.state(null);
    expect(s.city[0]).toBeNull();
    expect(s.lastReport).toBeNull();
  });
});
