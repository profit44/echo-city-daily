// Runs the real game service (src/shared/service.ts) in the browser against an
// in-memory Redis stand-in, persisted to localStorage, and intercepts fetch('/api/*').
import { MemoryKV } from '../src/shared/memoryKv';
import { EchoCity, GameError } from '../src/shared/service';
import { DAY_MS } from '../src/shared/game';

const STORE = 'echocity_demo_kv_v1';
const params = new URLSearchParams(location.search);
if (params.get('reset')) {
  localStorage.removeItem(STORE);
  localStorage.removeItem('echocity_tutorial_v1');
  params.delete('reset');
  history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);
}
const user = params.get('anon') ? null : (params.get('user') ?? 'demo_planner');
const offsetDays = Number(params.get('dayOffset') ?? 0);
const now = () => Date.now() + offsetDays * DAY_MS;

const kv = new MemoryKV();
function load() {
  const raw = localStorage.getItem(STORE);
  if (!raw) return false;
  try {
    const j = JSON.parse(raw) as { s: [string, string][]; h: [string, [string, string][]][]; z: [string, [string, number][]][] };
    kv.strings = new Map(j.s);
    kv.hashes = new Map(j.h.map(([k, v]) => [k, new Map(v)]));
    kv.zsets = new Map(j.z.map(([k, v]) => [k, new Map(v)]));
    return true;
  } catch {
    return false;
  }
}
function save() {
  localStorage.setItem(
    STORE,
    JSON.stringify({ s: [...kv.strings], h: [...kv.hashes].map(([k, v]) => [k, [...v]]), z: [...kv.zsets].map(([k, v]) => [k, [...v]]) })
  );
}
const game = new EchoCity(kv, now);

async function seedNeighbours() {
  // a few simulated neighbours so the shared city / leaderboard feel populated in the demo
  const bots = ['snoo_builder', 'night_owl_42', 'parkfan', 'gridmaster'];
  const s = await game.state(null);
  const picks = [[0, 8, 30], [14, 21, 3], [7, 19, 33]];
  for (let i = 0; i < 3; i++) {
    await game.dispatch(bots[i]!, picks[i]!);
  }
  await game.build(bots[0]!, 9, 'park').catch(() => undefined);
  await game.build(bots[1]!, 26, 'farm').catch(() => undefined);
  void s;
}

const ready = (async () => {
  if (!load()) {
    await seedNeighbours();
    save();
  }
})();

const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, location.href).pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  await ready;
  await new Promise((r) => setTimeout(r, 120)); // network-ish latency
  if (params.get('offline')) return new Response(JSON.stringify({ status: 'error', message: 'offline' }), { status: 503 });
  const body = init?.body ? JSON.parse(String(init.body)) : {};
  try {
    let out: unknown;
    if (path === '/api/state') out = await game.state(user);
    else if (path === '/api/dispatch') out = await game.dispatch(user, body.crews);
    else if (path === '/api/build') out = { type: 'build', state: await game.build(user, body.tile, body.kind) };
    else if (path === '/api/share') {
      const text = await game.shareText(user);
      if (user) await game.markCommented(user);
      console.log('[demo comment]\n' + text);
      out = { type: 'share', posted: true, text, message: 'Posted (demo)' };
    } else return new Response(JSON.stringify({ status: 'error', message: 'not found' }), { status: 404 });
    save();
    return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    const status = e instanceof GameError ? e.status : 500;
    return new Response(JSON.stringify({ status: 'error', message: e instanceof Error ? e.message : 'error' }), { status });
  }
};
