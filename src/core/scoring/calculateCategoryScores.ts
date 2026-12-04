import { EMPTY_CATEGORY_SCORES } from "../../shared/constants";
import type { CategoryScores } from "../../shared/types";
import { clampScore } from "../../shared/utils";

export const calculateCategoryScores = (scoresList: CategoryScores[]): CategoryScores => {
  if (scoresList.length === 0) {
    return { ...EMPTY_CATEGORY_SCORES };
  }

  const totals = scoresList.reduce<CategoryScores>(
    (accumulator, scores) => ({
      outrage: accumulator.outrage + scores.outrage,
      comparison: accumulator.comparison + scores.comparison,
      anxiety: accumulator.anxiety + scores.anxiety,
      learning: accumulator.learning + scores.learning,
      creativity: accumulator.creativity + scores.creativity,
      serendipity: accumulator.serendipity + scores.serendipity
    }),
    { ...EMPTY_CATEGORY_SCORES }
  );

  return {
    outrage: clampScore(totals.outrage),
    comparison: clampScore(totals.comparison),
    anxiety: clampScore(totals.anxiety),
    learning: clampScore(totals.learning),
    creativity: clampScore(totals.creativity),
    serendipity: clampScore(totals.serendipity)
  };
};
