'use client';

import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import SectionTitle from '@/components/SectionTitle';
import {
  CONNECT4_COLUMNS,
  CONNECT4_MOVE_ORDER,
  CONNECT4_ROWS,
  createEmptyBoard,
  dropDisc,
  findBestMoveInWorker,
  getLandingRow,
  getWinningLine,
  isBoardFull,
  type Board,
  type MoveResult,
  type Player,
  type SearchTelemetry,
  type WinningLine,
} from './connect4Engine';
import styles from './Connect4Section.module.scss';

interface Props {
  className?: string;
}

type SearchKind = `ai` | `hint`;
type SearchState = SearchKind | null;

interface LastMove {
  row: number;
  col: number;
  player: Player;
  id: number;
}

interface ActiveHint {
  col: number;
  row: number;
}

interface DiscAnimationStyle extends CSSProperties {
  '--drop-distance': string;
}

const HUMAN_PLAYER: Player = 1;
const AI_PLAYER: Player = 2;
const DEFAULT_DEPTH = 4;

const Connect4Section = ({ className }: Props): React.ReactElement => {
  const [board, setBoard] = useState<Board>(createEmptyBoard);
  const [turn, setTurn] = useState<Player>(HUMAN_PLAYER);
  const [firstPlayer, setFirstPlayer] = useState<Player>(HUMAN_PLAYER);
  const [depth, setDepth] = useState(DEFAULT_DEPTH);
  const [winningLine, setWinningLine] = useState<WinningLine | null>(null);
  const [isDraw, setIsDraw] = useState(false);
  const [lastMove, setLastMove] = useState<LastMove | null>(null);
  const [hoveredColumn, setHoveredColumn] = useState<number | null>(null);
  const [activeHint, setActiveHint] = useState<ActiveHint | null>(null);
  const [analysis, setAnalysis] = useState<SearchTelemetry | null>(null);
  const [searchState, setSearchState] = useState<SearchState>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const activeSearchRef = useRef<AbortController | null>(null);
  const moveIdRef = useRef(0);
  const depthInputId = useId();
  const keyboardHelpId = useId();

  const isGameOver = winningLine !== null || isDraw;
  const isSearching = searchState !== null;
  const isHumanTurn = turn === HUMAN_PLAYER;
  const isBoardLocked = isGameOver || !isHumanTurn || searchState !== null;
  const winningCoordinates = useMemo(
    () =>
      new Set(
        winningLine?.coordinates.map(({ row, col }) => `${row}:${col}`) ?? []
      ),
    [winningLine]
  );
  const hoverLandingRow =
    hoveredColumn === null ? null : getLandingRow(board, hoveredColumn);
  const difficultyLabel = getDifficultyLabel(depth);

  const cancelActiveSearch = useCallback(() => {
    activeSearchRef.current?.abort();
    activeSearchRef.current = null;
  }, []);

  const commitMove = useCallback((move: MoveResult) => {
    const nextWinningLine = getWinningLine(move.board);
    const nextIsDraw = nextWinningLine === null && isBoardFull(move.board);

    moveIdRef.current += 1;
    setBoard(move.board);
    setLastMove({
      row: move.row,
      col: move.col,
      player: move.player,
      id: moveIdRef.current,
    });
    setHoveredColumn(null);

    if (nextWinningLine !== null) {
      setWinningLine(nextWinningLine);
      setIsDraw(false);
      return;
    }

    if (nextIsDraw) {
      setIsDraw(true);
      return;
    }

    setTurn(move.player === HUMAN_PLAYER ? AI_PLAYER : HUMAN_PLAYER);
  }, []);

  const playHumanMove = useCallback(
    (col: number) => {
      if (isBoardLocked) {
        return;
      }

      const move = dropDisc(board, col, HUMAN_PLAYER);

      if (move === null) {
        return;
      }

      setActiveHint(null);
      setAnalysis(null);
      setSearchError(null);
      commitMove(move);
    },
    [board, commitMove, isBoardLocked]
  );

  const requestHint = useCallback(async () => {
    if (
      isGameOver ||
      !isHumanTurn ||
      isSearching ||
      getAvailableColumn(board) === null
    ) {
      return;
    }

    const controller = new AbortController();
    const hintDepth = depth;

    cancelActiveSearch();
    activeSearchRef.current = controller;
    setSearchState(`hint`);
    setSearchError(null);

    try {
      const telemetry = await findBestMoveInWorker(
        board,
        hintDepth,
        HUMAN_PLAYER,
        controller.signal
      );

      if (controller.signal.aborted) {
        return;
      }

      const row = getLandingRow(board, telemetry.bestCol);

      if (telemetry.bestCol < 0 || row === null) {
        throw new Error(`No valid hint column was found.`);
      }

      setAnalysis(telemetry);
      setActiveHint({ col: telemetry.bestCol, row });
    } catch (error) {
      if (!isAbortError(error)) {
        console.error(`Connect 4 hint search failed.`, error);
        setSearchError(`We could not find a hint. Please try again.`);
      }
    } finally {
      if (activeSearchRef.current === controller) {
        activeSearchRef.current = null;
        setSearchState(null);
      }
    }
  }, [board, cancelActiveSearch, depth, isGameOver, isHumanTurn, isSearching]);

  useEffect(() => {
    if (turn !== AI_PLAYER || isGameOver) {
      return;
    }

    const controller = new AbortController();
    const searchDepth = depth;

    cancelActiveSearch();
    activeSearchRef.current = controller;
    setSearchState(`ai`);
    setSearchError(null);

    void findBestMoveInWorker(board, searchDepth, AI_PLAYER, controller.signal)
      .then((telemetry) => {
        if (controller.signal.aborted) {
          return;
        }

        const move = dropDisc(board, telemetry.bestCol, AI_PLAYER);

        if (move === null) {
          throw new Error(`The AI selected an unavailable column.`);
        }

        setAnalysis(telemetry);
        commitMove(move);
      })
      .catch((error: unknown) => {
        if (!isAbortError(error)) {
          console.error(`Connect 4 AI search failed.`, error);
          setSearchError(
            `The AI could not finish its move. Reset the board and try again.`
          );
        }
      })
      .finally(() => {
        if (activeSearchRef.current === controller) {
          activeSearchRef.current = null;
          setSearchState(null);
        }
      });

    return () => {
      controller.abort();

      if (activeSearchRef.current === controller) {
        activeSearchRef.current = null;
      }
    };
  }, [board, cancelActiveSearch, commitMove, depth, isGameOver, turn]);

  useEffect(() => cancelActiveSearch, [cancelActiveSearch]);

  const resetBoard = useCallback(
    (nextFirstPlayer: Player = firstPlayer) => {
      cancelActiveSearch();
      setBoard(createEmptyBoard());
      setTurn(nextFirstPlayer);
      setWinningLine(null);
      setIsDraw(false);
      setLastMove(null);
      setHoveredColumn(null);
      setActiveHint(null);
      setAnalysis(null);
      setSearchState(null);
      setSearchError(null);
    },
    [cancelActiveSearch, firstPlayer]
  );

  const selectFirstPlayer = (nextFirstPlayer: Player) => {
    setFirstPlayer(nextFirstPlayer);
    resetBoard(nextFirstPlayer);
  };

  const handleKeyboardPlay = (event: ReactKeyboardEvent<HTMLElement>) => {
    const target = event.target;

    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (target instanceof HTMLElement &&
        [`INPUT`, `SELECT`, `TEXTAREA`].includes(target.tagName))
    ) {
      return;
    }

    if (/^[1-7]$/.test(event.key)) {
      event.preventDefault();
      playHumanMove(Number(event.key) - 1);
      return;
    }

    if (event.key.toLowerCase() === `h`) {
      event.preventDefault();
      void requestHint();
    }
  };

  const gameMessage = getGameMessage({
    winningLine,
    isDraw,
    searchState,
    turn,
    searchError,
  });
  const telemetry = analysis;

  return (
    <section
      className={`${className ?? ``} ${styles.section}`}
      aria-label='Adaptive Connect 4'
      aria-describedby={keyboardHelpId}
      onKeyDown={handleKeyboardPlay}
      tabIndex={0}
    >
      <SectionTitle title='Adaptive Connect 4' />
      <div className={styles.game}>
        <div className={styles.intro}>
          <div>
            <p className={styles.eyebrow}>Smart Connect 4</p>
            <p>
              Play against an opponent that plans ahead, or ask for a suggested
              move.
            </p>
          </div>
          <div className={styles[`game-status`]}>
            <div
              className={styles[`turn-badge`]}
              data-player={turn}
              data-state={
                searchError ? `error` : isGameOver ? `complete` : `active`
              }
              aria-live='polite'
            >
              <span className={styles[`turn-dot`]} aria-hidden='true' />
              <strong>{gameMessage}</strong>
            </div>
            {telemetry?.forcedOutcome && !isGameOver && (
              <p
                className={styles[`forced-outcome`]}
                role='status'
                aria-live='polite'
                data-tone={getForcedOutcomeTone(telemetry)}
              >
                <span aria-hidden='true'>!</span>
                {formatForcedOutcome(telemetry)}
              </p>
            )}
          </div>
        </div>

        <div className={styles.toolbar}>
          <fieldset className={styles.setting} disabled={isSearching}>
            <legend>AI skill</legend>
            <div className={styles[`range-header`]}>
              <label htmlFor={depthInputId}>
                <strong>{depth}</strong>
                <span>/ 7</span>
              </label>
              <span className={styles[`difficulty-badge`]}>
                {difficultyLabel}
              </span>
            </div>
            <input
              id={depthInputId}
              className={styles.range}
              type='range'
              min='1'
              max='7'
              step='1'
              value={depth}
              aria-label='AI skill'
              aria-valuetext={`${depth} of 7, ${difficultyLabel}`}
              onChange={(event) => {
                setDepth(Number(event.target.value));
                setActiveHint(null);
              }}
            />
            <div className={styles[`range-scale`]} aria-hidden='true'>
              <span>1 Easy</span>
              <span>7 Expert</span>
            </div>
          </fieldset>

          <fieldset className={styles.setting}>
            <legend>Starting turn</legend>
            <div className={styles[`segmented-control`]}>
              <button
                type='button'
                aria-pressed={firstPlayer === HUMAN_PLAYER}
                data-active={firstPlayer === HUMAN_PLAYER ? `true` : `false`}
                onClick={() => selectFirstPlayer(HUMAN_PLAYER)}
              >
                You Go First
              </button>
              <button
                type='button'
                aria-pressed={firstPlayer === AI_PLAYER}
                data-active={firstPlayer === AI_PLAYER ? `true` : `false`}
                onClick={() => selectFirstPlayer(AI_PLAYER)}
              >
                AI Goes First
              </button>
            </div>
          </fieldset>
        </div>

        {searchError && (
          <p className={styles.error} role='alert'>
            {searchError}
          </p>
        )}

        <div className={styles.workspace}>
          <div className={styles[`play-area`]}>
            <div className={styles[`board-shell`]}>
              <div
                className={styles.board}
                role='group'
                aria-label='Game board'
              >
                {getColumnNumbers().map((col) => (
                  <BoardColumn
                    key={col}
                    board={board}
                    col={col}
                    isHinted={activeHint?.col === col}
                    hintRow={activeHint?.col === col ? activeHint.row : null}
                    hoverRow={hoveredColumn === col ? hoverLandingRow : null}
                    disabled={
                      isBoardLocked || getLandingRow(board, col) === null
                    }
                    lastMove={lastMove}
                    winningCoordinates={winningCoordinates}
                    onHover={() => setHoveredColumn(col)}
                    onLeave={() => setHoveredColumn(null)}
                    onSelect={() => playHumanMove(col)}
                  />
                ))}
              </div>
            </div>

            <div className={styles[`board-footer`]}>
              <p id={keyboardHelpId} className={styles[`keyboard-help`]}>
                Press <kbd>1</kbd>-<kbd>7</kbd> to drop a disc and <kbd>H</kbd>{' '}
                for a hint.
              </p>
              <div className={styles[`game-actions`]}>
                <button
                  className={styles[`hint-button`]}
                  type='button'
                  disabled={!isHumanTurn || isGameOver || isSearching}
                  onClick={() => void requestHint()}
                >
                  <span aria-hidden='true'>✦</span>
                  {searchState === `hint`
                    ? `Finding a hint…`
                    : `Suggest a move`}
                </button>
                <button
                  className={styles[`reset-button`]}
                  data-cta={isGameOver ? `primary` : `secondary`}
                  type='button'
                  onClick={() => resetBoard()}
                >
                  {isGameOver ? `Play Again` : `Reset Board`}
                </button>
              </div>
              <div className={styles.legend} aria-label='Disc colors'>
                <span>
                  <i data-player={HUMAN_PLAYER} aria-hidden='true' />
                  You
                </span>
                <span>
                  <i data-player={AI_PLAYER} aria-hidden='true' />
                  AI
                </span>
              </div>
            </div>
          </div>
        </div>

        <details className={styles[`how-to-play`]}>
          <summary>How to play</summary>
          <div className={styles[`how-to-play-content`]}>
            <ol>
              <li>
                <strong>Drop a disc.</strong> Choose an open column by clicking
                it or pressing 1-7. Your blue disc falls into the lowest open
                slot.
              </li>
              <li>
                <strong>Connect four.</strong> Build a horizontal, vertical, or
                diagonal line of four before the red AI does.
              </li>
              <li>
                <strong>Ask for help.</strong> Use Suggest a move or press H.
                The yellow pulse marks a suggested column and landing slot
                without playing the move for you.
              </li>
              <li>
                <strong>Choose the difficulty.</strong> Higher levels make the
                AI think farther ahead. If it finds a forced win or loss, a
                short message appears next to the turn status.
              </li>
            </ol>
            <p>
              Choosing who goes first resets the board. Reset Board during a
              game, or Play Again after it ends, starts a fresh game with the
              selected player going first.
            </p>
          </div>
        </details>
      </div>
    </section>
  );
};

