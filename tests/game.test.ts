import { describe, expect, it } from 'vitest';
import {
  CREWS, DAY_MS, EPOCH_DAY, EVENTS, GRID, TILES,
  applyPlay, bestScore, checkBuild, cityStats, coverage, dayNumber, emptyCity, eventForDay,
  levelFor, liveStreak, msUntilNextDay, newProfile, nextStreak, parseTile, resolveDay,
  scoreCrews, serializeTile, shareText, shieldGoal, starsFor, starterCity, troubleMap, utcDay, validCrews,
} from '../src/shared/game';

describe('daily seed', () => {
  it('maps UTC time to days and Day 1 = 2026-12-01', () => {
    expect(dayNumber(utcDay(Date.UTC(2026, 11, 1, 0, 0, 1)))).toBe(1);
    expect(dayNumber(utcDay(Date.UTC(2026, 11, 8, 23, 59)))).toBe(8);
    expect(utcDay(Date.UTC(2026, 11, 2) - 1)).toBe(EPOCH_DAY);
  });
  it('counts down to UTC midnight', () => {
    expect(msUntilNextDay(Date.UTC(2026, 11, 2, 23, 0))).toBe(3_600_000);
    expect(msUntilNextDay(Date.UTC(2026, 11, 2))).toBe(DAY_MS);
  });
  it('is deterministic and never repeats an event on consecutive days', () => {
    for (let d = EPOCH_DAY; d < EPOCH_DAY + 200; d++) {
      expect(eventForDay(d).id).toBe(eventForDay(d).id);
    }
    // each 8-day cycle uses every event exactly once
    const cycleStart = Math.ceil(EPOCH_DAY / EVENTS.length) * EVENTS.length;
    const ids = new Set(Array.from({ length: EVENTS.length }, (_, i) => eventForDay(cycleStart + i).id));
    expect(ids.size).toBe(EVENTS.length);
  });
  it('trouble map is deterministic for a day + city and in range 0..9', () => {
    const c = starterCity();
    const a = troubleMap(EPOCH_DAY + 3, c);
    expect(a).toEqual(troubleMap(EPOCH_DAY + 3, c));
    expect(a).toHaveLength(TILES);
    for (const v of a) expect(v >= 0 && v <= 9).toBe(true);
    expect(troubleMap(EPOCH_DAY + 4, c)).not.toEqual(a);
  });
  it('the shared city layout shapes the trouble map', () => {
    // find a heatwave day: homes add trouble
    let d = EPOCH_DAY;
    while (eventForDay(d).id !== 'heatwave') d++;
    const empty = troubleMap(d, emptyCity());
    const city = emptyCity();
    city[0] = { kind: 'home', level: 3 };
    expect(troubleMap(d, city)[0]!).toBeGreaterThan(empty[0]!);
  });
});

describe('crews and scoring', () => {
  it('coverage clips to the grid', () => {
    expect(coverage(0, 'plus').sort((a, b) => a - b)).toEqual([0, 1, GRID]);
    expect(coverage(14, 'plus')).toHaveLength(5);
    expect(coverage(TILES - 1, 'square')).toEqual([TILES - 1]);
  });
  it('validates crews', () => {
    expect(validCrews([1, 2, 3])).toBe(true);
    expect(validCrews([1, 1, 3])).toBe(false);
    expect(validCrews([1, 2])).toBe(false);
    expect(validCrews([1, 2, 36])).toBe(false);
    expect(validCrews([1, 2, 2.5])).toBe(false);
    expect(validCrews('nope')).toBe(false);
  });
  it('does not double count overlapping crews', () => {
    const t = Array.from({ length: TILES }, () => 1);
    expect(scoreCrews([14, 15, 20], t, 'plus')).toBeLessThan(15);
    expect(scoreCrews([0, 5, 35], t, 'plus')).toBe(3 + 3 + 3);
  });
  it('par is the true optimum (no crew placement beats it)', () => {
    const t = troubleMap(EPOCH_DAY + 1, starterCity());
    const shape = eventForDay(EPOCH_DAY + 1).shape;
    const best = bestScore(t, shape);
    expect(scoreCrews(best.crews, t, shape)).toBe(best.score);
    let rnd = 7;
    for (let k = 0; k < 500; k++) {
      const s = new Set<number>();
      while (s.size < CREWS) s.add((rnd = (rnd * 1103515245 + 12345) % 2147483648) % TILES);
      expect(scoreCrews([...s], t, shape)).toBeLessThanOrEqual(best.score);
    }
  });
  it('stars thresholds', () => {
    expect(starsFor(100, 100)).toBe(3);
    expect(starsFor(85, 100)).toBe(2);
    expect(starsFor(60, 100)).toBe(1);
    expect(starsFor(59, 100)).toBe(0);
    expect(starsFor(0, 0)).toBe(3);
    expect(shieldGoal(40)).toBe(120);
    expect(shieldGoal(5)).toBe(30);
  });
});

