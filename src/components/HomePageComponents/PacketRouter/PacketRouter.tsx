'use client';

import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import SectionTitle from '@/components/SectionTitle';
import {
  DIRECTIONS,
  PORT_MASK,
  TIER_ORDER,
  type GridCell,
  type PacketRouterPreferences,
  type Phase,
  type SimState,
  type SimulationEvent,
  type Tier,
  type TileKind,
} from './types';
import {
  createSimulationState,
  emitPacket,
  getActivePacketCount,
  getNextVisualSteps,
  getPacketPosition,
  getTilePorts,
  hasPacketCapacity,
  rotateGridCell,
  startSimulation,
  tickSimulation,
} from './engine';
import { generateLevel } from './generator';
import { hashString } from './prng';
import {
  PREVIEW_SEED,
  createDefaultPreferences,
  getDailySeed,
  loadPreferences,
  refreshExpiredDailySeed,
  savePreferences,
  type StorageLike,
} from './storage';
import styles from './PacketRouter.module.css';

interface Props {
  className?: string;
}

interface GameView {
  phase: Phase;
  grid: GridCell[];
  emitted: number;
  delivered: number;
  dropped: number;
  moves: number;
  activePackets: number;
}

interface TileStyle extends CSSProperties {
  '--steps': number;
}

interface BoardStyle extends CSSProperties {
  '--columns': number;
}

const PREVIEW_LEVEL = generateLevel(PREVIEW_SEED, `T1`);
const PREVIEW_SIMULATION = createSimulationState(
  PREVIEW_LEVEL.grid,
  PREVIEW_LEVEL.config.rows,
  PREVIEW_LEVEL.config.cols
);

