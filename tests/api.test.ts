import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryKV } from '../src/shared/memoryKv';

const mock = vi.hoisted(() => ({
  user: 'alice' as string | undefined,
  comments: [] as { id: string; text: string; runAs?: string }[],
  failComment: false,
  kv: null as unknown,
}));

vi.mock('@devvit/web/server', () => ({
  get redis() {
    return mock.kv;
  },
  context: { postId: 't3_test', subredditName: 'echocity_dev' },
  reddit: {
    getCurrentUsername: async () => mock.user,
    submitComment: async (o: { id: string; text: string; runAs?: string }) => {
      if (mock.failComment) throw new Error('nope');
      mock.comments.push(o);
      return { id: 't1_x' };
    },
  },
}));

const { api } = await import('../src/server/routes/api');

const req = (path: string, body?: unknown) =>
  api.request(path, body === undefined ? { method: 'GET' } : { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  mock.kv = new MemoryKV();
  mock.user = 'alice';
  mock.comments = [];
  mock.failComment = false;
});

describe('server routes (Hono + mocked Devvit)', () => {
  it('GET /state', async () => {
    const r = await req('/state');
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.type).toBe('state');
    expect(j.username).toBe('alice');
  });
  it('dispatch → build → share full loop', async () => {
    const d = await req('/dispatch', { crews: [0, 7, 14] });
    expect(d.status).toBe(200);
    const b = await req('/build', { tile: 0, kind: 'park' });
    expect(b.status).toBe(200);
    expect((await b.json()).state.city[0]).toEqual({ kind: 'park', level: 1 });
    const s = await req('/share', {});
    const sj = await s.json();
    expect(sj.posted).toBe(true);
    expect(mock.comments[0]).toMatchObject({ id: 't3_test', runAs: 'USER' });
  });
  it('error codes: duplicate dispatch 409, bad crews 400, build before dispatch 403, anonymous 401', async () => {
    expect((await req('/build', { tile: 0, kind: 'park' })).status).toBe(403);
    expect((await req('/dispatch', { crews: [1] })).status).toBe(400);
    await req('/dispatch', { crews: [0, 1, 2] });
    const dup = await req('/dispatch', { crews: [0, 1, 2] });
    expect(dup.status).toBe(409);
    expect((await dup.json()).message).toMatch(/already/);
    mock.user = undefined;
    expect((await req('/dispatch', { crews: [0, 1, 2] })).status).toBe(401);
  });
  it('comment failure falls back to text', async () => {
    await req('/dispatch', { crews: [0, 1, 2] });
    mock.failComment = true;
    const j = await (await req('/share', {})).json();
    expect(j.posted).toBe(false);
    expect(j.text).toContain('Echo City');
  });
  it('malformed JSON body is handled', async () => {
    const r = await api.request('/dispatch', { method: 'POST', body: '{oops', headers: { 'Content-Type': 'application/json' } });
    expect(r.status).toBe(400);
  });
});
