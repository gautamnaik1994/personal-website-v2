import {
  PORT_MASK,
  ROTATIONS,
  E,
  W,
  type Dir,
  type GeneratedLevel,
  type GridCell,
  type LevelConfig,
  type PortMask,
  type Position,
  type Rotation,
  type Tier,
  type TileKind,
} from './types';
import {
  getDirBetween,
  getNeighborIndex,
  getOppositeDir,
  getRotationForPorts,
  getTilePorts,
  recomputeEnergized,
} from './engine';
import {
  createSeededRandom,
  randomInteger,
  shuffled,
  type RandomSource,
} from './prng';

const PATH_DIRECTIONS: readonly Dir[] = [`N`, `E`, `S`, `W`];
const MAX_CARVE_ATTEMPTS = 64;
const MAX_SEARCH_STEPS = 12_000;
const MAX_SCRAMBLE_ATTEMPTS = 12;

export const LEVEL_CONFIGS: Record<Tier, LevelConfig> = {
  T1: {
    tier: `T1`,
    rows: 5,
    cols: 5,
    emitIntervalMs: 1900,
    packetSpeed: 0.9,
    buffer: 4,
    target: 6,
    blocks: 0,
    minimumPathLength: 9,
  },
  T2: {
    tier: `T2`,
    rows: 6,
    cols: 6,
    emitIntervalMs: 1600,
    packetSpeed: 1.05,
    buffer: 4,
    target: 7,
    blocks: 2,
    minimumPathLength: 11,
  },
  T3: {
    tier: `T3`,
    rows: 7,
    cols: 7,
    emitIntervalMs: 1350,
    packetSpeed: 1.15,
    buffer: 3,
    target: 8,
    blocks: 4,
    minimumPathLength: 13,
  },
  T4: {
    tier: `T4`,
    rows: 7,
    cols: 7,
    emitIntervalMs: 1100,
    packetSpeed: 1.25,
    buffer: 3,
    target: 10,
    blocks: 7,
    minimumPathLength: 13,
  },
};

export function generateLevel(seed: string, tier: Tier): GeneratedLevel {
  const config = LEVEL_CONFIGS[tier];

  if (config === undefined) {
    throw new Error(`Packet Router does not have a level for tier ${tier}.`);
  }

  const random = createSeededRandom(`${seed}::${tier}`);
  const path = carveSolvedPath(config, random) ?? createFallbackPath(config);
  const {
    grid: solvedGrid,
    source,
    sink,
  } = buildSolvedGrid(config, path, random);

  validateSolvedGrid(solvedGrid, path, config);

  const scrambleResult = scramblePath(solvedGrid, path, config, random);
  validateScramble(
    solvedGrid,
    scrambleResult.grid,
    path,
    scrambleResult.scrambledPathCells
  );

  return {
    seed,
    tier,
    config,
    grid: scrambleResult.grid,
    solvedGrid,
    source,
    sink,
    solvedPath: path.map((position) => ({ ...position })),
    scrambledPathCells: scrambleResult.scrambledPathCells,
  };
}

function carveSolvedPath(
  config: LevelConfig,
  random: RandomSource
): Position[] | null {
  for (let attempt = 0; attempt < MAX_CARVE_ATTEMPTS; attempt += 1) {
    const source: Position = {
      row: randomInteger(random, 0, config.rows - 1),
      col: 0,
    };
    const sink: Position = {
      row: randomInteger(random, 0, config.rows - 1),
      col: config.cols - 1,
    };
    const path = [source];
    const visited = new Set<string>([positionKey(source)]);
    const search = { steps: 0 };

    if (searchPath(source, sink, path, visited, config, random, search)) {
      return path;
    }
  }

  return null;
}

