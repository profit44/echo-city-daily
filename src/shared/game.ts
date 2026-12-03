// Pure, deterministic game logic for Echo City. No Devvit imports here so it
// can be unit-tested with Node and reused by the server and the local demo.

export const GRID = 6;
export const TILES = GRID * GRID;
export const CREWS = 3;
export const MAX_LEVEL = 3;
export const DAY_MS = 86_400_000;
/** Day 1 of Echo City = 2026-12-01 UTC. */
export const EPOCH_DAY = Math.floor(Date.UTC(2026, 11, 1) / DAY_MS);

export type BuildingKind = 'home' | 'power' | 'farm' | 'park' | 'clinic';
export const BUILDING_KINDS: readonly BuildingKind[] = ['home', 'power', 'farm', 'park', 'clinic'];

export type Tile = { kind: BuildingKind; level: number } | null;
export type City = Tile[];

export type EventId =
  | 'heatwave'
  | 'flood'
  | 'blackout'
  | 'festival'
  | 'snowstorm'
  | 'blight'
  | 'gridlock'
  | 'pigeons';

export type ShapeId = 'plus' | 'vline' | 'hline' | 'x' | 'square' | 'ell';

export type CityEvent = {
  id: EventId;
  name: string;
  icon: string;
  blurb: string;
  tip: string;
  shape: ShapeId;
  /** extra trouble per building level on each kind */
  weights: Partial<Record<BuildingKind, number>>;
  /** building that calms trouble on itself and its 4 neighbours */
  calmer: BuildingKind;
};

export const EVENTS: readonly CityEvent[] = [
  { id: 'heatwave', name: 'Heatwave', icon: '☀️', blurb: 'Air conditioners roar. Homes and power stations overheat.', tip: 'Parks cool their neighbours.', shape: 'plus', weights: { home: 2, power: 2 }, calmer: 'park' },
  { id: 'flood', name: 'Flash Flood', icon: '🌊', blurb: 'The river spills over the middle of town.', tip: 'Farms soak up water nearby.', shape: 'vline', weights: { home: 1, clinic: 1 }, calmer: 'farm' },
  { id: 'blackout', name: 'Rolling Blackout', icon: '⚡', blurb: 'The grid flickers. Anything plugged in panics.', tip: 'Power stations stabilise neighbours.', shape: 'x', weights: { clinic: 2, home: 1, power: 1 }, calmer: 'power' },
  { id: 'festival', name: 'Night Market', icon: '🏮', blurb: 'The whole city comes out to party. Crowds everywhere.', tip: 'Clinics keep the party safe.', shape: 'hline', weights: { park: 3, home: 1 }, calmer: 'clinic' },
  { id: 'snowstorm', name: 'Snowstorm', icon: '❄️', blurb: 'Blizzard on the outskirts. Roads at the edges vanish.', tip: 'Homes keep neighbours warm.', shape: 'square', weights: { farm: 2, power: 1 }, calmer: 'home' },
  { id: 'blight', name: 'Harvest Blight', icon: '🌾', blurb: 'A mystery fungus creeps through the fields.', tip: 'Clinics have the antidote.', shape: 'ell', weights: { farm: 3, park: 1 }, calmer: 'clinic' },
  { id: 'gridlock', name: 'Gridlock', icon: '🚦', blurb: 'Every car in town is stuck downtown at once.', tip: 'Parks give people somewhere to walk.', shape: 'plus', weights: { home: 2, clinic: 1 }, calmer: 'park' },
  { id: 'pigeons', name: 'Pigeon Uprising', icon: '🐦', blurb: 'The pigeons have organised. They want snacks.', tip: 'Farms distract them with seeds.', shape: 'square', weights: { park: 2, home: 1 }, calmer: 'farm' },
];

export const SHAPES: Record<ShapeId, { name: string; cells: readonly [number, number][] }> = {
  plus: { name: 'Plus', cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] },
  vline: { name: 'Column', cells: [[0, -1], [0, 0], [0, 1], [0, 2]] },
  hline: { name: 'Row', cells: [[-1, 0], [0, 0], [1, 0], [2, 0]] },
  x: { name: 'Cross', cells: [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]] },
  square: { name: 'Square', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  ell: { name: 'Hook', cells: [[0, -1], [0, 0], [0, 1], [1, 1]] },
};