export default function PacketRouter({ className }: Props): React.ReactElement {
  const [level, setLevel] = useState(PREVIEW_LEVEL);
  const [gameView, setGameView] = useState<GameView>(() =>
    createGameView(PREVIEW_SIMULATION)
  );
  const [manualPaused, setManualPaused] = useState(false);
  const [sectionVisible, setSectionVisible] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(true);
  const [announcement, setAnnouncement] = useState(`Packet Router is ready.`);
  const sectionRef = useRef<HTMLElement>(null);
  const packetLayerRef = useRef<SVGGElement>(null);
  const tileRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const packetNodesRef = useRef(new Map<number, SVGCircleElement>());
  const storageRef = useRef<StorageLike | null>(null);
  const simulationRef = useRef<SimState>(PREVIEW_SIMULATION);
  const levelRef = useRef(PREVIEW_LEVEL);
  const preferencesRef = useRef<PacketRouterPreferences>(
    createDefaultPreferences()
  );
  const visualStepsRef = useRef<number[]>(
    PREVIEW_LEVEL.grid.map((cell) => cell.rotation)
  );
  const emitElapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const newSeedCounterRef = useRef(0);
  const instructionsId = useId();
  const statusId = useId();

  const clearPacketLayer = useCallback(() => {
    for (const node of packetNodesRef.current.values()) {
      node.remove();
    }

    packetNodesRef.current.clear();
  }, []);

  const syncPacketLayer = useCallback((state: SimState) => {
    const layer = packetLayerRef.current;

    if (layer === null) {
      return;
    }

    const movingPackets = state.packets.filter(
      (packet) => packet.status === `moving`
    );
    const activeIds = new Set(movingPackets.map((packet) => packet.id));

    for (const [packetId, node] of packetNodesRef.current) {
      if (!activeIds.has(packetId)) {
        node.remove();
        packetNodesRef.current.delete(packetId);
      }
    }

    for (const packet of movingPackets) {
      let node = packetNodesRef.current.get(packet.id);

      if (node === undefined) {
        node = document.createElementNS(`http://www.w3.org/2000/svg`, `circle`);
        node.setAttribute(`class`, styles.packet);
        node.setAttribute(`cx`, `0`);
        node.setAttribute(`cy`, `0`);
        node.setAttribute(`r`, `0.13`);
        node.dataset.packetId = String(packet.id);
        layer.append(node);
        packetNodesRef.current.set(packet.id, node);
      }

      const position = getPacketPosition(packet);
      node.setAttribute(
        `transform`,
        `translate(${position.x.toFixed(4)} ${position.y.toFixed(4)})`
      );
    }
  }, []);

  const publishSimulation = useCallback((state: SimState) => {
    simulationRef.current = state;
    setGameView(createGameView(state));
  }, []);

  const installLevel = useCallback(
    (nextLevel: ReturnType<typeof generateLevel>, message?: string) => {
      const nextSimulation = createSimulationState(
        nextLevel.grid,
        nextLevel.config.rows,
        nextLevel.config.cols
      );
      emitElapsedRef.current = 0;
      lastFrameRef.current = null;
      visualStepsRef.current = nextLevel.grid.map((cell) => cell.rotation);
      levelRef.current = nextLevel;
      simulationRef.current = nextSimulation;
      clearPacketLayer();
      setLevel(nextLevel);
      setManualPaused(false);
      setGameView(createGameView(nextSimulation));

      if (message !== undefined) {
        setAnnouncement(message);
      }

      return nextSimulation;
    },
    [clearPacketLayer]
  );

  const processSimulationEvents = useCallback(
    (events: readonly SimulationEvent[], state: SimState) => {
      const won = events.some((event) => event.type === `won`);
      const overflow = events.some((event) => event.type === `overflow`);
      const deliveries = events.filter(
        (event) => event.type === `delivered`
      ).length;
      const drops = events.filter((event) => event.type === `dropped`).length;
      const emitted = events.some((event) => event.type === `emitted`);

      if (won) {
        setAnnouncement(
          `Router complete. Delivered ${state.delivered} of ${levelRef.current.config.target} packets in ${state.moves} moves.`
        );
      } else if (overflow) {
        setAnnouncement(
          `Buffer overflow. Reset the route or create a new seed to try again.`
        );
      } else if (deliveries > 0) {
        setAnnouncement(
          `Packet delivered. ${state.delivered} of ${levelRef.current.config.target} delivered.`
        );
      } else if (drops > 0) {
        setAnnouncement(
          `Packet dropped. ${state.dropped} dropped so far. Check the open connection.`
        );
      } else if (
        emitted &&
        getActivePacketCount(state) >= levelRef.current.config.buffer
      ) {
        setAnnouncement(
          `Buffer full. The next packet is waiting for an open slot.`
        );
      }
    },
    []
  );

  useEffect(() => {
    let storage: StorageLike | null = null;

    try {
      storage = window.localStorage;
    } catch (error: unknown) {
      console.warn(
        `Packet Router cannot access browser storage; its seed will remain in memory.`,
        error
      );
    }

    storageRef.current = storage;
    const dailySeed = getDailySeed(new Date());
    const storedPreferences = loadPreferences(storage, dailySeed);
    const restoredPreferences = refreshExpiredDailySeed(
      storedPreferences,
      dailySeed
    );
    preferencesRef.current = restoredPreferences;
    savePreferences(storage, restoredPreferences);
    installLevel(
      generateLevel(restoredPreferences.seed, `T1`),
      `Packet Router restored its saved seed.`
    );
  }, [installLevel]);

  useEffect(() => {
    const section = sectionRef.current;

    if (section === null || !(`IntersectionObserver` in window)) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];

        if (entry !== undefined) {
          setSectionVisible(entry.intersectionRatio >= 0.15);
        }
      },
      { threshold: [0, 0.15, 0.5, 1] }
    );
    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const updateVisibility = () => {
      setDocumentVisible(document.visibilityState === `visible`);
      lastFrameRef.current = null;
    };
    updateVisibility();
    document.addEventListener(`visibilitychange`, updateVisibility);

    return () =>
      document.removeEventListener(`visibilitychange`, updateVisibility);
  }, []);

  const shouldAnimate =
    gameView.phase === `running` &&
    !manualPaused &&
    sectionVisible &&
    documentVisible;

  useEffect(() => {
    if (!shouldAnimate) {
      lastFrameRef.current = null;
      return;
    }

    let frameId = 0;
    let active = true;

    const frame = (timestamp: number) => {
      if (!active) {
        return;
      }

      const previousTimestamp = lastFrameRef.current;
      lastFrameRef.current = timestamp;

      if (previousTimestamp === null) {
        syncPacketLayer(simulationRef.current);
        frameId = requestAnimationFrame(frame);
        return;
      }

      const elapsedSeconds = Math.min(
        Math.max((timestamp - previousTimestamp) / 1000, 0),
        0.05
      );
      const previousState = simulationRef.current;
      const tickResult = tickSimulation(
        previousState,
        elapsedSeconds,
        levelRef.current.config
      );
      let nextState = tickResult.state;
      let events = [...tickResult.events];
      emitElapsedRef.current = Math.min(
        emitElapsedRef.current + elapsedSeconds * 1000,
        levelRef.current.config.emitIntervalMs
      );

      if (
        nextState.phase === `running` &&
        emitElapsedRef.current >= levelRef.current.config.emitIntervalMs &&
        hasPacketCapacity(nextState, levelRef.current.config)
      ) {
        emitElapsedRef.current = 0;
        const emission = emitPacket(nextState, levelRef.current.config);
        nextState = emission.state;
        events = [...events, ...emission.events];
      }

      simulationRef.current = nextState;
      syncPacketLayer(nextState);

      if (events.length > 0) {
        publishSimulation(nextState);
        processSimulationEvents(events, nextState);
      }

      if (nextState.phase === `running`) {
        frameId = requestAnimationFrame(frame);
      }
    };

    frameId = requestAnimationFrame(frame);

    return () => {
      active = false;
      cancelAnimationFrame(frameId);
      lastFrameRef.current = null;
    };
  }, [
    processSimulationEvents,
    publishSimulation,
    shouldAnimate,
    syncPacketLayer,
  ]);

  const rotateTile = useCallback(
    (index: number, direction: -1 | 1) => {
      if (
        simulationRef.current.phase === `won` ||
        simulationRef.current.phase === `overflow`
      ) {
        return;
      }

      const result = rotateGridCell(
        simulationRef.current,
        index,
        direction,
        levelRef.current.config.rows,
        levelRef.current.config.cols
      );

      if (!result.changed) {
        return;
      }

      visualStepsRef.current[index] = getNextVisualSteps(
        visualStepsRef.current[index] ?? 0,
        direction
      );
      publishSimulation(result.state);
    },
    [publishSimulation]
  );

  const resetBoard = useCallback(() => {
    installLevel(
      generateLevel(levelRef.current.seed, levelRef.current.tier),
      `Board reset with the same seed.`
    );
  }, [installLevel]);

  const beginRun = useCallback(
    (initialState = simulationRef.current) => {
      const runningState = startSimulation(initialState);
      const emission = emitPacket(runningState, levelRef.current.config);
      simulationRef.current = emission.state;
      emitElapsedRef.current = 0;
      lastFrameRef.current = null;
      setManualPaused(false);
      publishSimulation(emission.state);
      syncPacketLayer(emission.state);
      processSimulationEvents(emission.events, emission.state);
      setAnnouncement(`Router started. Rotate conduits to complete the route.`);
    },
    [processSimulationEvents, publishSimulation, syncPacketLayer]
  );

  const startOrReplay = useCallback(() => {
    if (simulationRef.current.phase === `idle`) {
      beginRun();
      return;
    }

    const resetState = installLevel(
      generateLevel(levelRef.current.seed, levelRef.current.tier)
    );
    beginRun(resetState);
  }, [beginRun, installLevel]);

  const togglePause = useCallback(() => {
    if (simulationRef.current.phase !== `running`) {
      return;
    }

    const nextPaused = !manualPaused;
    lastFrameRef.current = null;
    setManualPaused(nextPaused);
    setAnnouncement(nextPaused ? `Router paused.` : `Router resumed.`);
  }, [manualPaused]);

  const selectTier = useCallback(
    (tier: Tier) => {
      installLevel(
        generateLevel(levelRef.current.seed, tier),
        `${tier} selected.`
      );
    },
    [installLevel]
  );

  const createNewSeed = useCallback(() => {
    newSeedCounterRef.current += 1;
    const seed = `seed-${Date.now().toString(36)}-${hashString(
      `${levelRef.current.seed}:${newSeedCounterRef.current}`
    ).toString(36)}`;
    const nextPreferences = { ...preferencesRef.current, seed };
    preferencesRef.current = nextPreferences;
    savePreferences(storageRef.current, nextPreferences);
    installLevel(
      generateLevel(seed, levelRef.current.tier),
      `A new Packet Router seed is ready.`
    );
  }, [installLevel]);

  const handleTileKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const row = Math.floor(index / level.config.cols);
    const col = index % level.config.cols;
    let nextRow = row;
    let nextCol = col;

    switch (event.key) {
      case `ArrowUp`:
        nextRow = Math.max(0, row - 1);
        break;
      case `ArrowRight`:
        nextCol = Math.min(level.config.cols - 1, col + 1);
        break;
      case `ArrowDown`:
        nextRow = Math.min(level.config.rows - 1, row + 1);
        break;
      case `ArrowLeft`:
        nextCol = Math.max(0, col - 1);
        break;
      default:
        if (event.key.toLowerCase() === `r`) {
          event.preventDefault();
          rotateTile(index, 1);
        }
        return;
    }

    event.preventDefault();
    tileRefs.current[nextRow * level.config.cols + nextCol]?.focus();
  };

  const phaseLabel =
    gameView.phase === `running`
      ? manualPaused
        ? `Paused`
        : gameView.activePackets >= level.config.buffer
          ? `Buffer full`
          : `Routing`
      : gameView.phase === `won`
        ? `Complete`
        : gameView.phase === `overflow`
          ? `Overflow`
          : `Ready`;
  const boardStyle: BoardStyle = { '--columns': level.config.cols };

  return (
    <section
      className={`${className ?? ``} ${styles.section}`}
      aria-label='Packet Router'
      ref={sectionRef}
    >
      <SectionTitle title='Packet Router' />
      <div className={styles.game}>
        <div className={styles.toolbar}>
          <fieldset className={styles.tiers}>
            <legend>Network tier</legend>
            <div className={styles[`tier-buttons`]}>
              {TIER_ORDER.map((tier) => (
                <button
                  className={styles[`tier-button`]}
                  data-active={level.tier === tier ? `true` : `false`}
                  type='button'
                  key={tier}
                  aria-pressed={level.tier === tier}
                  aria-label={`${tier}${
                    level.tier === tier ? `, selected` : ``
                  }`}
                  onClick={() => selectTier(tier)}
                >
                  <span className={styles[`tier-name`]}>{tier}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <div className={styles.status} id={statusId}>
            <span
              className={styles[`status-dot`]}
              data-phase={gameView.phase}
              aria-hidden='true'
            />
            <strong>{phaseLabel}</strong>
            {!sectionVisible && gameView.phase === `running` && (
              <span>Paused off screen</span>
            )}
          </div>
        </div>

        <div className={styles.hud} aria-label='Game status'>
          <div className={`${styles.metric} ${styles[`seed-metric`]}`}>
            <span>Seed</span>
            <strong title={level.seed}>{level.seed}</strong>
          </div>
          <div className={styles.metric}>
            <span>Buffer</span>
            <div
              className={styles.gauge}
              role='meter'
              aria-label={`${gameView.activePackets} of ${level.config.buffer} packet slots active`}
              aria-valuemin={0}
              aria-valuemax={level.config.buffer}
              aria-valuenow={gameView.activePackets}
            >
              {Array.from({ length: level.config.buffer }, (_, index) => (
                <i
                  key={index}
                  data-active={
                    index < gameView.activePackets ? `true` : `false`
                  }
                />
              ))}
            </div>
          </div>
          <div className={styles.metric}>
            <span>Delivered</span>
            <strong>
              {gameView.delivered} / {level.config.target}
            </strong>
          </div>
          <div className={styles.metric}>
            <span>Dropped</span>
            <strong>{gameView.dropped}</strong>
          </div>
          <div className={styles.metric}>
            <span>Moves</span>
            <strong>{gameView.moves}</strong>
          </div>
        </div>

        <div className={styles[`board-region`]}>
          <div className={styles[`board-shell`]}>
            <div
              className={styles.board}
              style={boardStyle}
              role='group'
              aria-label={`${level.config.rows} by ${level.config.cols} packet routing board`}
              aria-describedby={`${instructionsId} ${statusId}`}
            >
              {gameView.grid.map((cell, index) => {
                const tileStyle: TileStyle = {
                  '--steps': visualStepsRef.current[index] ?? cell.rotation,
                };
                const locked = cell.locked || cell.kind === `block`;

                return (
                  <button
                    className={styles.tile}
                    data-kind={cell.kind}
                    data-energized={cell.energized ? `true` : `false`}
                    data-locked={cell.locked ? `true` : `false`}
                    data-rotation={cell.rotation}
                    data-steps={visualStepsRef.current[index] ?? cell.rotation}
                    data-row={cell.row}
                    data-col={cell.col}
                    type='button'
                    key={`${cell.row}:${cell.col}`}
                    ref={(node) => {
                      tileRefs.current[index] = node;
                    }}
                    aria-label={getTileLabel(cell)}
                    aria-disabled={locked}
                    onClick={() => rotateTile(index, 1)}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      rotateTile(index, -1);
                    }}
                    onKeyDown={(event) => handleTileKeyDown(event, index)}
                  >
                    <span
                      className={styles[`tile-graphic`]}
                      style={tileStyle}
                      aria-hidden='true'
                    >
                      <TileGraphic kind={cell.kind} />
                    </span>
                  </button>
                );
              })}
            </div>
            <svg
              className={styles[`packet-layer`]}
              viewBox={`0 0 ${level.config.cols} ${level.config.rows}`}
              preserveAspectRatio='none'
              aria-hidden='true'
            >
              <g ref={packetLayerRef} />
            </svg>

            {(gameView.phase === `idle` ||
              gameView.phase === `won` ||
              gameView.phase === `overflow`) && (
              <div className={styles.overlay} data-phase={gameView.phase}>
                <div className={styles[`overlay-card`]}>
                  <span>
                    {gameView.phase === `idle`
                      ? `Routing puzzle`
                      : gameView.phase === `won`
                        ? `Route complete`
                        : `Route interrupted`}
                  </span>
                  <strong>
                    {gameView.phase === `idle`
                      ? `Connect the network. Packets wait when the buffer is full.`
                      : gameView.phase === `won`
                        ? `${gameView.delivered} packets delivered in ${gameView.moves} moves.`
                        : `${gameView.dropped} packets dropped before delivery.`}
                  </strong>
                  <button type='button' onClick={startOrReplay}>
                    {gameView.phase === `idle` ? `Start Router` : `Route Again`}
                  </button>
                </div>
              </div>
            )}

            {manualPaused && gameView.phase === `running` && (
              <div className={styles[`pause-indicator`]}>Paused</div>
            )}
          </div>
        </div>

        <div className={styles.actions}>
          <button type='button' onClick={resetBoard}>
            Reset
          </button>
          <button
            type='button'
            disabled={gameView.phase !== `running`}
            onClick={togglePause}
          >
            {manualPaused ? `Resume` : `Pause`}
          </button>
          <button type='button' onClick={createNewSeed}>
            New Seed
          </button>
        </div>

        <div className={styles.instructions} id={instructionsId}>
          <p>
            Rotate each conduit to carry packets from the source to the sink.
            Every dropped packet is final; a full buffer pauses the next
            emission until a slot opens.
          </p>
          <p>
            Click, tap, or press <kbd>R</kbd> to rotate clockwise. Right-click
            for counterclockwise. Use arrow keys to move between tiles.
          </p>
        </div>

        <p
          className={styles[`live-region`]}
          aria-live='polite'
          aria-atomic='true'
        >
          {announcement}
        </p>
      </div>
    </section>
  );
}