describe('streaks and progression', () => {
  it('extends, keeps and resets streaks', () => {
    const p = { ...newProfile(), streak: 4, lastDay: 100 };
    expect(nextStreak(p, 101)).toBe(5);
    expect(nextStreak(p, 100)).toBe(4);
    expect(nextStreak(p, 103)).toBe(1);
    expect(nextStreak(newProfile(), 50)).toBe(1);
    expect(liveStreak(p, 101)).toBe(4);
    expect(liveStreak(p, 102)).toBe(0);
  });
  it('applyPlay awards xp, stars and best streak', () => {
    const r1 = applyPlay(newProfile(), 10, 40, 2);
    expect(r1.profile).toMatchObject({ streak: 1, bestStreak: 1, plays: 1, stars: 2, lastDay: 10 });
    expect(r1.xpGained).toBe(40 + 20 + 5);
    const r2 = applyPlay(r1.profile, 11, 30, 1);
    expect(r2.profile.streak).toBe(2);
    expect(r2.profile.xp).toBe(r1.xpGained + r2.xpGained);
  });
  it('levels and titles', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, title: 'Intern', next: 60 });
    expect(levelFor(60).level).toBe(2);
    expect(levelFor(179).level).toBe(2);
    expect(levelFor(180).level).toBe(3);
  });
});

describe('city', () => {
  it('build rules: empty lot, upgrade, mismatched, max level', () => {
    const c = emptyCity();
    expect(checkBuild(c, 3, 'park')).toEqual({ ok: true, result: { kind: 'park', level: 1 } });
    c[3] = { kind: 'park', level: 1 };
    expect(checkBuild(c, 3, 'park')).toEqual({ ok: true, result: { kind: 'park', level: 2 } });
    expect(checkBuild(c, 3, 'home').ok).toBe(false);
    c[3] = { kind: 'park', level: 3 };
    expect(checkBuild(c, 3, 'park').ok).toBe(false);
    expect(checkBuild(c, 99, 'park').ok).toBe(false);
  });
  it('stats respond to buildings', () => {
    const base = cityStats(starterCity());
    const c = starterCity();
    c[0] = { kind: 'park', level: 3 };
    expect(cityStats(c).happiness).toBeGreaterThan(base.happiness);
    const c2 = starterCity();
    c2[0] = { kind: 'home', level: 3 };
    expect(cityStats(c2).population).toBe(base.population + 360);
  });
  it('resolveDay: held shield keeps city, failed shield damages worst lot, quiet day is safe', () => {
    const city = starterCity();
    const t = troubleMap(EPOCH_DAY, city);
    const par = bestScore(t, eventForDay(EPOCH_DAY).shape).score;
    const held = resolveDay(EPOCH_DAY, city, t, par, shieldGoal(par), 3);
    expect(held.report.held).toBe(true);
    expect(held.city).toEqual(city);
    const quiet = resolveDay(EPOCH_DAY, city, t, par, 0, 0);
    expect(quiet.report.held).toBe(true);
    const failed = resolveDay(EPOCH_DAY, city, t, par, 1, 1);
    expect(failed.report.held).toBe(false);
    expect(failed.report.damagedTile).not.toBeNull();
    const i = failed.report.damagedTile!;
    const before = city[i]!;
    const after = failed.city[i];
    if (before.level > 1) expect(after).toEqual({ kind: before.kind, level: before.level - 1 });
    else expect(after).toBeNull();
  });
  it('tile serialization round-trips and rejects junk', () => {
    expect(parseTile(serializeTile({ kind: 'farm', level: 2 }))).toEqual({ kind: 'farm', level: 2 });
    expect(parseTile('')).toBeNull();
    expect(parseTile('castle:2')).toBeNull();
    expect(parseTile('farm:x')).toBeNull();
    expect(parseTile('farm:9')).toEqual({ kind: 'farm', level: 3 });
  });
  it('share text is spoiler-free (no lot positions) with score, stars and streak', () => {
    const t = troubleMap(EPOCH_DAY, starterCity());
    const txt = shareText(EPOCH_DAY, [0, 7, 14], t, 20, 40, 3);
    expect(txt).toContain('Day 1');
    expect(txt).toContain('20/40');
    expect(txt).toContain('🔥3');
    expect(txt).toContain('🟩🟩🟩🟩🟩⬛⬛⬛⬛⬛');
    expect(txt.split('\n')).toHaveLength(3);
    expect(txt).not.toMatch(/\b(0|7|14)\b(?!\/)/);
  });
});