// ---------- RNG / days ----------

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function utcDay(nowMs: number): number {
  return Math.floor(nowMs / DAY_MS);
}

/** Human day number, Day 1 = 2026-12-01 UTC. */
export function dayNumber(day: number): number {
  return day - EPOCH_DAY + 1;
}

export function msUntilNextDay(nowMs: number): number {
  return (utcDay(nowMs) + 1) * DAY_MS - nowMs;
}

export function eventForDay(day: number): CityEvent {
  // Shuffle the event deck per 8-day cycle so consecutive days never repeat
  // and order is not predictable.
  const cycle = Math.floor(day / EVENTS.length);
  const rand = mulberry32(hashString(`deck:${cycle}`));
  const order = EVENTS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  const idx = order[((day % EVENTS.length) + EVENTS.length) % EVENTS.length]!;
  return EVENTS[idx]!;
}

// ---------- City ----------

export function emptyCity(): City {
  return Array.from({ length: TILES }, () => null);
}

export function starterCity(): City {
  const c = emptyCity();
  const place = (x: number, y: number, kind: BuildingKind, level = 1) => {
    c[y * GRID + x] = { kind, level };
  };
  place(2, 2, 'home', 2);
  place(3, 2, 'home');
  place(2, 3, 'home');
  place(3, 3, 'clinic');
  place(1, 2, 'power');
  place(4, 3, 'farm');
  place(4, 1, 'park');
  return c;
}

export function neighbours(i: number): number[] {
  const x = i % GRID;
  const y = Math.floor(i / GRID);
  const out: number[] = [];
  if (x > 0) out.push(i - 1);
  if (x < GRID - 1) out.push(i + 1);
  if (y > 0) out.push(i - GRID);
  if (y < GRID - 1) out.push(i + GRID);
  return out;
}

export type CityStats = {
  population: number;
  power: number;
  food: number;
  happiness: number;
  safety: number;
  buildings: number;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function cityStats(city: City): CityStats {
  const lv: Record<BuildingKind, number> = { home: 0, power: 0, farm: 0, park: 0, clinic: 0 };
  let buildings = 0;
  for (const t of city) {
    if (!t) continue;
    lv[t.kind] += t.level;
    buildings++;
  }
  const population = 100 + lv.home * 120;
  const demandP = 2 + lv.home * 2 + lv.clinic;
  const supplyP = 3 + lv.power * 5;
  const demandF = 2 + lv.home * 2;
  const supplyF = 3 + lv.farm * 5;
  const power = clamp(Math.round((supplyP / demandP) * 100), 0, 100);
  const food = clamp(Math.round((supplyF / demandF) * 100), 0, 100);
  const shortage = (100 - power) / 4 + (100 - food) / 4;
  const happiness = clamp(Math.round(45 + lv.park * 9 - lv.power * 2 - shortage), 0, 100);
  const safety = clamp(Math.round(35 + lv.clinic * 12 - lv.home * 2), 0, 100);
  return { population, power, food, happiness, safety, buildings };
}

// ---------- Daily trouble map ----------

/** Trouble value 0..9 for each tile. Depends on day seed, event and the shared city layout. */
export function troubleMap(day: number, city: City): number[] {
  const ev = eventForDay(day);
  const rand = mulberry32(hashString(`trouble:${day}`));
  const t: number[] = [];
  for (let i = 0; i < TILES; i++) {
    const x = i % GRID;
    const y = Math.floor(i / GRID);
    let v = Math.floor(rand() * 4); // 0..3 base noise
    const tile = city[i];
    if (tile) v += (ev.weights[tile.kind] ?? 0) * tile.level;
    // spatial signature of each event
    if (ev.id === 'flood' && (x === 2 || x === 3)) v += 3;
    if (ev.id === 'snowstorm' && (x === 0 || y === 0 || x === GRID - 1 || y === GRID - 1)) v += 2;
    if (ev.id === 'gridlock' && x >= 1 && x <= 4 && y >= 1 && y <= 4) v += 2;
    if (ev.id === 'pigeons' && rand() < 0.25) v += 4;
    if (ev.id === 'blight' && y >= 3) v += 1;
    t.push(v);
  }
  // calmers reduce trouble on themselves and their neighbours
  for (let i = 0; i < TILES; i++) {
    const tile = city[i];
    if (!tile || tile.kind !== ev.calmer) continue;
    for (const n of [i, ...neighbours(i)]) t[n] = (t[n] ?? 0) - tile.level;
  }
  return t.map((v) => clamp(v, 0, 9));
}

/** Cells covered by a crew dropped at `center`, clipped to the grid. */
export function coverage(center: number, shape: ShapeId): number[] {
  const cx = center % GRID;
  const cy = Math.floor(center / GRID);
  const out: number[] = [];
  for (const [dx, dy] of SHAPES[shape].cells) {
    const x = cx + dx;
    const y = cy + dy;
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) continue;
    out.push(y * GRID + x);
  }
  return out;
}