function createGameView(state: SimState): GameView {
  return {
    phase: state.phase,
    grid: state.grid,
    emitted: state.emitted,
    delivered: state.delivered,
    dropped: state.dropped,
    moves: state.moves,
    activePackets: getActivePacketCount(state),
  };
}

function TileGraphic({ kind }: { kind: TileKind }): React.ReactElement {
  if (kind === `block`) {
    return (
      <svg viewBox='0 0 100 100' aria-hidden='true'>
        <path className={styles[`block-mark`]} d='M26 26L74 74M74 26L26 74' />
      </svg>
    );
  }

  return (
    <svg viewBox='0 0 100 100' aria-hidden='true'>
      <path className={styles.trace} d={getTilePath(kind)} />
      {kind === `source` && (
        <>
          <circle className={styles[`endpoint-ring`]} cx='49' cy='50' r='19' />
          <circle className={styles[`endpoint-core`]} cx='49' cy='50' r='8' />
        </>
      )}
      {kind === `sink` && (
        <>
          <rect
            className={styles[`endpoint-ring`]}
            x='31'
            y='31'
            width='38'
            height='38'
            rx='5'
          />
          <rect
            className={styles[`endpoint-core`]}
            x='43'
            y='43'
            width='14'
            height='14'
            rx='2'
          />
        </>
      )}
    </svg>
  );
}