function BoardColumn({
  board,
  col,
  isHinted,
  hintRow,
  hoverRow,
  disabled,
  lastMove,
  winningCoordinates,
  onHover,
  onLeave,
  onSelect,
}: {
  board: Board;
  col: number;
  isHinted: boolean;
  hintRow: number | null;
  hoverRow: number | null;
  disabled: boolean;
  lastMove: LastMove | null;
  winningCoordinates: ReadonlySet<string>;
  onHover: () => void;
  onLeave: () => void;
  onSelect: () => void;
}) {
  const openRow = getLandingRow(board, col);
  const columnStatus =
    openRow === null ? `full` : `open, next disc lands in row ${openRow + 1}`;

  return (
    <button
      className={styles[`board-column`]}
      type='button'
      disabled={disabled}
      data-hinted={isHinted ? `true` : `false`}
      aria-label={`Column ${col + 1}, ${columnStatus}`}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onFocus={onHover}
      onBlur={onLeave}
      onClick={onSelect}
    >
      {getRowNumbers().map((row) => {
        const cell = board[row][col];
        const coordinateKey = `${row}:${col}`;
        const isLastMove = lastMove?.row === row && lastMove.col === col;
        const isWinning = winningCoordinates.has(coordinateKey);
        const showHint = hintRow === row;
        const showGhost = hoverRow === row && cell === 0;
        const animationStyle: DiscAnimationStyle = {
          '--drop-distance': `-${Math.max(108, (row + 1) * 96)}%`,
        };

        return (
          <span
            className={styles.cell}
            data-winning={isWinning ? `true` : `false`}
            data-hint={showHint ? `true` : `false`}
            key={row}
            aria-hidden='true'
          >
            {cell !== 0 && (
              <span
                className={styles.disc}
                data-player={cell}
                data-new={isLastMove ? lastMove.id : undefined}
                style={animationStyle}
              />
            )}
            {cell === 0 && showGhost && (
              <span className={styles[`ghost-disc`]} />
            )}
            {cell === 0 && showHint && (
              <span className={styles[`hint-target`]} />
            )}
          </span>
        );
      })}
    </button>
  );
}