export function coveredSet(crews: readonly number[], shape: ShapeId): Set<number> {
  const s = new Set<number>();
  for (const c of crews) for (const i of coverage(c, shape)) s.add(i);
  return s;
}

export function scoreCrews(crews: readonly number[], trouble: readonly number[], shape: ShapeId): number {
  let sum = 0;
  for (const i of coveredSet(crews, shape)) sum += trouble[i] ?? 0;
  return sum;
}

export function validCrews(crews: unknown): crews is number[] {
  if (!Array.isArray(crews) || crews.length !== CREWS) return false;
  const seen = new Set<number>();
  for (const c of crews) {
    if (typeof c !== 'number' || !Number.isInteger(c) || c < 0 || c >= TILES || seen.has(c)) return false;
    seen.add(c);
  }
  return true;
}

/** Exhaustive optimum ("par") for the day. C(36,3)=7140 combos, fast. */
export function bestScore(trouble: readonly number[], shape: ShapeId): { score: number; crews: number[] } {
  const covers = Array.from({ length: TILES }, (_, i) => coverage(i, shape));
  let best = -1;
  let bestCrews: number[] = [0, 1, 2];
  const mark = new Uint8Array(TILES);
  for (let a = 0; a < TILES; a++)
    for (let b = a + 1; b < TILES; b++)
      for (let c = b + 1; c < TILES; c++) {
        mark.fill(0);
        let s = 0;
        for (const k of [a, b, c])
          for (const i of covers[k]!) {
            if (!mark[i]) {
              mark[i] = 1;
              s += trouble[i] ?? 0;
            }
          }
        if (s > best) {
          best = s;
          bestCrews = [a, b, c];
        }
      }
  return { score: best, crews: bestCrews };
}

export function starsFor(score: number, par: number): 0 | 1 | 2 | 3 {
  if (par <= 0) return 3;
  const r = score / par;
  if (r >= 1) return 3;
  if (r >= 0.85) return 2;
  if (r >= 0.6) return 1;
  return 0;
}

/** Community shield goal for a day: roughly three great dispatches. */
export function shieldGoal(par: number): number {
  return Math.max(30, par * 3);
}

// ---------- Player progression ----------

export type PlayerProfile = {
  xp: number;
  streak: number;
  bestStreak: number;
  lastDay: number; // -1 = never
  plays: number;
  stars: number;
  builds: number;
};

export const newProfile = (): PlayerProfile => ({ xp: 0, streak: 0, bestStreak: 0, lastDay: -1, plays: 0, stars: 0, builds: 0 });

export function nextStreak(prev: PlayerProfile, day: number): number {
  if (prev.lastDay === day) return prev.streak;
  if (prev.lastDay === day - 1) return prev.streak + 1;
  return 1;
}

/** Streak to display: it is broken if the player skipped yesterday. */
export function liveStreak(p: PlayerProfile, today: number): number {
  return p.lastDay >= today - 1 ? p.streak : 0;
}

export function xpForPlay(score: number, stars: number, streak: number): number {
  return score + stars * 10 + Math.min(streak, 7) * 5;
}

export const TITLES = ['Intern', 'Clerk', 'Planner', 'Engineer', 'Architect', 'Commissioner', 'Deputy Mayor', 'Mayor', 'Legend'] as const;
export function levelFor(xp: number): { level: number; title: string; current: number; next: number } {
  // level n needs 60*n*(n+1)/2 xp
  let level = 0;
  while (60 * ((level + 1) * (level + 2)) / 2 <= xp) level++;
  const current = (60 * (level * (level + 1))) / 2;
  const next = (60 * ((level + 1) * (level + 2))) / 2;
  return { level: level + 1, title: TITLES[Math.min(level, TITLES.length - 1)]!, current, next };
}

