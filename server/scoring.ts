export interface ScoreResult {
  finalScore: number;
  highRemoved: number | null;
  lowRemoved: number | null;
  includedScores: number[];
}

export const roundOne = (value: number) => Math.round((value + Number.EPSILON) * 10) / 10;

export function calculateScore(realScores: number[], preScore: number): ScoreResult {
  const includedScores = [...realScores];
  let highRemoved: number | null = null;
  let lowRemoved: number | null = null;

  if (includedScores.length >= 5) {
    const highIndex = includedScores.indexOf(Math.max(...includedScores));
    highRemoved = includedScores.splice(highIndex, 1)[0];
    const lowIndex = includedScores.indexOf(Math.min(...includedScores));
    lowRemoved = includedScores.splice(lowIndex, 1)[0];
  }

  const values = [...includedScores, preScore];
  return {
    finalScore: roundOne(values.reduce((sum, value) => sum + value, 0) / values.length),
    highRemoved,
    lowRemoved,
    includedScores
  };
}

export function validScore(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100
    && Math.abs(value * 10 - Math.round(value * 10)) < 1e-8;
}