function getTilePath(kind: Exclude<TileKind, `block`>): string {
  switch (kind) {
    case `source`:
      return `M49 50H100`;
    case `sink`:
      return `M0 50H49`;
    case `straight`:
      return `M50 0V100`;
    case `elbow`:
      return `M50 0V50H100`;
    case `tee`:
      return `M0 50H100M50 0V50`;
  }
}

function getTileLabel(cell: GridCell): string {
  const kindNames: Record<TileKind, string> = {
    source: `source`,
    sink: `sink`,
    straight: `straight conduit`,
    elbow: `elbow conduit`,
    tee: `tee conduit`,
    block: `blocked cell`,
  };
  const connectedPorts = DIRECTIONS.filter(
    (dir) => (getTilePorts(cell) & PORT_MASK[dir]) !== 0
  ).map((dir) => dir.toLowerCase());
  const connectivity =
    connectedPorts.length > 0 ? `, ports ${connectedPorts.join(`, `)}` : ``;
  const state =
    cell.kind === `block`
      ? `, cannot rotate`
      : cell.locked
        ? `, locked`
        : `, rotate clockwise on activation`;

  return `${kindNames[cell.kind]} at row ${cell.row + 1}, column ${
    cell.col + 1
  }${connectivity}, rotation ${cell.rotation * 90} degrees, ${
    cell.energized ? `energized` : `not energized`
  }${state}.`;
}