function searchPath(
  current: Position,
  sink: Position,
  path: Position[],
  visited: Set<string>,
  config: LevelConfig,
  random: RandomSource,
  search: { steps: number }
): boolean {
  search.steps += 1;

  if (search.steps > MAX_SEARCH_STEPS) {
    return false;
  }

  if (path.length > config.rows * config.cols - config.blocks) {
    return false;
  }

  if (positionsEqual(current, sink)) {
    return path.length >= config.minimumPathLength;
  }

  const candidates = getPathCandidates(current, sink, config)
    .filter((candidate) => path.length > 1 || candidate.dir === `E`)
    .map((candidate) => ({
      ...candidate,
      score:
        random() +
        (candidate.dir === `E` ? -0.7 : candidate.dir === `W` ? 0.55 : 0),
    }))
    .sort((a, b) => a.score - b.score);

  for (const candidate of candidates) {
    const nextKey = positionKey(candidate.position);

    if (visited.has(nextKey)) {
      continue;
    }

    visited.add(nextKey);
    path.push(candidate.position);

    if (
      searchPath(
        candidate.position,
        sink,
        path,
        visited,
        config,
        random,
        search
      )
    ) {
      return true;
    }

    path.pop();
    visited.delete(nextKey);
  }

  return false;
}

function getPathCandidates(
  current: Position,
  sink: Position,
  config: LevelConfig
): Array<{ dir: Dir; position: Position }> {
  const candidates: Array<{ dir: Dir; position: Position }> = [];

  for (const dir of PATH_DIRECTIONS) {
    const position = movePosition(current, dir);

    if (
      position.row < 0 ||
      position.row >= config.rows ||
      position.col < 0 ||
      position.col >= config.cols
    ) {
      continue;
    }

    if (positionsEqual(position, sink) && dir !== `E`) {
      continue;
    }

    candidates.push({ dir, position });
  }

  return candidates;
}

function buildSolvedGrid(
  config: LevelConfig,
  path: readonly Position[],
  random: RandomSource
): {
  grid: GridCell[];
  source: Position;
  sink: Position;
} {
  const grid = Array.from(
    { length: config.rows * config.cols },
    (_, index) => ({
      row: Math.floor(index / config.cols),
      col: index % config.cols,
      kind: `block` as TileKind,
      rotation: 0 as Rotation,
      locked: true,
      energized: false,
    })
  );
  const pathIndices = new Set(
    path.map(({ row, col }) => row * config.cols + col)
  );
  const deadEndEntries = new Map<number, Dir>();

  path.forEach((position, pathIndex) => {
    const index = position.row * config.cols + position.col;
    const isSource = pathIndex === 0;
    const isSink = pathIndex === path.length - 1;

    if (isSource) {
      grid[index] = createCell(
        position,
        `source`,
        requireRotation(`source`, E),
        true
      );
      return;
    }

    if (isSink) {
      grid[index] = createCell(
        position,
        `sink`,
        requireRotation(`sink`, W),
        true
      );
      return;
    }

    const previous = path[pathIndex - 1] as Position;
    const next = path[pathIndex + 1] as Position;
    const firstPort = requireDir(position, previous);
    const secondPort = requireDir(position, next);
    const ports = PORT_MASK[firstPort] | PORT_MASK[secondPort];
    const kind: TileKind =
      getOppositeDir(firstPort) === secondPort ? `straight` : `elbow`;
    grid[index] = createCell(
      position,
      kind,
      requireRotation(kind, ports),
      false
    );
  });

  const teeCandidates = shuffled(
    path.slice(1, -1).flatMap((position) =>
      getSafeSpurCandidates(position, pathIndices, config).map((spur) => ({
        position,
        ...spur,
      }))
    ),
    random
  );
  const desiredTeeCount = Math.min(
    randomInteger(random, 1, 2),
    teeCandidates.length
  );
  const usedTeeIndices = new Set<number>();

  for (const candidate of teeCandidates) {
    if (usedTeeIndices.size >= desiredTeeCount) {
      break;
    }

    const index = candidate.position.row * config.cols + candidate.position.col;

    if (
      usedTeeIndices.has(index) ||
      deadEndEntries.has(candidate.neighborIndex)
    ) {
      continue;
    }

    const cell = grid[index] as GridCell;
    const ports = getTilePorts(cell) | PORT_MASK[candidate.dir];
    grid[index] = {
      ...cell,
      kind: `tee`,
      rotation: requireRotation(`tee`, ports),
    };
    usedTeeIndices.add(index);
    deadEndEntries.set(candidate.neighborIndex, getOppositeDir(candidate.dir));
  }

  const decoyIndices = shuffled(
    Array.from({ length: grid.length }, (_, index) => index).filter(
      (index) => !pathIndices.has(index)
    ),
    random
  );
  const blockedIndices = new Set(decoyIndices.slice(0, config.blocks));

  for (const index of decoyIndices) {
    const row = Math.floor(index / config.cols);
    const col = index % config.cols;
    const position = { row, col };

    if (blockedIndices.has(index)) {
      grid[index] = createCell(position, `block`, 0, true);
      continue;
    }

    const blockedEntry = deadEndEntries.get(index);
    const { kind, rotation } = createDecoy(blockedEntry, random);
    grid[index] = createCell(position, kind, rotation, false);
  }

  return {
    grid,
    source: { ...(path[0] as Position) },
    sink: { ...(path[path.length - 1] as Position) },
  };
}

