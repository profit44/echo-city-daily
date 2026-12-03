import type { BuildResponse, DispatchResponse, ErrorResponse, ShareResponse, StateResponse } from '../../shared/api';
import type { BuildingKind } from '../../shared/game';

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  let res: Response;
  try {
    res = await fetch(path, { ...init, signal: ctrl.signal, headers: { 'Content-Type': 'application/json' } });
  } catch {
    throw new ApiError('Connection lost. Check your network and try again.', 0);
  } finally {
    clearTimeout(timer);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    const msg = body && typeof body === 'object' && 'message' in body ? String((body as ErrorResponse).message) : `Server error (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  return body as T;
}

export const api = {
  state: () => call<StateResponse>('/api/state'),
  dispatch: (crews: number[]) => call<DispatchResponse>('/api/dispatch', { method: 'POST', body: JSON.stringify({ crews }) }),
  build: (tile: number, kind: BuildingKind) => call<BuildResponse>('/api/build', { method: 'POST', body: JSON.stringify({ tile, kind }) }),
  share: () => call<ShareResponse>('/api/share', { method: 'POST', body: '{}' }),
};

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