function getDifficultyLabel(depth: number): string {
  if (depth <= 2) {
    return `Easy`;
  }

  if (depth <= 4) {
    return `Balanced`;
  }

  if (depth === 5) {
    return `Hard`;
  }

  return `Expert`;
}

function getAvailableColumn(board: Board): number | null {
  return (
    CONNECT4_MOVE_ORDER.find((col) => getLandingRow(board, col) !== null) ??
    null
  );
}

function getColumnNumbers(): number[] {
  return Array.from({ length: CONNECT4_COLUMNS }, (_, col) => col);
}

function getRowNumbers(): number[] {
  return Array.from({ length: CONNECT4_ROWS }, (_, row) => row);
}

function formatForcedOutcome(telemetry: SearchTelemetry): string {
  const subject = telemetry.perspective === HUMAN_PLAYER ? `You` : `The AI`;

  if (telemetry.forcedOutcome === `A loss is unavoidable`) {
    return `${subject} cannot avoid a loss.`;
  }

  const winMatch = /^A win is certain in (\d+) (move|moves)$/.exec(
    telemetry.forcedOutcome ?? ``
  );

  if (winMatch !== null) {
    return `${subject} can force a win in ${winMatch[1]} ${winMatch[2]}.`;
  }

  return telemetry.forcedOutcome ?? ``;
}