function getSafeSpurCandidates(
  position: Position,
  pathIndices: ReadonlySet<number>,
  config: LevelConfig
): Array<{ dir: Dir; neighborIndex: number }> {
  const gridIndex = position.row * config.cols + position.col;
  return PATH_DIRECTIONS.flatMap((dir) => {
    const neighborIndex = getNeighborIndex(
      gridIndex,
      dir,
      config.rows,
      config.cols
    );

    if (neighborIndex === null || pathIndices.has(neighborIndex)) {
      return [];
    }

    return [{ dir, neighborIndex }];
  });
}

function createDecoy(
  blockedEntry: Dir | undefined,
  random: RandomSource
): { kind: `straight` | `elbow` | `tee`; rotation: Rotation } {
  const kinds: ReadonlyArray<`straight` | `elbow` | `tee`> = [
    `straight`,
    `elbow`,
    `tee`,
  ];

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const kind = kinds[randomInteger(random, 0, kinds.length - 1)] as
      `straight` | `elbow` | `tee`;
    const rotation = ROTATIONS[
      randomInteger(random, 0, ROTATIONS.length - 1)
    ] as Rotation;
    const mask = getTilePorts({ kind, rotation });

    if (blockedEntry === undefined || (mask & PORT_MASK[blockedEntry]) === 0) {
      return { kind, rotation };
    }
  }

  return {
    kind: `straight`,
    rotation: blockedEntry === `N` || blockedEntry === `S` ? 1 : 0,
  };
}

function scramblePath(
  solvedGrid: readonly GridCell[],
  path: readonly Position[],
  config: LevelConfig,
  random: RandomSource
): { grid: GridCell[]; scrambledPathCells: number } {
  const rotatablePathIndices = path
    .slice(1, -1)
    .map(({ row, col }) => row * config.cols + col);
  const requiredScrambleCount = Math.ceil(path.length * 0.5);

  if (rotatablePathIndices.length < requiredScrambleCount) {
    throw new Error(
      `Packet Router path is too short to meet the scramble guarantee.`
    );
  }

  for (let attempt = 0; attempt < MAX_SCRAMBLE_ATTEMPTS; attempt += 1) {
    const grid = solvedGrid.map((cell) => ({ ...cell }));
    const scrambleIndices = shuffled(rotatablePathIndices, random).slice(
      0,
      requiredScrambleCount
    );

    for (const index of scrambleIndices) {
      const cell = grid[index] as GridCell;
      const offsets =
        cell.kind === `straight` ? ([1, 3] as const) : ([1, 2, 3] as const);
      const offset = offsets[
        randomInteger(random, 0, offsets.length - 1)
      ] as number;
      grid[index] = {
        ...cell,
        rotation: ((cell.rotation + offset) % 4) as Rotation,
      };
    }

    const scrambledPathCells = path.reduce((count, position, pathIndex) => {
      if (pathIndex === 0 || pathIndex === path.length - 1) {
        return count;
      }

      const index = position.row * config.cols + position.col;
      return (
        count + (grid[index]?.rotation !== solvedGrid[index]?.rotation ? 1 : 0)
      );
    }, 0);

    if (scrambledPathCells >= requiredScrambleCount) {
      return { grid, scrambledPathCells };
    }
  }

  throw new Error(
    `Packet Router could not produce a sufficiently scrambled board.`
  );
}

