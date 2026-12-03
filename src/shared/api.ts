import type { BuildingKind, City, CityStats, DayReport, EventId, PlayerProfile, ShapeId } from './game';

export type ErrorResponse = { status: 'error'; message: string };

export type FeedItem = { ts: number; user: string; text: string };

export type MyPlay = {
  crews: number[];
  score: number;
  stars: number;
  xpGained: number;
  built: { tile: number; kind: BuildingKind } | null;
  commented: boolean;
};

export type LeaderRow = { rank: number; user: string; score: number };

export type StateResponse = {
  type: 'state';
  now: number;
  day: number;
  dayNumber: number;
  msUntilNextDay: number;
  username: string | null;
  event: { id: EventId; name: string; icon: string; blurb: string; tip: string; shape: ShapeId; calmer: BuildingKind };
  trouble: number[];
  par: number;
  city: City;
  stats: CityStats;
  shield: { value: number; goal: number; players: number };
  lastReport: DayReport | null;
  daysHeld: number;
  daysFailed: number;
  me: (PlayerProfile & { liveStreak: number; rankToday: number | null; rankAllTime: number | null }) | null;
  myPlay: MyPlay | null;
  today: LeaderRow[];
  allTime: LeaderRow[];
  feed: FeedItem[];
};

export type DispatchRequest = { crews: number[] };
export type DispatchResponse = { type: 'dispatch'; play: MyPlay; state: StateResponse };

export type BuildRequest = { tile: number; kind: BuildingKind };
export type BuildResponse = { type: 'build'; state: StateResponse };

export type ShareResponse = { type: 'share'; posted: boolean; text: string; message: string };
