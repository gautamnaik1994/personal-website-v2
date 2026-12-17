export const CONNECT4_ROWS = 6;
export const CONNECT4_COLUMNS = 7;
export const CONNECT4_MOVE_ORDER = [3, 2, 4, 1, 5, 0, 6] as const;

export type Player = 1 | 2;
export type Cell = 0 | Player;
export type Board = Cell[][];

export interface Coordinate {
  row: number;
  col: number;
}

export interface WinningLine {
  player: Player;
  coordinates: Coordinate[];
}

export interface MoveResult {
  board: Board;
  row: number;
  col: number;
  player: Player;
}

export interface SearchTelemetry {
  bestCol: number;
  nodesEvaluated: number;
  branchesPruned: number;
  computeTimeMs: number;
  forcedOutcome: string | null;
  perspective: Player;
}

const WIN_SCORE = 100000;

export function createEmptyBoard(): Board {
  return Array.from({ length: CONNECT4_ROWS }, () =>
    Array<Cell>(CONNECT4_COLUMNS).fill(0)
  );
}

export function getLandingRow(board: Board, col: number): number | null {
  if (!Number.isInteger(col) || col < 0 || col >= CONNECT4_COLUMNS) {
    return null;
  }

  for (let row = CONNECT4_ROWS - 1; row >= 0; row -= 1) {
    if (board[row]?.[col] === 0) {
      return row;
    }
  }

  return null;
}

export function dropDisc(
  board: Board,
  col: number,
  player: Player
): MoveResult | null {
  const row = getLandingRow(board, col);

  if (row === null) {
    return null;
  }

  const nextBoard = board.map((boardRow) => [...boardRow]);
  nextBoard[row][col] = player;

  return {
    board: nextBoard,
    row,
    col,
    player,
  };
}

export function isBoardFull(board: Board): boolean {
  return board.every((row) => row.every((cell) => cell !== 0));
}

export function getWinningLine(board: Board): WinningLine | null {
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ] as const;

  for (let row = 0; row < CONNECT4_ROWS; row += 1) {
    for (let col = 0; col < CONNECT4_COLUMNS; col += 1) {
      const player = board[row]?.[col] ?? 0;

      if (player === 0) {
        continue;
      }

      for (const [rowStep, colStep] of directions) {
        const endRow = row + rowStep * 3;
        const endCol = col + colStep * 3;

        if (
          endRow < 0 ||
          endRow >= CONNECT4_ROWS ||
          endCol < 0 ||
          endCol >= CONNECT4_COLUMNS
        ) {
          continue;
        }

        const coordinates: Coordinate[] = [];
        let matches = true;

        for (let offset = 0; offset < 4; offset += 1) {
          const nextRow = row + rowStep * offset;
          const nextCol = col + colStep * offset;

          if (board[nextRow]?.[nextCol] !== player) {
            matches = false;
            break;
          }

          coordinates.push({ row: nextRow, col: nextCol });
        }

        if (matches) {
          return { player, coordinates };
        }
      }
    }
  }

  return null;
}

