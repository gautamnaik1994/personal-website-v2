import {
  E,
  N,
  PORT_MASK,
  S,
  W,
  type Dir,
  type GridCell,
  type LevelConfig,
  type Packet,
  type PacketPosition,
  type Phase,
  type PortMask,
  type Rotation,
  type RotationDirection,
  type RotationResult,
  type SimState,
  type SimulationEvent,
  type SimulationResult,
  type TileKind,
} from './types';

const BASE_PORTS: Record<TileKind, PortMask> = {
  source: E,
  sink: W,
  straight: N | S,
  elbow: N | E,
  tee: N | E | W,
  block: 0,
};

const DIR_VECTOR: Record<Dir, { row: number; col: number }> = {
  N: { row: -1, col: 0 },
  E: { row: 0, col: 1 },
  S: { row: 1, col: 0 },
  W: { row: 0, col: -1 },
};

const OPPOSITE_DIR: Record<Dir, Dir> = {
  N: `S`,
  E: `W`,
  S: `N`,
  W: `E`,
};

const EXIT_ORDER: readonly Dir[] = [`E`, `S`, `N`, `W`];
const ROTATION_ORDER: readonly Dir[] = [`N`, `E`, `S`, `W`];

export function rotatePortMask(mask: PortMask, rotation: Rotation): PortMask {
  let rotatedMask = 0;

  ROTATION_ORDER.forEach((dir, index) => {
    if ((mask & PORT_MASK[dir]) === 0) {
      return;
    }

    const rotatedIndex = (index + rotation) % ROTATION_ORDER.length;
    rotatedMask |= PORT_MASK[ROTATION_ORDER[rotatedIndex] as Dir];
  });

  return rotatedMask;
}

export function getTilePorts(cell: Pick<GridCell, `kind` | `rotation`>) {
  return rotatePortMask(BASE_PORTS[cell.kind], cell.rotation);
}

export function getRotationForPorts(
  kind: TileKind,
  desiredMask: PortMask
): Rotation | null {
  for (const rotation of [0, 1, 2, 3] as const) {
    if (rotatePortMask(BASE_PORTS[kind], rotation) === desiredMask) {
      return rotation;
    }
  }

  return null;
}

export function getOppositeDir(dir: Dir): Dir {
  return OPPOSITE_DIR[dir];
}

export function getDirBetween(
  fromRow: number,
  fromCol: number,
  toRow: number,
  toCol: number
): Dir | null {
  if (toRow === fromRow - 1 && toCol === fromCol) {
    return `N`;
  }

  if (toRow === fromRow && toCol === fromCol + 1) {
    return `E`;
  }

  if (toRow === fromRow + 1 && toCol === fromCol) {
    return `S`;
  }

  if (toRow === fromRow && toCol === fromCol - 1) {
    return `W`;
  }

  return null;
}

export function getNeighborIndex(
  index: number,
  dir: Dir,
  rows: number,
  cols: number
): number | null {
  const row = Math.floor(index / cols);
  const col = index % cols;
  const vector = DIR_VECTOR[dir];
  const nextRow = row + vector.row;
  const nextCol = col + vector.col;

  if (nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols) {
    return null;
  }

  return nextRow * cols + nextCol;
}

export function areReciprocallyConnected(
  grid: readonly GridCell[],
  index: number,
  neighborIndex: number,
  dir: Dir
): boolean {
  const cell = grid[index];
  const neighbor = grid[neighborIndex];

  if (
    cell === undefined ||
    neighbor === undefined ||
    cell.kind === `block` ||
    neighbor.kind === `block`
  ) {
    return false;
  }

  return (
    (getTilePorts(cell) & PORT_MASK[dir]) !== 0 &&
    (getTilePorts(neighbor) & PORT_MASK[OPPOSITE_DIR[dir]]) !== 0
  );
}

export function getConnectedNeighbor(
  grid: readonly GridCell[],
  index: number,
  dir: Dir,
  rows: number,
  cols: number
): number | null {
  const neighborIndex = getNeighborIndex(index, dir, rows, cols);

  if (
    neighborIndex === null ||
    !areReciprocallyConnected(grid, index, neighborIndex, dir)
  ) {
    return null;
  }

  return neighborIndex;
}

