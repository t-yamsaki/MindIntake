import type { CategoryScores, SessionCalorieInput } from "../../shared/types";

export const calculateLongSessionPenalty = (activeMinutes: number): number => {
  if (activeMinutes <= 30) {
    return 0;
  }

  return (activeMinutes - 30) * 0.4;
};

export const calculateSessionCalorie = ({
  activeMinutes,
  siteWeight,
  scores,
  longSessionPenalty
}: SessionCalorieInput): number => {
  const sessionCalorie =
    activeMinutes * siteWeight +
    scores.outrage * 0.08 +
    scores.comparison * 0.06 +
    scores.anxiety * 0.07 -
    scores.learning * 0.025 -
    scores.creativity * 0.03 -
    scores.serendipity * 0.02 +
    longSessionPenalty;

  return Math.max(0, sessionCalorie);
};

export const calculateDailyMindCalorie = (sessionCalories: number[]): number =>
  sessionCalories.reduce((sum, calorie) => sum + calorie, 0);

export const calculateSessionCalorieFromScores = (
  activeMinutes: number,
  siteWeight: number,
  scores: CategoryScores
): number =>
  calculateSessionCalorie({
    activeMinutes,
    siteWeight,
    scores,
    longSessionPenalty: calculateLongSessionPenalty(activeMinutes)
  });