export function findBestMove(
  board: Board,
  depth: number,
  forPlayer: Player
): SearchTelemetry {
  const rows = 6;
  const columns = 7;
  const terminalScore = 100000;
  const moveOrder = [3, 2, 4, 1, 5, 0, 6] as const;
  const searchDepth = Number.isFinite(depth)
    ? Math.max(0, Math.floor(depth))
    : 0;
  const rootPlayer = forPlayer;
  const startedAt = performance.now();
  let nodesEvaluated = 0;
  let branchesPruned = 0;

  if (rootPlayer !== 1 && rootPlayer !== 2) {
    throw new TypeError(`forPlayer must be either 1 or 2.`);
  }

  if (
    board.length !== rows ||
    board.some(
      (boardRow) =>
        boardRow.length !== columns ||
        boardRow.some((cell) => cell !== 0 && cell !== 1 && cell !== 2)
    )
  ) {
    throw new TypeError(
      `Board must be a 6 by 7 grid containing only 0, 1, or 2.`
    );
  }

  const searchBoard = board.map((boardRow) => [...boardRow]);

  const landingRow = (currentBoard: Board, col: number): number | null => {
    for (let row = rows - 1; row >= 0; row -= 1) {
      if (currentBoard[row][col] === 0) {
        return row;
      }
    }

    return null;
  };

  const winner = (currentBoard: Board): Player | null => {
    const directions = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ] as const;

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        const player = currentBoard[row][col];

        if (player === 0) {
          continue;
        }

        for (const [rowStep, colStep] of directions) {
          const endRow = row + rowStep * 3;
          const endCol = col + colStep * 3;

          if (endRow < 0 || endRow >= rows || endCol < 0 || endCol >= columns) {
            continue;
          }

          let matches = true;

          for (let offset = 1; offset < 4; offset += 1) {
            if (
              currentBoard[row + rowStep * offset][col + colStep * offset] !==
              player
            ) {
              matches = false;
              break;
            }
          }

          if (matches) {
            return player;
          }
        }
      }
    }

    return null;
  };

  const isFull = (currentBoard: Board): boolean =>
    currentBoard.every((boardRow) => boardRow.every((cell) => cell !== 0));

  const scoreWindow = (
    window: readonly Cell[],
    perspective: Player
  ): number => {
    let rootCount = 0;
    let opponentCount = 0;
    let emptyCount = 0;
    const opponent = perspective === 1 ? 2 : 1;

    for (const cell of window) {
      if (cell === perspective) {
        rootCount += 1;
      } else if (cell === opponent) {
        opponentCount += 1;
      } else {
        emptyCount += 1;
      }
    }

    if (rootCount === 3 && emptyCount === 1) {
      return 5;
    }

    if (rootCount === 2 && emptyCount === 2) {
      return 2;
    }

    if (opponentCount === 3 && emptyCount === 1) {
      return -4;
    }

    return 0;
  };

  const evaluateBoard = (currentBoard: Board, perspective: Player): number => {
    let score = 0;

    for (let row = 0; row < rows; row += 1) {
      if (currentBoard[row][3] === perspective) {
        score += 3;
      }
    }

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col <= columns - 4; col += 1) {
        score += scoreWindow(
          currentBoard[row].slice(col, col + 4),
          perspective
        );
      }
    }

    for (let col = 0; col < columns; col += 1) {
      for (let row = 0; row <= rows - 4; row += 1) {
        score += scoreWindow(
          [
            currentBoard[row][col],
            currentBoard[row + 1][col],
            currentBoard[row + 2][col],
            currentBoard[row + 3][col],
          ],
          perspective
        );
      }
    }

    for (let row = 0; row <= rows - 4; row += 1) {
      for (let col = 0; col <= columns - 4; col += 1) {
        score += scoreWindow(
          [
            currentBoard[row][col],
            currentBoard[row + 1][col + 1],
            currentBoard[row + 2][col + 2],
            currentBoard[row + 3][col + 3],
          ],
          perspective
        );
      }
    }

    for (let row = 3; row < rows; row += 1) {
      for (let col = 0; col <= columns - 4; col += 1) {
        score += scoreWindow(
          [
            currentBoard[row][col],
            currentBoard[row - 1][col + 1],
            currentBoard[row - 2][col + 2],
            currentBoard[row - 3][col + 3],
          ],
          perspective
        );
      }
    }

    return score;
  };

  const minimax = (
    currentBoard: Board,
    remainingDepth: number,
    alpha: number,
    beta: number,
    maximizingPlayer: boolean,
    perspective: Player
  ): number => {
    nodesEvaluated += 1;
    const opponent = perspective === 1 ? 2 : 1;

    const winningPlayer = winner(currentBoard);

    if (winningPlayer === perspective) {
      return terminalScore + remainingDepth;
    }

    if (winningPlayer === opponent) {
      return -terminalScore - remainingDepth;
    }

    if (isFull(currentBoard)) {
      return 0;
    }

    if (remainingDepth === 0) {
      return evaluateBoard(currentBoard, perspective);
    }

    const player = maximizingPlayer ? perspective : opponent;

    if (maximizingPlayer) {
      let bestScore = Number.NEGATIVE_INFINITY;

      for (const col of moveOrder) {
        const row = landingRow(currentBoard, col);

        if (row === null) {
          continue;
        }

        currentBoard[row][col] = player;
        const score = minimax(
          currentBoard,
          remainingDepth - 1,
          alpha,
          beta,
          false,
          perspective
        );
        currentBoard[row][col] = 0;
        bestScore = Math.max(bestScore, score);
        alpha = Math.max(alpha, bestScore);

        if (beta <= alpha) {
          branchesPruned += 1;
          break;
        }
      }

      return bestScore;
    }

    let bestScore = Number.POSITIVE_INFINITY;

    for (const col of moveOrder) {
      const row = landingRow(currentBoard, col);

      if (row === null) {
        continue;
      }

      currentBoard[row][col] = player;
      const score = minimax(
        currentBoard,
        remainingDepth - 1,
        alpha,
        beta,
        true,
        perspective
      );
      currentBoard[row][col] = 0;
      bestScore = Math.min(bestScore, score);
      beta = Math.min(beta, bestScore);

      if (beta <= alpha) {
        branchesPruned += 1;
        break;
      }
    }

    return bestScore;
  };

  let bestCol = -1;
  let bestScore = Number.NEGATIVE_INFINITY;

  if (winner(searchBoard) === null && !isFull(searchBoard)) {
    for (const col of moveOrder) {
      const row = landingRow(searchBoard, col);

      if (row === null) {
        continue;
      }

      searchBoard[row][col] = rootPlayer;
      const score = minimax(
        searchBoard,
        searchDepth === 0 ? 0 : searchDepth - 1,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
        false,
        rootPlayer
      );
      searchBoard[row][col] = 0;

      if (score > bestScore) {
        bestScore = score;
        bestCol = col;
      }
    }
  }

  let forcedOutcome: string | null = null;

  if (bestScore >= terminalScore) {
    const movesAhead = Math.max(
      1,
      searchDepth - (Math.round(bestScore) - terminalScore)
    );
    forcedOutcome = `A win is certain in ${movesAhead} ${
      movesAhead === 1 ? `move` : `moves`
    }`;
  } else if (bestScore <= -terminalScore) {
    forcedOutcome = `A loss is unavoidable`;
  }

  return {
    bestCol,
    nodesEvaluated,
    branchesPruned,
    computeTimeMs: Math.max(0, performance.now() - startedAt),
    forcedOutcome,
    perspective: rootPlayer,
  };
}

