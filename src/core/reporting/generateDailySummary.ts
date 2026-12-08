import {
  getBrowsingSessionsByStartedAtRange,
  getClassificationFeedbackBySessionIds,
  getClassificationsByCreatedAtRange,
  saveDailySummary
} from "../storage/repositories";
import { getLocalDayRange } from "../time/localDate";
import { aggregateDailySummary } from "./dailySummaryAggregation";
import type { DailySummary } from "../../shared/types";

export const toLocalDateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const generateDailySummary = async (date: Date = new Date()): Promise<DailySummary> => {
  const { startIso, endIso } = getLocalDayRange(date);
  const [sessions, classifications] = await Promise.all([
    getBrowsingSessionsByStartedAtRange(startIso, endIso),
    getClassificationsByCreatedAtRange(startIso, endIso)
  ]);
  const feedback = await getClassificationFeedbackBySessionIds(
    sessions.map((session) => session.id)
  );
  const nowIso = new Date().toISOString();

  const summary = aggregateDailySummary({
    date: toLocalDateKey(date),
    sessions,
    classifications,
    feedback,
    createdAt: nowIso
  });

  await saveDailySummary(summary);
  return summary;
};

// Saved summaries are derived data, not immutable snapshots. Sessions and
// feedback can arrive after the first view, including for a previous day.
export const getOrGenerateDailySummary = (date: Date = new Date()): Promise<DailySummary> =>
  generateDailySummary(date);
