import { normalizeGuess } from "@decentdraw/shared";

function levenshtein(left: string, right: string) {
  const rows = left.length + 1;
  const columns = right.length + 1;
  const matrix = Array.from({ length: rows }, () => Array<number>(columns).fill(0));

  for (let row = 0; row < rows; row += 1) {
    matrix[row]![0] = row;
  }

  for (let column = 0; column < columns; column += 1) {
    matrix[0]![column] = column;
  }

  for (let row = 1; row < rows; row += 1) {
    for (let column = 1; column < columns; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      matrix[row]![column] = Math.min(
        matrix[row - 1]![column]! + 1,
        matrix[row]![column - 1]! + 1,
        matrix[row - 1]![column - 1]! + cost
      );
    }
  }

  return matrix[rows - 1]![columns - 1]!;
}

export function isCloseGuess(guess: string, answer: string) {
  const normalizedGuess = normalizeGuess(guess);
  const normalizedAnswer = normalizeGuess(answer);

  if (!normalizedGuess || !normalizedAnswer) {
    return false;
  }

  if (normalizedGuess[0] === normalizedAnswer[0] && Math.abs(normalizedGuess.length - normalizedAnswer.length) <= 1) {
    return true;
  }

  return levenshtein(normalizedGuess, normalizedAnswer) <= 2;
}

export function computeGuessPoints(args: {
  startedAt: string;
  endsAt: string;
  guessedAt: string;
  correctGuessOrder: number;
}) {
  const startedAt = Date.parse(args.startedAt);
  const endsAt = Date.parse(args.endsAt);
  const guessedAt = Date.parse(args.guessedAt);
  const duration = Math.max(1, endsAt - startedAt);
  const elapsed = Math.max(0, guessedAt - startedAt);
  const speedRatio = Math.max(0, 1 - elapsed / duration);
  const speedScore = Math.round(speedRatio * 70);
  const orderPenalty = args.correctGuessOrder * 10;

  return Math.max(35, 55 + speedScore - orderPenalty);
}

export function computeDrawerBonus(correctGuessCount: number) {
  return correctGuessCount * 30;
}