export function recomputeEnergized(
  grid: readonly GridCell[],
  rows: number,
  cols: number
): GridCell[] {
  const nextGrid = grid.map((cell) => ({ ...cell, energized: false }));
  const sourceIndex = nextGrid.findIndex((cell) => cell.kind === `source`);

  if (sourceIndex < 0) {
    return nextGrid;
  }

  const visited = new Set<number>([sourceIndex]);
  const queue = [sourceIndex];
  let queueIndex = 0;

  while (queueIndex < queue.length) {
    const index = queue[queueIndex] as number;
    queueIndex += 1;
    nextGrid[index] = { ...(nextGrid[index] as GridCell), energized: true };

    for (const dir of ROTATION_ORDER) {
      const neighborIndex = getConnectedNeighbor(
        nextGrid,
        index,
        dir,
        rows,
        cols
      );

      if (neighborIndex === null || visited.has(neighborIndex)) {
        continue;
      }

      visited.add(neighborIndex);
      queue.push(neighborIndex);
    }
  }

  return nextGrid;
}

export function getShortestRouteToSink(
  grid: readonly GridCell[],
  rows: number,
  cols: number
): number[] {
  const distances = Array.from({ length: grid.length }, () => Infinity);
  const sinkIndex = grid.findIndex((cell) => cell.kind === `sink`);

  if (sinkIndex < 0) {
    return distances;
  }

  distances[sinkIndex] = 0;
  const queue = [sinkIndex];
  let queueIndex = 0;

  while (queueIndex < queue.length) {
    const index = queue[queueIndex] as number;
    queueIndex += 1;
    const distance = distances[index] as number;

    for (const dir of ROTATION_ORDER) {
      const neighborIndex = getConnectedNeighbor(grid, index, dir, rows, cols);

      if (neighborIndex === null || Number.isFinite(distances[neighborIndex])) {
        continue;
      }

      distances[neighborIndex] = distance + 1;
      queue.push(neighborIndex);
    }
  }

  return distances;
}

export function selectPacketExit(
  grid: readonly GridCell[],
  index: number,
  entry: Dir | null,
  rows: number,
  cols: number,
  shortestRouteToSink: readonly number[] = getShortestRouteToSink(
    grid,
    rows,
    cols
  )
): Dir | null {
  const cell = grid[index];

  if (cell === undefined || cell.kind === `block`) {
    return null;
  }

  const ports = getTilePorts(cell);

  if (entry !== null && (ports & PORT_MASK[entry]) === 0) {
    return null;
  }

  const candidates = EXIT_ORDER.flatMap((dir) => {
    if (dir === entry) {
      return [];
    }

    const neighborIndex = getConnectedNeighbor(grid, index, dir, rows, cols);
    return neighborIndex === null
      ? []
      : [{ dir, neighborIndex, distance: shortestRouteToSink[neighborIndex] }];
  });

  const reachable = candidates.filter(({ distance }) =>
    Number.isFinite(distance)
  );
  const choices = reachable.length > 0 ? reachable : candidates;

  if (choices.length === 0) {
    return null;
  }

  return choices.reduce((best, candidate) => {
    if (
      candidate.distance < best.distance ||
      (candidate.distance === best.distance &&
        EXIT_ORDER.indexOf(candidate.dir) < EXIT_ORDER.indexOf(best.dir))
    ) {
      return candidate;
    }

    return best;
  }).dir;
}

export function createSimulationState(
  grid: readonly GridCell[],
  rows: number,
  cols: number
): SimState {
  return {
    phase: `idle`,
    grid: recomputeEnergized(grid, rows, cols),
    packets: [],
    emitted: 0,
    delivered: 0,
    dropped: 0,
    moves: 0,
    nextPacketId: 1,
  };
}

export function startSimulation(state: SimState): SimState {
  if (state.phase !== `idle`) {
    return state;
  }

  return { ...state, phase: `running` };
}

export function emitPacket(
  state: SimState,
  config: LevelConfig
): SimulationResult {
  if (state.phase !== `running` || !hasPacketCapacity(state, config)) {
    return { state, events: [] };
  }

  const source = state.grid.find((cell) => cell.kind === `source`);

  if (source === undefined) {
    throw new Error(`Packet Router cannot emit without a source tile.`);
  }

  const packet: Packet = {
    id: state.nextPacketId,
    row: source.row,
    col: source.col,
    entry: null,
    exit: `E`,
    progress: 0,
    status: `moving`,
  };

  return {
    state: {
      ...state,
      packets: [...state.packets, packet],
      emitted: state.emitted + 1,
      nextPacketId: state.nextPacketId + 1,
    },
    events: [{ type: `emitted`, packetId: packet.id }],
  };
}