export function applyPlay(prev: PlayerProfile, day: number, score: number, stars: number): { profile: PlayerProfile; xpGained: number } {
  const streak = nextStreak(prev, day);
  const xpGained = xpForPlay(score, stars, streak);
  return {
    xpGained,
    profile: {
      ...prev,
      xp: prev.xp + xpGained,
      streak,
      bestStreak: Math.max(prev.bestStreak, streak),
      lastDay: day,
      plays: prev.plays + 1,
      stars: prev.stars + stars,
    },
  };
}

// ---------- Building ----------

export type BuildCheck = { ok: true; result: Tile } | { ok: false; reason: string };

export function checkBuild(city: City, tile: number, kind: BuildingKind): BuildCheck {
  if (!Number.isInteger(tile) || tile < 0 || tile >= TILES) return { ok: false, reason: 'That lot is outside the city.' };
  if (!isBuildingKind(kind)) return { ok: false, reason: 'Unknown building.' };
  const cur = city[tile];
  if (!cur) return { ok: true, result: { kind, level: 1 } };
  if (cur.kind !== kind) return { ok: false, reason: `That lot already holds a ${cur.kind}. Upgrade it or pick an empty lot.` };
  if (cur.level >= MAX_LEVEL) return { ok: false, reason: 'Already at max level.' };
  return { ok: true, result: { kind, level: cur.level + 1 } };
}

// ---------- End-of-day resolution ----------

export type DayReport = {
  day: number;
  event: EventId;
  shield: number;
  goal: number;
  held: boolean;
  players: number;
  damagedTile: number | null;
  damagedKind: BuildingKind | null;
};

/**
 * Resolve a finished day. `trouble`/`par` are the snapshot players solved that day.
 * Quiet days (nobody played) never damage the city. If the shield failed, the
 * building on the most troubled lot loses a level.
 */
export function resolveDay(day: number, city: City, trouble: readonly number[], par: number, shield: number, players: number): { city: City; report: DayReport } {
  const ev = eventForDay(day);
  const goal = shieldGoal(par);
  const held = players === 0 || shield >= goal;
  const next = city.slice();
  let damagedTile: number | null = null;
  let damagedKind: BuildingKind | null = null;
  if (!held) {
    let worst = -1;
    for (let i = 0; i < TILES; i++) {
      const t = next[i];
      if (t && (trouble[i] ?? 0) > worst) {
        worst = trouble[i] ?? 0;
        damagedTile = i;
      }
    }
    if (damagedTile !== null) {
      const t = next[damagedTile]!;
      damagedKind = t.kind;
      next[damagedTile] = t.level > 1 ? { kind: t.kind, level: t.level - 1 } : null;
    }
  }
  return { city: next, report: { day, event: ev.id, shield, goal, held, players, damagedTile, damagedKind } };
}

// ---------- Share text ----------

/** Spoiler-free result for a Reddit comment: no crew positions, just how close to par. */
export function shareText(day: number, crews: readonly number[], trouble: readonly number[], score: number, par: number, streak: number): string {
  const ev = eventForDay(day);
  const stars = starsFor(score, par);
  const per = crews.map((c) => coverage(c, ev.shape).reduce((sum, i) => sum + (trouble[i] ?? 0), 0));
  const filled = par > 0 ? Math.round((score / par) * 10) : 10;
  const bar = '🟩'.repeat(Math.min(10, filled)) + '⬛'.repeat(Math.max(0, 10 - filled));
  const crewLine = per.map((v) => (v >= 12 ? '🟢' : v >= 7 ? '🟡' : '🔴')).join('');
  return [
    `Echo City · Day ${dayNumber(day)} · ${ev.icon} ${ev.name}`,
    `${bar} ${score}/${par}`,
    `Crews ${crewLine} · ${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)} · 🔥${streak}`,
  ].join('  \n');
}

export function serializeTile(t: Tile): string {
  return t ? `${t.kind}:${t.level}` : '';
}

export function isBuildingKind(k: unknown): k is BuildingKind {
  return typeof k === 'string' && (BUILDING_KINDS as readonly string[]).includes(k);
}

export function parseTile(s: string | undefined | null): Tile {
  if (!s) return null;
  const [k, l] = s.split(':');
  const level = Number(l);
  if (!isBuildingKind(k) || !Number.isInteger(level) || level < 1) return null;
  return { kind: k, level: Math.min(level, MAX_LEVEL) };
}