function createAbortError(): DOMException {
  return new DOMException(`Connect 4 search was cancelled.`, `AbortError`);
}

function runFallbackSearch(
  board: Board,
  depth: number,
  forPlayer: Player,
  signal?: AbortSignal
): Promise<SearchTelemetry> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const timer = window.setTimeout(() => {
      signal?.removeEventListener(`abort`, handleAbort);

      try {
        resolve(findBestMove(board, depth, forPlayer));
      } catch (error) {
        reject(error);
      }
    }, 0);

    const handleAbort = () => {
      window.clearTimeout(timer);
      reject(createAbortError());
    };

    signal?.addEventListener(`abort`, handleAbort, { once: true });
  });
}

function isSearchTelemetry(value: unknown): value is SearchTelemetry {
  if (typeof value !== `object` || value === null) {
    return false;
  }

  const telemetry = value as Partial<SearchTelemetry>;

  return (
    Number.isInteger(telemetry.bestCol) &&
    Number.isFinite(telemetry.nodesEvaluated) &&
    Number.isFinite(telemetry.branchesPruned) &&
    Number.isFinite(telemetry.computeTimeMs) &&
    (telemetry.perspective === 1 || telemetry.perspective === 2) &&
    (telemetry.forcedOutcome === null ||
      typeof telemetry.forcedOutcome === `string`)
  );
}

