'use client';

import { startTransition, useEffect, useRef, useState } from 'react';
import SectionTitle from '@/components/SectionTitle';
import {
  appendRound,
  createGameMemory,
  DEFAULT_LEARNING_ROUNDS,
  deserializeGameMemory,
  getCounterMove,
  getRandomMove,
  normalizeLearningRounds,
  predictPlayerMove,
  predictPlayerMoveWithEvidence,
  serializeGameMemory,
  STORAGE_KEY,
  type GameMemory,
  type Move,
  type RoundRecord,
} from './game';
import styles from './index.module.scss';

interface Props {
  className?: string;
  learningRounds?: number;
}

const MOVE_OPTIONS: readonly { move: Move; label: string; symbol: string }[] = [
  { move: `rock`, label: `Rock`, symbol: `✊` },
  { move: `paper`, label: `Paper`, symbol: `✋` },
  { move: `scissors`, label: `Scissors`, symbol: `✌` },
];

const MOVE_DETAILS: Record<Move, { label: string; symbol: string }> = {
  rock: { label: `Rock`, symbol: `✊` },
  paper: { label: `Paper`, symbol: `✋` },
  scissors: { label: `Scissors`, symbol: `✌` },
};

const RockPaperScissors = ({
  className,
  learningRounds = DEFAULT_LEARNING_ROUNDS,
}: Props): React.ReactElement => {
  const [memory, setMemory] = useState(createGameMemory);
  const [memoryReady, setMemoryReady] = useState(false);
  // A storage failure should not interrupt play or trigger repeated failed writes.
  const canPersist = useRef(true);
  const configuredLearningRounds = normalizeLearningRounds(learningRounds);
  const isLearning = memory.rounds.length < configuredLearningRounds;
  const latestRound = memory.rounds[memory.rounds.length - 1] ?? null;
  // Cumulative scores keep the round number stable even when old pattern data is trimmed.
  const roundNumber =
    memory.score.wins + memory.score.losses + memory.score.draws;

  useEffect(() => {
    // Client Components are prerendered too, so browser storage is read only here.
    let storedMemory: string | null = null;

    try {
      storedMemory = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      canPersist.current = false;
      console.warn(`Rock Paper Scissors memory is unavailable.`, error);
    }

    const decodedMemory = deserializeGameMemory(storedMemory);

    if (decodedMemory.recovered && canPersist.current) {
      console.warn(`Rock Paper Scissors memory was recreated.`);

      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          serializeGameMemory(decodedMemory.memory)
        );
      } catch (error) {
        canPersist.current = false;
        console.warn(`Rock Paper Scissors memory could not be saved.`, error);
      }
    }

    // Keep the static first paint visible while restoring browser-only state.
    startTransition(() => {
      setMemory(decodedMemory.memory);
      setMemoryReady(true);
    });
  }, []);

  const saveMemory = (nextMemory: GameMemory) => {
    if (!canPersist.current) {
      return;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, serializeGameMemory(nextMemory));
    } catch (error) {
      canPersist.current = false;
      console.warn(`Rock Paper Scissors memory could not be saved.`, error);
    }
  };

  const playRound = (playerMove: Move) => {
    if (!memoryReady) {
      return;
    }

    // Randomness stays in the click handler so server and first client renders match.
    const aiMove = isLearning
      ? getRandomMove(Math.random())
      : getCounterMove(predictPlayerMove(memory.rounds));
    const nextMemory = appendRound(memory, playerMove, aiMove);

    setMemory(nextMemory);
    saveMemory(nextMemory);
  };

  const resetMemory = () => {
    const freshMemory = createGameMemory();

    setMemory(freshMemory);

    if (!canPersist.current) {
      return;
    }

    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      canPersist.current = false;
      console.warn(`Rock Paper Scissors memory could not be reset.`, error);
    }
  };

  return (
    <section className={className}>
      <SectionTitle title='Rock Paper Scissors' />
      <div className={styles.game}>
        <div className={styles.intro}>
          <p>
            Can you outsmart the AI? It starts by guessing randomly, learns your
            patterns, and then uses its memory against you.
          </p>
          <div
            className={styles[`mode-badge`]}
            data-mode={
              !memoryReady ? `loading` : isLearning ? `learning` : `memory`
            }
            aria-live='polite'
          >
            <span className={styles[`mode-dot`]} aria-hidden='true' />
            <span>
              {!memoryReady ? (
                <strong>Loading AI memory</strong>
              ) : isLearning ? (
                <>
                  <strong>AI is learning</strong>
                  <span>
                    {memory.rounds.length} / {configuredLearningRounds} rounds
                    observed
                  </span>
                </>
              ) : (
                <>
                  <strong>AI memory active</strong>
                  <span>
                    Using {memory.rounds.length} remembered player moves
                  </span>
                </>
              )}
            </span>
          </div>
        </div>

        <div
          className={styles.arena}
          key={`arena-${roundNumber}`}
          data-active={latestRound ? `true` : `false`}
        >
          <MoveDisplay
            label='AI'
            move={latestRound?.aiMove ?? null}
            side='ai'
          />
          <span className={styles.versus} aria-hidden='true'>
            VS
          </span>
          <MoveDisplay
            label='You'
            move={latestRound?.playerMove ?? null}
            side='player'
          />
        </div>

        <p
          key={`result-${roundNumber}`}
          className={styles.result}
          data-result={latestRound?.result ?? `waiting`}
          aria-live='polite'
        >
          {latestRound && (
            <span className={styles[`round-label`]}>Round {roundNumber}</span>
          )}
          <span>{getResultMessage(latestRound)}</span>
        </p>

        {latestRound && (
          <details className={styles.reasoning}>
            <summary>
              Why did the AI choose {MOVE_DETAILS[latestRound.aiMove].label}?
            </summary>
            <p>
              {getAIMoveReasoning(
                memory.rounds,
                configuredLearningRounds,
                latestRound
              )}
            </p>
          </details>
        )}

        <fieldset className={styles.controls} disabled={!memoryReady}>
          <legend>Choose your move</legend>
          <div className={styles[`move-buttons`]}>
            {MOVE_OPTIONS.map(({ move, label, symbol }) => (
              <button
                className={styles[`move-button`]}
                type='button'
                key={move}
                onClick={() => playRound(move)}
                aria-label={`Play ${label}`}
              >
                <span className={styles[`move-symbol`]} aria-hidden='true'>
                  {symbol}
                </span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className={styles.scoreboard} aria-label='Game score'>
          <ScoreItem
            key={`wins-${memory.score.wins}`}
            label='Your wins'
            value={memory.score.wins}
            highlighted={latestRound?.result === `win`}
          />
          <ScoreItem
            key={`draws-${memory.score.draws}`}
            label='Draws'
            value={memory.score.draws}
            highlighted={latestRound?.result === `draw`}
          />
          <ScoreItem
            key={`losses-${memory.score.losses}`}
            label='AI wins'
            value={memory.score.losses}
            highlighted={latestRound?.result === `loss`}
          />
        </div>

        <div className={styles.footer}>
          <p>Your game memory stays in this browser.</p>
          <button
            className={styles[`reset-button`]}
            type='button'
            onClick={resetMemory}
            disabled={
              !memoryReady ||
              (memory.rounds.length === 0 &&
                memory.score.wins === 0 &&
                memory.score.losses === 0 &&
                memory.score.draws === 0)
            }
          >
            Reset AI memory
          </button>
        </div>

        <details className={`${styles.reasoning} ${styles[`how-it-works`]}`}>
          <summary>How does the AI predict your move?</summary>
          <div className={styles[`how-it-works-content`]}>
            <ol>
              <li>
                <strong>It starts by learning.</strong> The first{' '}
                {configuredLearningRounds} rounds are random guesses, and the AI
                simply remembers your choices.
              </li>
              <li>
                <strong>It looks for habits.</strong> For example, if you often
                choose Rock after Paper, that repeated order becomes a clue.
              </li>
              <li>
                <strong>It tries to beat the clue.</strong> If it expects Rock,
                it plays Paper. Every new round updates what it has learned.
              </li>
            </ol>
            <p>
              This is not mind reading. If you mix up your moves, the AI has a
              harder time spotting a pattern.
            </p>
          </div>
        </details>
      </div>
    </section>
  );
};

function MoveDisplay({
  label,
  move,
  side,
}: {
  label: string;
  move: Move | null;
  side: `ai` | `player`;
}) {
  const details = move === null ? null : MOVE_DETAILS[move];

  return (
    <div className={styles.contender} data-side={side}>
      <span className={styles[`contender-label`]}>{label}</span>
      <div className={styles[`move-display`]}>
        <span className={styles[`display-symbol`]} aria-hidden='true'>
          {details?.symbol ?? `?`}
        </span>
      </div>
      <strong>{details?.label ?? `Waiting`}</strong>
    </div>
  );
}

function ScoreItem({
  label,
  value,
  highlighted,
}: {
  label: string;
  value: number;
  highlighted: boolean;
}) {
  return (
    <div
      className={styles[`score-item`]}
      data-updated={highlighted ? `true` : `false`}
    >
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function getResultMessage(latestRound: RoundRecord | null): string {
  if (latestRound === null) {
    return `Choose a move to start the game.`;
  }

  if (latestRound.result === `win`) {
    return `You won this round!`;
  }

  if (latestRound.result === `loss`) {
    return `The AI won this round.`;
  }

  return `It is a draw.`;
}

function getAIMoveReasoning(
  rounds: readonly RoundRecord[],
  learningRounds: number,
  latestRound: RoundRecord
): string {
  // Rebuild the explanation from prior rounds so persisted rounds do not need
  // duplicate text or a different storage schema.
  const previousRounds = rounds.slice(0, -1);
  const aiMove = MOVE_DETAILS[latestRound.aiMove].label;

  if (previousRounds.length < learningRounds) {
    return `The AI chose ${aiMove} randomly because it is still in learning mode. This move did not use a prediction.`;
  }

  const evidence = predictPlayerMoveWithEvidence(previousRounds);
  const predictedMove = MOVE_DETAILS[evidence.predictedMove].label;

  if (evidence.method === `sequence`) {
    const context = evidence.context
      .map((move) => MOVE_DETAILS[move].label)
      .join(` -> `);

    return `After the recent ${context} pattern, you chose ${predictedMove} ${evidence.predictedCount} out of ${evidence.matches} matched times. The AI predicted ${predictedMove} and chose ${aiMove} to counter it.`;
  }

  return `You chose ${predictedMove} most often (${evidence.predictedCount} of ${evidence.totalRounds} remembered rounds). The AI predicted that move and chose ${aiMove} to counter it.`;
}

export default RockPaperScissors;