function getForcedOutcomeTone(
  telemetry: SearchTelemetry
): `positive` | `negative` {
  const isWin = telemetry.forcedOutcome?.startsWith(`A win`) ?? false;
  const isPositive =
    (isWin && telemetry.perspective === HUMAN_PLAYER) ||
    (!isWin && telemetry.perspective === AI_PLAYER);

  return isPositive ? `positive` : `negative`;
}

function getGameMessage({
  winningLine,
  isDraw,
  searchState,
  turn,
  searchError,
}: {
  winningLine: WinningLine | null;
  isDraw: boolean;
  searchState: SearchState;
  turn: Player;
  searchError: string | null;
}): string {
  if (searchError !== null) {
    return `Thinking interrupted`;
  }

  if (winningLine?.player === HUMAN_PLAYER) {
    return `You connected four!`;
  }

  if (winningLine?.player === AI_PLAYER) {
    return `AI connected four`;
  }

  if (isDraw) {
    return `Board full — draw`;
  }

  if (searchState === `ai`) {
    return `AI is thinking…`;
  }

  if (searchState === `hint`) {
    return `Finding a hint…`;
  }

  return turn === HUMAN_PLAYER ? `Your turn` : `AI turn`;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === `object` &&
    error !== null &&
    `name` in error &&
    error.name === `AbortError`
  );
}

export default Connect4Section;
