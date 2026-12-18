export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;

export const PORT_MASK = {
  N,
  E,
  S,
  W,
} as const;

export const DIRECTIONS = [`N`, `E`, `S`, `W`] as const;
export const ROTATIONS = [0, 1, 2, 3] as const;
export const TIER_ORDER = [`T1`, `T2`, `T3`, `T4`] as const;

export type Dir = (typeof DIRECTIONS)[number];
export type Rotation = (typeof ROTATIONS)[number];
export type Tier = (typeof TIER_ORDER)[number];
export type TileKind =
  `source` | `sink` | `straight` | `elbow` | `tee` | `block`;
export type Phase = `idle` | `running` | `won` | `overflow`;
export type PacketStatus = `moving` | `delivered` | `dropped`;
export type RotationDirection = -1 | 1;
export type PortMask = number;

export interface Position {
  row: number;
  col: number;
}

export interface GridCell extends Position {
  kind: TileKind;
  rotation: Rotation;
  locked: boolean;
  energized: boolean;
}

export interface Packet extends Position {
  id: number;
  entry: Dir | null;
  exit: Dir | null;
  progress: number;
  status: PacketStatus;
}

export interface LevelConfig {
  tier: Tier;
  rows: number;
  cols: number;
  emitIntervalMs: number;
  packetSpeed: number;
  buffer: number;
  target: number;
  blocks: number;
  minimumPathLength: number;
}

export interface GeneratedLevel {
  seed: string;
  tier: Tier;
  config: LevelConfig;
  grid: GridCell[];
  solvedGrid: GridCell[];
  source: Position;
  sink: Position;
  solvedPath: Position[];
  scrambledPathCells: number;
}

export interface SimState {
  phase: Phase;
  grid: GridCell[];
  packets: Packet[];
  emitted: number;
  delivered: number;
  dropped: number;
  moves: number;
  nextPacketId: number;
}

export type SimulationEvent =
  | { type: `emitted`; packetId: number }
  | { type: `delivered`; packetId: number }
  | { type: `dropped`; packetId: number }
  | { type: `won` }
  | { type: `overflow` };

export interface SimulationResult {
  state: SimState;
  events: SimulationEvent[];
}

export interface RotationResult extends SimulationResult {
  changed: boolean;
  direction: RotationDirection;
  index: number;
}

export interface PacketPosition {
  x: number;
  y: number;
}

export interface PacketRouterPreferences {
  version: 1;
  seed: string;
}