export function tickSimulation(
  state: SimState,
  elapsedSeconds: number,
  config: LevelConfig
): SimulationResult {
  if (
    state.phase !== `running` ||
    !Number.isFinite(elapsedSeconds) ||
    elapsedSeconds <= 0
  ) {
    return { state, events: [] };
  }

  const events: SimulationEvent[] = [];
  const packets = state.packets.map((packet) => ({ ...packet }));
  let delivered = state.delivered;
  let dropped = state.dropped;
  let phase: Phase = state.phase;
  const shortestRouteToSink = getShortestRouteToSink(
    state.grid,
    config.rows,
    config.cols
  );

  for (const packet of packets) {
    if (phase !== `running`) {
      break;
    }

    if (packet.status !== `moving`) {
      continue;
    }

    let remainingDistance = elapsedSeconds * config.packetSpeed;

    while (remainingDistance > 0 && packet.status === `moving`) {
      const segmentLength = packet.entry === null ? 0.5 : 1;
      const remainingInTile =
        (1 - Math.max(0, Math.min(packet.progress, 1))) * segmentLength;

      if (remainingDistance + Number.EPSILON < remainingInTile) {
        packet.progress += remainingDistance / segmentLength;
        remainingDistance = 0;
        continue;
      }

      remainingDistance = Math.max(0, remainingDistance - remainingInTile);
      packet.progress = 1;

      if (packet.exit === null) {
        packet.status = `dropped`;
        dropped += 1;
        events.push({ type: `dropped`, packetId: packet.id });
        continue;
      }

      const currentIndex = packet.row * config.cols + packet.col;
      const neighborIndex = getConnectedNeighbor(
        state.grid,
        currentIndex,
        packet.exit,
        config.rows,
        config.cols
      );

      if (neighborIndex === null) {
        packet.status = `dropped`;
        dropped += 1;
        events.push({ type: `dropped`, packetId: packet.id });
        continue;
      }

      const neighbor = state.grid[neighborIndex] as GridCell;

      if (neighbor.kind === `sink`) {
        packet.row = neighbor.row;
        packet.col = neighbor.col;
        packet.status = `delivered`;
        delivered += 1;
        events.push({ type: `delivered`, packetId: packet.id });

        if (delivered >= config.target) {
          phase = `won`;
          events.push({ type: `won` });
        }

        continue;
      }

      const entry = OPPOSITE_DIR[packet.exit];
      const exit = selectPacketExit(
        state.grid,
        neighborIndex,
        entry,
        config.rows,
        config.cols,
        shortestRouteToSink
      );
      packet.row = neighbor.row;
      packet.col = neighbor.col;
      packet.entry = entry;
      packet.exit = exit;
      packet.progress = 0;

      if (exit === null) {
        packet.status = `dropped`;
        dropped += 1;
        events.push({ type: `dropped`, packetId: packet.id });
      }
    }
  }

  return {
    state: {
      ...state,
      phase,
      packets,
      delivered,
      dropped,
    },
    events,
  };
}

export function rotateGridCell(
  state: SimState,
  index: number,
  direction: RotationDirection,
  rows: number,
  cols: number
): RotationResult {
  const cell = state.grid[index];

  if (
    cell === undefined ||
    cell.locked ||
    cell.kind === `block` ||
    (direction !== -1 && direction !== 1)
  ) {
    return {
      state,
      events: [],
      changed: false,
      direction,
      index,
    };
  }

  const grid = state.grid.map((candidate, candidateIndex) =>
    candidateIndex === index
      ? {
          ...candidate,
          rotation: ((candidate.rotation + direction + 4) % 4) as Rotation,
        }
      : candidate
  );

  return {
    state: {
      ...state,
      grid: recomputeEnergized(grid, rows, cols),
      moves: state.moves + 1,
    },
    events: [],
    changed: true,
    direction,
    index,
  };
}

export function getNextVisualSteps(
  currentSteps: number,
  direction: RotationDirection
): number {
  return currentSteps + direction;
}

export function getActivePacketCount(state: SimState): number {
  return state.packets.filter((packet) => packet.status === `moving`).length;
}

export function hasPacketCapacity(
  state: SimState,
  config: LevelConfig
): boolean {
  return getActivePacketCount(state) < config.buffer;
}

export function getPacketPosition(packet: Packet): PacketPosition {
  const centerX = packet.col + 0.5;
  const centerY = packet.row + 0.5;

  if (packet.entry === null) {
    const exit = DIR_VECTOR[packet.exit ?? `E`];
    return {
      x: centerX + exit.col * 0.5 * packet.progress,
      y: centerY + exit.row * 0.5 * packet.progress,
    };
  }

  const entryVector = DIR_VECTOR[packet.entry];
  const exitVector = DIR_VECTOR[packet.exit ?? packet.entry];

  if (packet.progress <= 0.5) {
    const mix = packet.progress * 2;
    return {
      x: centerX + entryVector.col * 0.5 * (1 - mix),
      y: centerY + entryVector.row * 0.5 * (1 - mix),
    };
  }

  const mix = (packet.progress - 0.5) * 2;
  return {
    x: centerX + exitVector.col * 0.5 * mix,
    y: centerY + exitVector.row * 0.5 * mix,
  };
}
