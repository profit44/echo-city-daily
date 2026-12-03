import './index.css';

import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { showLoginPrompt } from '@devvit/web/client';
import type { StateResponse } from '../shared/api';
import {
  BUILDING_KINDS,
  CREWS,
  EVENTS,
  SHAPES,
  bestScore,
  coveredSet,
  eventForDay,
  levelFor,
  scoreCrews,
  starsFor,
  troubleMap,
  type BuildingKind,
} from '../shared/game';
import { ApiError, api, copyText, formatCountdown } from './lib/api';
import { Board, canBuildOn, type BoardMode } from './ui/Board';
import { BuildingIcon, KIND_META, ShapeGlyph } from './ui/Icons';

type Phase = 'dispatch' | 'reveal' | 'build' | 'done' | 'practice';
type Practice = { day: number; trouble: number[]; par: number; crews: number[]; locked: boolean };

const TUT_KEY = 'echocity_tutorial_v1';

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Stars({ n, big = false }: { n: number; big?: boolean }) {
  return (
    <span className={`stars ${big ? 'big' : ''}`} aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < n ? 'on' : 'off'} style={{ animationDelay: `${300 + i * 220}ms` }}>
          ★
        </span>
      ))}
    </span>
  );
}

function Toast({ msg }: { msg: string | null }) {
  return (
    <div className={`toast ${msg ? 'show' : ''}`} role="status" aria-live="polite">
      {msg}
    </div>
  );
}

const TUTORIAL = [
  { target: 'event', title: 'A new crisis every day', body: 'Each UTC day Echo City gets a new event. Trouble (the glowing numbers) appears where today’s event hits hardest.' },
  { target: 'board', title: 'Drop 3 crews', body: 'Tap lots to drop your 3 crews. Each crew clears trouble in today’s footprint shape. Tap a crew again to recall it.' },
  { target: 'shield', title: 'Charge the city shield', body: 'Everything you clear charges the community shield. Full by midnight UTC: the city holds. Empty: the worst-hit building gets damaged.' },
  { target: 'actions', title: 'Then build together', body: 'Locking in earns a building permit. Place one building on the shared map. It changes where trouble appears tomorrow.' },
] as const;

function Tutorial({ step, onNext, onSkip }: { step: number; onNext: () => void; onSkip: () => void }) {
  const s = TUTORIAL[step];
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!s) return;
    const raf = requestAnimationFrame(() => {
      const el = document.querySelector(`[data-tut="${s.target}"]`);
      setRect(el ? el.getBoundingClientRect() : null);
    });
    return () => cancelAnimationFrame(raf);
  }, [s]);
  if (!s) return null;
  const below = rect ? rect.top < window.innerHeight / 2 : true;
  return (
    <div className="tut" data-testid="tutorial">
      {rect && <div className="tut-spot" style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }} />}
      <div className="tut-card" style={rect ? (below ? { top: Math.min(rect.bottom + 14, window.innerHeight - 190) } : { bottom: Math.min(window.innerHeight - rect.top + 14, window.innerHeight - 190) }) : { top: '30%' }}>
        <div className="tut-step">
          {step + 1} / {TUTORIAL.length}
        </div>
        <h3>{s.title}</h3>
        <p>{s.body}</p>
        <div className="tut-btns">
          <button className="ghost" onClick={onSkip}>
            Skip
          </button>
          <button className="primary" data-testid="tut-next" onClick={onNext}>
            {step === TUTORIAL.length - 1 ? 'Let’s go' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}