function validateSolvedGrid(
  grid: readonly GridCell[],
  path: readonly Position[],
  config: LevelConfig
): void {
  if (grid.length !== config.rows * config.cols) {
    throw new Error(`Packet Router generated an incorrectly sized board.`);
  }

  const energized = recomputeEnergized(grid, config.rows, config.cols);
  const sink = path[path.length - 1] as Position;
  const sinkIndex = sink.row * config.cols + sink.col;

  if (energized[sinkIndex]?.energized !== true) {
    throw new Error(`Packet Router solved board does not reach its sink.`);
  }

  for (let pathIndex = 0; pathIndex < path.length - 1; pathIndex += 1) {
    const from = path[pathIndex] as Position;
    const to = path[pathIndex + 1] as Position;
    const dir = requireDir(from, to);
    const fromIndex = from.row * config.cols + from.col;
    const toIndex = to.row * config.cols + to.col;
    const fromCell = grid[fromIndex] as GridCell;
    const toCell = grid[toIndex] as GridCell;
    const reciprocal = getOppositeDir(dir);

    if (
      fromCell.kind === `block` ||
      toCell.kind === `block` ||
      (getTilePorts(fromCell) & PORT_MASK[dir]) === 0 ||
      (getTilePorts(toCell) & PORT_MASK[reciprocal]) === 0
    ) {
      throw new Error(`Packet Router solved path contains a broken edge.`);
    }
  }
}

function validateScramble(
  solvedGrid: readonly GridCell[],
  scrambledGrid: readonly GridCell[],
  path: readonly Position[],
  scrambledPathCells: number
): void {
  if (scrambledPathCells < Math.ceil(path.length * 0.5)) {
    throw new Error(`Packet Router scramble guarantee was not met.`);
  }

  const requiredLength = Math.min(solvedGrid.length, scrambledGrid.length);

  for (let index = 0; index < requiredLength; index += 1) {
    const solvedCell = solvedGrid[index] as GridCell;
    const scrambledCell = scrambledGrid[index] as GridCell;

    if (solvedCell.locked && scrambledCell.rotation !== solvedCell.rotation) {
      throw new Error(`Packet Router scrambled a locked endpoint.`);
    }
  }
}

function createFallbackPath(config: LevelConfig): Position[] {
  const path: Position[] = [{ row: 0, col: 0 }];

  path.push({ row: 0, col: 1 });

  for (let row = 1; row < config.rows; row += 1) {
    path.push({ row, col: 1 });
  }

  for (let col = 2; col < config.cols; col += 1) {
    path.push({ row: config.rows - 1, col });
  }

  return path;
}

function createCell(
  position: Position,
  kind: TileKind,
  rotation: Rotation,
  locked: boolean
): GridCell {
  return {
    ...position,
    kind,
    rotation,
    locked,
    energized: false,
  };
}

function requireRotation(kind: TileKind, mask: PortMask): Rotation {
  const rotation = getRotationForPorts(kind, mask);

  if (rotation === null) {
    throw new Error(`Packet Router cannot orient ${kind} tile ports ${mask}.`);
  }

  return rotation;
}

function requireDir(from: Position, to: Position): Dir {
  const dir = getDirBetween(from.row, from.col, to.row, to.col);

  if (dir === null) {
    throw new Error(`Packet Router tried to connect non-adjacent path cells.`);
  }

  return dir;
}

function movePosition(position: Position, dir: Dir): Position {
  const movement = {
    N: { row: -1, col: 0 },
    E: { row: 0, col: 1 },
    S: { row: 1, col: 0 },
    W: { row: 0, col: -1 },
  } as const;
  const vector = movement[dir];

  return {
    row: position.row + vector.row,
    col: position.col + vector.col,
  };
}

function positionsEqual(first: Position, second: Position): boolean {
  return first.row === second.row && first.col === second.col;
}

function positionKey(position: Position): string {
  return `${position.row}:${position.col}`;
}
