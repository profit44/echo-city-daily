import type { BuildingKind, ShapeId } from '../../shared/game';
import { SHAPES } from '../../shared/game';

export const KIND_META: Record<BuildingKind, { label: string; color: string; effect: string }> = {
  home: { label: 'Homes', color: '#ffb86b', effect: '+120 people, needs power & food' },
  power: { label: 'Power', color: '#ffe066', effect: '+5 power, a little noisy' },
  farm: { label: 'Farm', color: '#8fe388', effect: '+5 food' },
  park: { label: 'Park', color: '#5ee6c8', effect: '+9 happiness' },
  clinic: { label: 'Clinic', color: '#ff8fb1', effect: '+12 safety' },
};

export function BuildingIcon({ kind, size = 28 }: { kind: BuildingKind; size?: number }) {
  const c = KIND_META[kind].color;
  const common = { width: size, height: size, viewBox: '0 0 32 32', 'aria-hidden': true } as const;
  switch (kind) {
    case 'home':
      return (
        <svg {...common}>
          <path d="M5 15 16 6l11 9" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 14v11h16V14" fill={c} fillOpacity=".25" stroke={c} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="14" y="18" width="4" height="7" rx="1" fill={c} />
        </svg>
      );
    case 'power':
      return (
        <svg {...common}>
          <path d="M18 3 8 18h7l-2 11 11-16h-7z" fill={c} stroke={c} strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'farm':
      return (
        <svg {...common}>
          <path d="M16 28V12" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 14c-5 0-8-3-8-7 5 0 8 3 8 7zm0 6c5 0 8-3 8-7-5 0-8 3-8 7z" fill={c} fillOpacity=".85" />
          <path d="M5 28h22" stroke={c} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'park':
      return (
        <svg {...common}>
          <circle cx="16" cy="13" r="8.5" fill={c} fillOpacity=".85" />
          <path d="M16 18v10M12 28h8" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'clinic':
      return (
        <svg {...common}>
          <rect x="5" y="5" width="22" height="22" rx="6" fill={c} fillOpacity=".25" stroke={c} strokeWidth="2.2" />
          <path d="M16 10v12M10 16h12" stroke={c} strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
  }
}

/** Little 4x4 diagram of today's crew footprint. */
export function ShapeGlyph({ shape, size = 34 }: { shape: ShapeId; size?: number }) {
  const cells = SHAPES[shape].cells;
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(...xs) - minX + 1;
  const h = Math.max(...ys) - minY + 1;
  const n = Math.max(w, h, 3);
  const u = 32 / n;
  const ox = ((n - w) * u) / 2;
  const oy = ((n - h) * u) / 2;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-label={`${SHAPES[shape].name} footprint`}>
      {cells.map(([dx, dy], i) => (
        <rect key={i} x={ox + (dx - minX) * u + 1} y={oy + (dy - minY) * u + 1} width={u - 2} height={u - 2} rx={2}
          fill={dx === 0 && dy === 0 ? '#5ee6c8' : 'rgba(94,230,200,.45)'} />
      ))}
    </svg>
  );
}