export function findBestMoveInWorker(
  board: Board,
  depth: number,
  forPlayer: Player,
  signal?: AbortSignal
): Promise<SearchTelemetry> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  if (
    typeof Worker === `undefined` ||
    typeof Blob === `undefined` ||
    typeof URL.createObjectURL !== `function`
  ) {
    console.warn(
      `Connect 4 Web Workers are unavailable; using the async fallback.`
    );
    return runFallbackSearch(board, depth, forPlayer, signal);
  }

  let workerUrl: string;

  try {
    const solverSource = findBestMove.toString();
    const workerSource = `
      "use strict";
      const findBestMove = ${solverSource};

      self.onmessage = (event) => {
        try {
          const { board, depth, forPlayer } = event.data;
          self.postMessage({
            ok: true,
            telemetry: findBestMove(board, depth, forPlayer)
          });
        } catch (error) {
          self.postMessage({
            ok: false,
            error: error instanceof Error ? error.message : String(error)
          });
        }
      };
    `;
    workerUrl = URL.createObjectURL(
      new Blob([workerSource], { type: `text/javascript` })
    );
  } catch (error) {
    console.warn(
      `Connect 4 could not create its search worker; using the async fallback.`,
      error
    );
    return runFallbackSearch(board, depth, forPlayer, signal);
  }

  return new Promise((resolve, reject) => {
    let worker: Worker;

    try {
      worker = new Worker(workerUrl);
    } catch (error) {
      URL.revokeObjectURL(workerUrl);
      console.warn(
        `Connect 4 could not start its search worker; using the async fallback.`,
        error
      );
      void runFallbackSearch(board, depth, forPlayer, signal).then(
        resolve,
        reject
      );
      return;
    }

    let settled = false;

    const cleanup = () => {
      worker.removeEventListener(`message`, handleMessage);
      worker.removeEventListener(`error`, handleError);
      signal?.removeEventListener(`abort`, handleAbort);
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
    };

    const rejectAfterCleanup = (error: unknown) => {
      if (settled) {
        return;
      }

      settled = true;
      cleanup();
      reject(error);
    };

    const useFallback = (error: unknown) => {
      if (settled) {
        return;
      }

      settled = true;
      cleanup();
      console.warn(
        `Connect 4 worker search failed; using the async fallback.`,
        error
      );
      void runFallbackSearch(board, depth, forPlayer, signal).then(
        resolve,
        reject
      );
    };

    const handleMessage = (
      event: MessageEvent<
        { ok: true; telemetry: unknown } | { ok: false; error: string }
      >
    ) => {
      if (!event.data.ok) {
        useFallback(new Error(event.data.error));
        return;
      }

      if (!isSearchTelemetry(event.data.telemetry)) {
        useFallback(
          new Error(`The Connect 4 worker returned invalid telemetry.`)
        );
        return;
      }

      if (settled) {
        return;
      }

      settled = true;
      cleanup();
      resolve(event.data.telemetry);
    };

    const handleError = (event: ErrorEvent) => {
      useFallback(event.error ?? new Error(event.message));
    };

    const handleAbort = () => {
      rejectAfterCleanup(createAbortError());
    };

    worker.addEventListener(`message`, handleMessage);
    worker.addEventListener(`error`, handleError);
    signal?.addEventListener(`abort`, handleAbort, { once: true });

    try {
      worker.postMessage({ board, depth, forPlayer });
    } catch (error) {
      useFallback(error);
    }
  });
}

export { WIN_SCORE };
