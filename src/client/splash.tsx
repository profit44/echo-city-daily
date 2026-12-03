import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { context, requestExpandedMode } from '@devvit/web/client';
import type { StateResponse } from '../shared/api';
import { GRID, SHAPES } from '../shared/game';
import { api, formatCountdown } from './lib/api';
import { BuildingIcon, ShapeGlyph } from './ui/Icons';
import { heat } from './ui/Board';

export const Splash = () => {
  const [s, setS] = useState<StateResponse | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    api.state().then(setS, () => setErr(true));
  }, []);
  const played = !!s?.myPlay;
  const pct = s ? Math.min(100, Math.round((s.shield.value / Math.max(1, s.shield.goal)) * 100)) : 0;
  return (
    <div className="app splash" data-testid="splash">
      <div className="splash-head">
        <div className="logo">ECHO CITY</div>
        <div className="sub">The daily collective challenge</div>
      </div>
      {s ? (
        <>
          <div className={`event compact ev-${s.event.id}`}>
            <div className="ev-icon">{s.event.icon}</div>
            <div className="ev-text">
              <div className="ev-name">Day {s.dayNumber}: {s.event.name}</div>
              <div className="ev-blurb">{s.event.blurb}</div>
            </div>
            <div className="ev-shape">
              <ShapeGlyph shape={s.event.shape} size={28} />
              <span>{SHAPES[s.event.shape].name}</span>
            </div>
          </div>
          <div className="mini-city" style={{ gridTemplateColumns: `repeat(${GRID}, 1fr)` }} aria-hidden>
            {s.city.map((t, i) => (
              <div key={i} className={`mlot heat-${heat(s.trouble[i] ?? 0)}`}>
                {t && <BuildingIcon kind={t.kind} size={16} />}
              </div>
            ))}
          </div>
          <div className="shield compact">
            <div className="shield-row small">
              <span>🛡️ {s.shield.value}/{s.shield.goal} · {s.shield.players} planners</span>
              <span>⏳ {formatCountdown(s.msUntilNextDay)}</span>
            </div>
            <div className="bar">
              <div className="fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </>
      ) : (
        <div className="muted center">{err ? 'City offline. Tap to retry inside.' : 'Loading today’s crisis…'}</div>
      )}
      <button className="primary big" data-testid="splash-play" onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
        {played ? `See the city · 🔥 ${s?.me?.liveStreak ?? 0}` : `Dispatch your crews${context.username ? `, u/${context.username}` : ''}`}
      </button>
      <div className="muted small center">One 60-second puzzle a day. Everyone shares one city.</div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
