import type { KV } from './service';

/** Minimal in-memory implementation of the Redis subset Echo City uses (tests + local demo). */
export class MemoryKV implements KV {
  strings = new Map<string, string>();
  hashes = new Map<string, Map<string, string>>();
  zsets = new Map<string, Map<string, number>>();

  private h(key: string) {
    let m = this.hashes.get(key);
    if (!m) this.hashes.set(key, (m = new Map()));
    return m;
  }
  private z(key: string) {
    let m = this.zsets.get(key);
    if (!m) this.zsets.set(key, (m = new Map()));
    return m;
  }
  private sorted(key: string) {
    return [...this.z(key).entries()].map(([member, score]) => ({ member, score })).sort((a, b) => a.score - b.score || (a.member < b.member ? -1 : 1));
  }
  async get(key: string) {
    return this.strings.get(key);
  }
  async set(key: string, value: string, options?: { nx?: boolean; expiration?: Date }) {
    if (options?.nx && this.strings.has(key)) return '';
    this.strings.set(key, value);
    return 'OK';
  }
  async incrBy(key: string, value: number) {
    const v = Number(this.strings.get(key) ?? 0) + value;
    this.strings.set(key, String(v));
    return v;
  }
  async expire() {}
  async hGet(key: string, field: string) {
    return this.h(key).get(field);
  }
  async hGetAll(key: string) {
    return Object.fromEntries(this.h(key));
  }
  async hSet(key: string, fv: Record<string, string>) {
    const m = this.h(key);
    let added = 0;
    for (const [f, v] of Object.entries(fv)) {
      if (!m.has(f)) added++;
      m.set(f, v);
    }
    return added;
  }
  async hSetNX(key: string, field: string, value: string) {
    const m = this.h(key);
    if (m.has(field)) return 0;
    m.set(field, value);
    return 1;
  }
  async hIncrBy(key: string, field: string, value: number) {
    const m = this.h(key);
    const v = Number(m.get(field) ?? 0) + value;
    m.set(field, String(v));
    return v;
  }
  async zAdd(key: string, ...members: { member: string; score: number }[]) {
    const m = this.z(key);
    let added = 0;
    for (const { member, score } of members) {
      if (!m.has(member)) added++;
      m.set(member, score);
    }
    return added;
  }
  async zIncrBy(key: string, member: string, value: number) {
    const m = this.z(key);
    const v = (m.get(member) ?? 0) + value;
    m.set(member, v);
    return v;
  }
  async zRange(key: string, start: number | string, stop: number | string, options?: { reverse?: boolean; by: 'score' | 'lex' | 'rank' }) {
    let rows = this.sorted(key);
    if (options?.by === 'score') {
      const lo = start === '-inf' ? -Infinity : Number(start);
      const hi = stop === '+inf' ? Infinity : Number(stop);
      rows = rows.filter((r) => r.score >= lo && r.score <= hi);
      return options.reverse ? rows.reverse() : rows;
    }
    if (options?.reverse) rows.reverse();
    const n = rows.length;
    let s = Number(start);
    let e = Number(stop);
    if (s < 0) s = n + s;
    if (e < 0) e = n + e;
    return rows.slice(Math.max(0, s), e + 1);
  }
  async zCard(key: string) {
    return this.z(key).size;
  }
  async zScore(key: string, member: string) {
    return this.z(key).get(member);
  }
  async zRemRangeByRank(key: string, start: number, stop: number) {
    const rows = this.sorted(key);
    const n = rows.length;
    let s = start < 0 ? n + start : start;
    let e = stop < 0 ? n + stop : stop;
    s = Math.max(0, s);
    e = Math.min(n - 1, e);
    let removed = 0;
    for (let i = s; i <= e; i++) {
      this.z(key).delete(rows[i]!.member);
      removed++;
    }
    return removed;
  }
}
