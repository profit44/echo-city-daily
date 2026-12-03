import { useMemo, useState } from 'react';
import type { BuildingKind, City, ShapeId } from '../../shared/game';
import { GRID, MAX_LEVEL, coverage, coveredSet } from '../../shared/game';
import { BuildingIcon, KIND_META } from './Icons';

export type BoardMode = 'dispatch' | 'reveal' | 'build' | 'view';

type Props = {
  city: City;
  trouble: number[];
  shape: ShapeId;
  crews: number[];
  mode: BoardMode;
  buildKind: BuildingKind | null;
  selected: number | null;
  justBuilt: number | null;
  damaged: number | null;
  onTap: (i: number) => void;
};

export function heat(v: number): string {
  if (v >= 7) return 'hot';
  if (v >= 4) return 'warm';
  if (v >= 1) return 'mild';
  return 'calm';
}

export function canBuildOn(city: City, i: number, kind: BuildingKind | null): boolean {
  if (!kind) return false;
  const t = city[i];
  return !t || (t.kind === kind && t.level < MAX_LEVEL);
}

export function Board({ city, trouble, shape, crews, mode, buildKind, selected, justBuilt, damaged, onTap }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const covered = useMemo(() => coveredSet(crews, shape), [crews, shape]);
  const preview = useMemo(
    () => (mode === 'dispatch' && hover !== null && !crews.includes(hover) && crews.length < 3 ? new Set(coverage(hover, shape)) : new Set<number>()),
    [hover, mode, shape, crews]
  );
  return (
    <div className={`board mode-${mode}`} role="grid" aria-label="Echo City map" style={{ gridTemplateColumns: `repeat(${GRID}, 1fr)` }}>
      {city.map((tile, i) => {
        const v = trouble[i] ?? 0;
        const isCrew = crews.includes(i);
        const isCovered = covered.has(i);
        const showTrouble = mode !== 'build' && mode !== 'view';
        const cleared = mode === 'reveal' && isCovered;
        const buildable = mode === 'build' && canBuildOn(city, i, buildKind);
        const cls = [
          'lot',
          tile ? `has-${tile.kind}` : 'empty',
          showTrouble ? `heat-${heat(v)}` : '',
          isCovered && mode === 'dispatch' ? 'covered' : '',
          preview.has(i) ? 'preview' : '',
          cleared ? 'cleared' : '',
          buildable ? 'buildable' : '',
          mode === 'build' && buildKind && !buildable ? 'blocked' : '',
          selected === i ? 'selected' : '',
          justBuilt === i ? 'just-built' : '',
          damaged === i ? 'damaged' : '',
        ].join(' ');
        const label = `${tile ? `${KIND_META[tile.kind].label} level ${tile.level}` : 'Empty lot'}${showTrouble ? `, trouble ${v}` : ''}${isCrew ? ', crew here' : ''}`;
        return (
          <button
            key={i}
            type="button"
            className={cls}
            data-testid={`lot-${i}`}
            aria-label={label}
            style={{ animationDelay: `${(i % GRID) * 18 + Math.floor(i / GRID) * 18}ms` }}
            onClick={() => onTap(i)}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover((h) => (h === i ? null : h))}
          >
            {tile && !(mode === 'build' && selected === i) && (
              <span className="bldg">
                <BuildingIcon kind={tile.kind} size={26} />
                <span className="pips">
                  {Array.from({ length: tile.level }, (_, k) => (
                    <i key={k} />
                  ))}
                </span>
              </span>
            )}
            {mode === 'build' && selected === i && buildKind && (
              <span className="bldg ghost-bldg">
                <BuildingIcon kind={buildKind} size={26} />
                <span className="pips">
                  {Array.from({ length: (tile?.level ?? 0) + 1 }, (_, k) => (
                    <i key={k} />
                  ))}
                </span>
              </span>
            )}
            {showTrouble && v > 0 && <span className={`trouble ${cleared ? 'drain' : ''}`}>{cleared ? '✓' : v}</span>}
            {isCrew && (mode === 'dispatch' || mode === 'reveal') && (
              <span className="crew" aria-hidden>
                <span className="ring" />
                <span className="ring r2" />
                <span className="dot" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