function RanksSheet({ state, onClose }: { state: StateResponse; onClose: () => void }) {
  const [tab, setTab] = useState<'today' | 'all'>('today');
  const rows = tab === 'today' ? state.today : state.allTime;
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} data-testid="ranks">
        <div className="sheet-head">
          <h2>Leaderboard</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="seg">
          <button className={tab === 'today' ? 'on' : ''} onClick={() => setTab('today')}>
            Today · Day {state.dayNumber}
          </button>
          <button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>
            All-time XP
          </button>
        </div>
        {rows.length === 0 ? (
          <p className="muted center">No one yet. Be the first planner on the board!</p>
        ) : (
          <ol className="lb">
            {rows.map((r) => (
              <li key={r.user} className={r.user === state.username ? 'me' : ''}>
                <span className="rk">{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span>
                <span className="nm">u/{r.user}</span>
                <span className="sc">
                  {r.score}
                  {tab === 'today' ? ` / ${state.par}` : ' xp'}
                </span>
              </li>
            ))}
          </ol>
        )}
        {state.me && (
          <p className="muted center small">
            You: today #{state.me.rankToday ?? '—'} · all-time #{state.me.rankAllTime ?? '—'}
          </p>
        )}
        <h3 className="feed-h">City log</h3>
        <ul className="feed">
          {state.feed.length === 0 && <li className="muted">Quiet streets so far.</li>}
          {state.feed.map((f) => (
            <li key={`${f.ts}-${f.user}`}>
              <b>u/{f.user}</b> {f.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export const App = () => {
  const [state, setState] = useState<StateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('dispatch');
  const [crews, setCrews] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [buildKind, setBuildKind] = useState<BuildingKind | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [justBuilt, setJustBuilt] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showRanks, setShowRanks] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [tut, setTut] = useState<number | null>(null);
  const [practice, setPractice] = useState<Practice | null>(null);
  const [shake, setShake] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const now = useNow();

  const say = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const derivePhase = (s: StateResponse): Phase => (!s.myPlay ? 'dispatch' : !s.myPlay.built ? 'build' : 'done');

  const load = useCallback(async () => {
    try {
      const fetched = await api.state();
      // re-base server time on the client clock so countdowns ignore clock skew
      const s = { ...fetched, now: Date.now() };
      setState(s);
      setError(null);
      setPhase((p) => (p === 'practice' || p === 'reveal' ? p : derivePhase(s)));
      if (s.myPlay) setCrews(s.myPlay.crews);
      return s;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach Echo City.');
      return null;
    }
  }, []);

  useEffect(() => {
    // initial data fetch (setState happens after the network round-trip)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load().then((s) => {
      if (s && !s.myPlay) {
        try {
          if (!localStorage.getItem(TUT_KEY)) setTut(0);
        } catch {
          setTut(0);
        }
      }
    });
  }, [load]);

  // light polling so the shared shield, city and log feel alive
  useEffect(() => {
    const t = setInterval(() => {
      if (!busy && phase !== 'reveal') void load();
    }, 20_000);
    return () => clearInterval(t);
  }, [busy, phase, load]);

  // new day rollover
  useEffect(() => {
    if (state && now - state.now > state.msUntilNextDay + 1500) {
      // UTC midnight passed while the post was open: reset to the new day's puzzle
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCrews([]);
      setPhase('dispatch');
      void load();
    }
  }, [now, state, load]);

  const endTut = () => {
    setTut(null);
    try {
      localStorage.setItem(TUT_KEY, '1');
    } catch {
      /* storage blocked */
    }
  };

  const ev = state ? (phase === 'practice' && practice ? eventForDay(practice.day) : eventForDay(state.day)) : EVENTS[0]!;
  const trouble = useMemo(() => (phase === 'practice' && practice ? practice.trouble : (state?.trouble ?? [])), [phase, practice, state]);
  const par = phase === 'practice' && practice ? practice.par : (state?.par ?? 0);
  const activeCrews = phase === 'practice' && practice ? practice.crews : crews;
  const liveScore = useMemo(() => scoreCrews(activeCrews, trouble, ev.shape), [activeCrews, trouble, ev.shape]);
  const coveredCount = useMemo(() => coveredSet(activeCrews, ev.shape).size, [activeCrews, ev.shape]);

  const toggleCrew = (i: number) => {
    const list = activeCrews;
    let next: number[];
    if (list.includes(i)) next = list.filter((c) => c !== i);
    else if (list.length >= CREWS) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      say('All 3 crews are out. Tap a crew to recall it.');
      return;
    } else next = [...list, i];
    if (phase === 'practice' && practice) setPractice({ ...practice, crews: next });
    else setCrews(next);
  };

  const onTap = (i: number) => {
    if (!state) return;
    if (phase === 'dispatch') {
      if (!state.username) {
        say('Log in to Reddit to play.');
        return;
      }
      toggleCrew(i);
    } else if (phase === 'practice' && practice && !practice.locked) toggleCrew(i);
    else if (phase === 'build') {
      if (!buildKind) {
        say('Pick a building below first.');
        return;
      }
      if (!canBuildOn(state.city, i, buildKind)) {
        const t = state.city[i];
        say(t ? (t.kind === buildKind ? 'Already max level.' : `That lot is a ${KIND_META[t.kind].label}. Pick an empty lot or a matching one to upgrade.`) : 'Not available.');
        return;
      }
      setSelected(i);
    }
  };

  const lockIn = async () => {
    if (!state || crews.length !== CREWS || busy) return;
    setBusy(true);
    try {
      const res = await api.dispatch(crews);
      setPhase('reveal');
      const next = { ...res.state, now: Date.now() };
      setState(next);
      setTimeout(() => {
        setShowResult(true);
        setPhase('build');
      }, 1500);
    } catch (e) {
      say(e instanceof ApiError ? e.message : 'Dispatch failed. Try again.');
      if (e instanceof ApiError && e.status === 409) void load();
    } finally {
      setBusy(false);
    }
  };

  const doBuild = async () => {
    if (!state || selected === null || !buildKind || busy) return;
    setBusy(true);
    try {
      const res = await api.build(selected, buildKind);
      setState({ ...res.state, now: Date.now() });
      setJustBuilt(selected);
      setTimeout(() => setJustBuilt(null), 1200);
      setSelected(null);
      setPhase('done');
      say(`${KIND_META[buildKind].label} placed. The whole subreddit sees it now!`);
      setBuildKind(null);
    } catch (e) {
      say(e instanceof ApiError ? e.message : 'Build failed. Try again.');
      void load();
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await api.share();
      if (res.posted) say('Posted your grid to the comments 💬');
      else {
        const ok = await copyText(res.text);
        say(ok ? 'Couldn’t comment, so your grid was copied instead.' : res.message);
      }
      void load();
    } catch (e) {
      say(e instanceof ApiError ? e.message : 'Share failed.');
    } finally {
      setBusy(false);
    }
  };

  const startPractice = () => {
    if (!state) return;
    const day = state.day + 1000 + Math.floor(Math.random() * 5000);
    const t = troubleMap(day, state.city);
    setPractice({ day, trouble: t, par: bestScore(t, eventForDay(day).shape).score, crews: [], locked: false });
    setShowResult(false);
    setPhase('practice');
  };

  const exitPractice = () => {
    setPractice(null);
    if (state) setPhase(derivePhase(state));
  };

  if (error && !state) {
    return (
      <div className="app center-screen">
        <div className="logo">ECHO CITY</div>
        <p className="err" data-testid="load-error">{error}</p>
        <button className="primary" onClick={() => void load()}>
          Retry
        </button>
      </div>
    );
  }
  if (!state) {
    return (
      <div className="app center-screen" data-testid="loading">
        <div className="logo pulse">ECHO CITY</div>
        <div className="loader">
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }

  const me = state.me;
  const lvl = levelFor(me?.xp ?? 0);
  const shieldPct = Math.min(100, Math.round((state.shield.value / Math.max(1, state.shield.goal)) * 100));
  const boardMode: BoardMode = phase === 'practice' ? (practice?.locked ? 'reveal' : 'dispatch') : phase === 'done' ? 'view' : phase;
  const countdown = formatCountdown(state.msUntilNextDay - (now - state.now));
  const play = state.myPlay;

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <div className="logo">ECHO CITY</div>
          <div className="sub">Day {state.dayNumber} · {state.stats.population.toLocaleString()} citizens</div>
        </div>
        <div className="chips">
          <span className={`chip streak ${me && me.liveStreak > 0 ? 'lit' : ''}`} title="Daily streak" data-testid="streak">
            🔥 {me?.liveStreak ?? 0}
          </span>
          <button className="chip" onClick={() => setShowRanks(true)} data-testid="open-ranks" aria-label="Leaderboard">
            🏆 {me?.rankToday ? `#${me.rankToday}` : 'Ranks'}
          </button>
          <button className="chip icon" onClick={() => setTut(0)} aria-label="How to play" data-testid="help">
            ?
          </button>
        </div>
      </header>

      <section className={`event ev-${ev.id}`} data-tut="event" data-testid="event">
        <div className="ev-icon">{ev.icon}</div>
        <div className="ev-text">
          <div className="ev-name">
            {phase === 'practice' ? 'Practice · ' : ''}
            {ev.name}
          </div>
          <div className="ev-blurb">{ev.blurb}</div>
          <div className="ev-tip">
            💡 {ev.tip}
          </div>
        </div>
        <div className="ev-shape" title={`Crew footprint: ${SHAPES[ev.shape].name}`}>
          <ShapeGlyph shape={ev.shape} />
          <span>{SHAPES[ev.shape].name}</span>
        </div>
      </section>

      <section className="shield" data-tut="shield" data-testid="shield">
        <div className="shield-row">
          <span>🛡️ City shield</span>
          <span>
            <b data-testid="shield-value">{state.shield.value}</b> / {state.shield.goal} · {state.shield.players} planner{state.shield.players === 1 ? '' : 's'}
          </span>
        </div>
        <div className="bar">
          <div className={`fill ${shieldPct >= 100 ? 'full' : ''}`} style={{ width: `${shieldPct}%` }} />
        </div>
        <div className="shield-row small muted">
          <span>{shieldPct >= 100 ? 'Shield full. The city will hold tonight!' : 'Fill it together before the day ends'}</span>
          <span>⏳ {countdown}</span>
        </div>
      </section>

      {state.lastReport && phase === 'dispatch' && (
        <div className={`report ${state.lastReport.held ? 'held' : 'fail'}`} data-testid="report">
          Yesterday ({EVENTS.find((e) => e.id === state.lastReport!.event)?.name}): {state.lastReport.held ? `the shield held with ${state.lastReport.players} planners 🎉` : `the shield broke. A ${state.lastReport.damagedKind ?? 'building'} was damaged 💥`}
        </div>
      )}

      <main className={`board-wrap ${shake ? 'shake' : ''}`} data-tut="board">
        <Board
          city={state.city}
          trouble={trouble}
          shape={ev.shape}
          crews={boardMode === 'view' ? [] : activeCrews}
          mode={boardMode}
          buildKind={buildKind}
          selected={selected}
          justBuilt={justBuilt}
          damaged={phase === 'dispatch' ? (state.lastReport?.damagedTile ?? null) : null}
          onTap={onTap}
        />
      </main>

      <div className="stats" data-testid="stats">
        <Stat label="Power" v={state.stats.power} icon="⚡" />
        <Stat label="Food" v={state.stats.food} icon="🌾" />
        <Stat label="Joy" v={state.stats.happiness} icon="😊" />
        <Stat label="Safety" v={state.stats.safety} icon="🩺" />
      </div>

      <footer className="actions" data-tut="actions" data-testid="actions">
        {phase === 'dispatch' && !state.username && (
          <button className="primary wide" onClick={() => showLoginPrompt()}>
            Log in to Reddit to play
          </button>
        )}
        {(phase === 'dispatch' || (phase === 'practice' && practice && !practice.locked)) && state.username && (
          <div className="dispatch-bar">
            <div className="crew-count">
              {[0, 1, 2].map((k) => (
                <span key={k} className={k < activeCrews.length ? 'on' : ''} />
              ))}
            </div>
            <div className="live">
              <b data-testid="live-score">{liveScore}</b>
              <span>trouble · {coveredCount} lots</span>
            </div>
            {phase === 'practice' ? (
              <button className="primary" disabled={activeCrews.length !== CREWS} onClick={() => practice && setPractice({ ...practice, locked: true })} data-testid="practice-lock">
                Check
              </button>
            ) : (
              <button className="primary" disabled={crews.length !== CREWS || busy} onClick={() => void lockIn()} data-testid="lock-in">
                {busy ? 'Sending…' : crews.length === CREWS ? 'Lock in' : `Place ${CREWS - crews.length} more`}
              </button>
            )}
          </div>
        )}
        {phase === 'practice' && practice?.locked && (
          <div className="practice-result" data-testid="practice-result">
            <div>
              Practice: <b>{liveScore}</b> / {par} <Stars n={starsFor(liveScore, par)} />
            </div>
            <div className="row">
              <button className="ghost" onClick={startPractice}>
                Another
              </button>
              <button className="primary" onClick={exitPractice}>
                Back to city
              </button>
            </div>
          </div>
        )}
        {phase === 'practice' && practice && !practice.locked && (
          <button className="link" onClick={exitPractice}>
            Exit practice (not scored)
          </button>
        )}
        {phase === 'reveal' && <div className="reveal-msg">Crews are clearing the streets…</div>}
        {phase === 'build' && (
          <div className="build-bar">
            <div className="build-title">🏗️ Building permit earned: place one building</div>
            <div className="palette">
              {BUILDING_KINDS.map((k) => (
                <button key={k} className={`pal ${buildKind === k ? 'on' : ''} ${state.event.calmer === k ? 'calmer' : ''}`} onClick={() => { setBuildKind(k); setSelected(null); }} data-testid={`kind-${k}`}>
                  <BuildingIcon kind={k} size={24} />
                  <span>{KIND_META[k].label}</span>
                </button>
              ))}
            </div>
            <div className="row">
              <span className="small muted">{buildKind ? (selected !== null ? `${state.city[selected] ? 'Upgrade' : 'Build'} ${KIND_META[buildKind].label} here?` : `${KIND_META[buildKind].effect}. Tap a glowing lot.`) : 'Pick a building, then tap a lot.'}</span>
              <button className="primary" disabled={selected === null || busy} onClick={() => void doBuild()} data-testid="confirm-build">
                {busy ? 'Building…' : 'Build'}
              </button>
            </div>
          </div>
        )}
        {phase === 'done' && play && (
          <div className="done-bar" data-testid="done-bar">
            <div>
              <b>{play.score}</b>/{state.par} <Stars n={play.stars} /> · next crisis in {countdown}
            </div>
            <div className="row">
              <button className="ghost" onClick={() => setShowResult(true)}>
                Result
              </button>
              <button className="ghost" onClick={startPractice} data-testid="practice">
                Practice
              </button>
              <button className="primary" disabled={busy || play.commented} onClick={() => void share()} data-testid="share">
                {play.commented ? 'Commented ✓' : 'Comment 💬'}
              </button>
            </div>
          </div>
        )}
      </footer>

      {showResult && play && me && (
        <ResultCard state={state} onClose={() => setShowResult(false)} onShare={() => void share()} busy={busy} lvl={lvl} />
      )}
      {showRanks && <RanksSheet state={state} onClose={() => setShowRanks(false)} />}
      {tut !== null && <Tutorial step={tut} onNext={() => (tut >= TUTORIAL.length - 1 ? endTut() : setTut(tut + 1))} onSkip={endTut} />}
      <Toast msg={toast} />
    </div>
  );
};

function Stat({ label, v, icon }: { label: string; v: number; icon: string }) {
  return (
    <div className={`stat ${v < 50 ? 'low' : ''}`}>
      <div className="stat-top">
        <span>{icon} {label}</span>
        <b>{v}</b>
      </div>
      <div className="mini">
        <div style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

function ResultCard({ state, onClose, onShare, busy, lvl }: { state: StateResponse; onClose: () => void; onShare: () => void; busy: boolean; lvl: ReturnType<typeof levelFor> }) {
  const play = state.myPlay!;
  const me = state.me!;
  const score = useCountUp(play.score);
  const pct = Math.round(((me.xp - lvl.current) / Math.max(1, lvl.next - lvl.current)) * 100);
  const verdict = ['Rough shift', 'Solid work', 'Superb dispatch', 'Perfect dispatch!'][play.stars];
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className={`sheet result ${play.stars === 3 ? 'perfect' : ''}`} onClick={(e) => e.stopPropagation()} data-testid="result">
        {play.stars === 3 && (
          <div className="confetti" aria-hidden>
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 8) * 70}ms`, background: ['#5ee6c8', '#ffb86b', '#ff8fb1', '#ffe066'][i % 4] }} />
            ))}
          </div>
        )}
        <div className="res-day">Day {state.dayNumber} · {state.event.icon} {state.event.name}</div>
        <h2>{verdict}</h2>
        <div className="res-score">
          <span data-testid="result-score">{score}</span>
          <small>/ {state.par} par</small>
        </div>
        <Stars n={play.stars} big />
        <div className="res-grid">
          <div>
            <b>+{play.xpGained}</b>
            <span>XP</span>
          </div>
          <div>
            <b>🔥 {me.liveStreak}</b>
            <span>day streak</span>
          </div>
          <div>
            <b>#{me.rankToday ?? '—'}</b>
            <span>today</span>
          </div>
        </div>
        <div className="lvl">
          <div className="lvl-row">
            <span>
              Lv {lvl.level} · {lvl.title}
            </span>
            <span>
              {me.xp}/{lvl.next} XP
            </span>
          </div>
          <div className="bar thin">
            <div className="fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <p className="muted small center">Your {play.score} trouble charged the shield to {state.shield.value}/{state.shield.goal}.</p>
        <p className="muted small center">“Comment my grid” posts your spoiler-free emoji grid as a comment from your account. Optional.</p>
        <div className="row">
          <button className="ghost" onClick={onClose} data-testid="result-close">
            {play.built ? 'Close' : 'Build now →'}
          </button>
          <button className="primary" disabled={busy || play.commented} onClick={onShare}>
            {play.commented ? 'Commented ✓' : 'Comment my grid 💬'}
          </button>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
