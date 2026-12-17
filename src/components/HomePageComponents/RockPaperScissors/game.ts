export const MOVES = [`rock`, `paper`, `scissors`] as const;

export type Move = (typeof MOVES)[number];
export type RoundResult = `win` | `loss` | `draw`;

export interface RoundRecord {
  playerMove: Move;
  aiMove: Move;
  result: RoundResult;
}

export interface Score {
  wins: number;
  losses: number;
  draws: number;
}

export interface GameMemory {
  version: 1;
  rounds: RoundRecord[];
  score: Score;
}

export interface DecodedMemory {
  memory: GameMemory;
  recovered: boolean;
}

export type PredictionEvidence =
  | {
      method: `sequence`;
      predictedMove: Move;
      context: Move[];
      matches: number;
      predictedCount: number;
    }
  | {
      method: `frequency`;
      predictedMove: Move;
      predictedCount: number;
      totalRounds: number;
    };

export const DEFAULT_LEARNING_ROUNDS = 5;
export const MAX_HISTORY_LENGTH = 200;
export const STORAGE_KEY = `personal-website:rps-memory:v1`;

const COUNTER_MOVE: Record<Move, Move> = {
  rock: `paper`,
  paper: `scissors`,
  scissors: `rock`,
};

export function createGameMemory(): GameMemory {
  return {
    version: 1,
    rounds: [],
    score: {
      wins: 0,
      losses: 0,
      draws: 0,
    },
  };
}

export function normalizeLearningRounds(value = DEFAULT_LEARNING_ROUNDS) {
  if (!Number.isInteger(value) || value < 1) {
    return DEFAULT_LEARNING_ROUNDS;
  }

  // The threshold cannot exceed retained history, or learning mode could never end.
  return Math.min(value, MAX_HISTORY_LENGTH);
}

export function getRandomMove(randomValue: number): Move {
  const normalizedValue = Math.min(Math.max(randomValue, 0), 0.999999);
  return MOVES[Math.floor(normalizedValue * MOVES.length)];
}

export function getRoundResult(playerMove: Move, aiMove: Move): RoundResult {
  if (playerMove === aiMove) {
    return `draw`;
  }

  return COUNTER_MOVE[aiMove] === playerMove ? `win` : `loss`;
}

export function getCounterMove(predictedPlayerMove: Move): Move {
  return COUNTER_MOVE[predictedPlayerMove];
}

export function predictPlayerMove(rounds: readonly RoundRecord[]): Move {
  return predictPlayerMoveWithEvidence(rounds).predictedMove;
}

export function predictPlayerMoveWithEvidence(
  rounds: readonly RoundRecord[]
): PredictionEvidence {
  if (rounds.length === 0) {
    throw new Error(`At least one round is required to predict a player move.`);
  }

  const playerMoves = rounds.map(({ playerMove }) => playerMove);
  const maximumContextLength = Math.min(3, playerMoves.length - 1);

  // Prefer longer repeated sequences, then back off to shorter patterns.
  for (
    let contextLength = maximumContextLength;
    contextLength > 0;
    contextLength -= 1
  ) {
    const recentContext = playerMoves.slice(-contextLength);
    const observations = playerMoves.flatMap((move, index) => {
      const nextMoveIndex = index + contextLength;

      // A matched context is useful only when a later move was actually recorded.
      if (nextMoveIndex >= playerMoves.length) {
        return [];
      }

      const contextMatches = recentContext.every(
        (contextMove, offset) => playerMoves[index + offset] === contextMove
      );

      return contextMatches
        ? [{ move: playerMoves[nextMoveIndex], recency: nextMoveIndex }]
        : [];
    });

    if (observations.length > 0) {
      const selection = selectMostLikelyMove(observations);

      return {
        method: `sequence`,
        predictedMove: selection.move,
        context: recentContext,
        matches: observations.length,
        predictedCount: selection.count,
      };
    }
  }

  // If no sequence repeats, overall move frequency is the final fallback.
  const selection = selectMostLikelyMove(
    playerMoves.map((move, recency) => ({ move, recency }))
  );

  return {
    method: `frequency`,
    predictedMove: selection.move,
    predictedCount: selection.count,
    totalRounds: rounds.length,
  };
}

export function appendRound(
  memory: GameMemory,
  playerMove: Move,
  aiMove: Move
): GameMemory {
  const result = getRoundResult(playerMove, aiMove);
  const round: RoundRecord = { playerMove, aiMove, result };
  const score = { ...memory.score };

  if (result === `win`) {
    score.wins += 1;
  } else if (result === `loss`) {
    score.losses += 1;
  } else {
    score.draws += 1;
  }

  return {
    version: 1,
    // Keep scores cumulative while bounding the pattern data used for prediction.
    rounds: [...memory.rounds, round].slice(-MAX_HISTORY_LENGTH),
    score,
  };
}

export function serializeGameMemory(memory: GameMemory): string {
  return JSON.stringify(memory);
}

export function deserializeGameMemory(
  serializedMemory: string | null
): DecodedMemory {
  // Browser memory is optional; missing or invalid data is a normal fresh start.
  if (serializedMemory === null) {
    return {
      memory: createGameMemory(),
      recovered: false,
    };
  }

  let parsedMemory: unknown;

  try {
    parsedMemory = JSON.parse(serializedMemory);
  } catch {
    return {
      memory: createGameMemory(),
      recovered: true,
    };
  }

  if (!isGameMemory(parsedMemory)) {
    return {
      memory: createGameMemory(),
      recovered: true,
    };
  }

  const rounds = parsedMemory.rounds.slice(-MAX_HISTORY_LENGTH);

  return {
    memory: {
      version: 1,
      rounds,
      score: parsedMemory.score,
    },
    recovered: rounds.length !== parsedMemory.rounds.length,
  };
}

function selectMostLikelyMove(
  observations: readonly { move: Move; recency: number }[]
): { move: Move; count: number; recency: number } {
  const candidates = MOVES.map((move) => ({
    move,
    count: observations.filter((observation) => observation.move === move)
      .length,
    recency: observations.reduce(
      (latest, observation) =>
        observation.move === move
          ? Math.max(latest, observation.recency)
          : latest,
      -1
    ),
  }));

  candidates.sort(
    // Recency resolves equal counts deterministically and favors current habits.
    (first, second) =>
      second.count - first.count || second.recency - first.recency
  );

  return candidates[0];
}

function isGameMemory(value: unknown): value is GameMemory {
  if (!isObject(value) || value.version !== 1 || !Array.isArray(value.rounds)) {
    return false;
  }

  return (
    value.rounds.every(isRoundRecord) &&
    isObject(value.score) &&
    isNonNegativeInteger(value.score.wins) &&
    isNonNegativeInteger(value.score.losses) &&
    isNonNegativeInteger(value.score.draws)
  );
}

function isRoundRecord(value: unknown): value is RoundRecord {
  if (
    !isObject(value) ||
    !isMove(value.playerMove) ||
    !isMove(value.aiMove) ||
    !isRoundResult(value.result)
  ) {
    return false;
  }

  // Recalculate the result so corrupted storage cannot change game outcomes.
  return getRoundResult(value.playerMove, value.aiMove) === value.result;
}

function isMove(value: unknown): value is Move {
  return typeof value === `string` && MOVES.some((move) => move === value);
}

function isRoundResult(value: unknown): value is RoundResult {
  return value === `win` || value === `loss` || value === `draw`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === `object` && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isInteger(value) && typeof value === `number` && value >= 0;
}
