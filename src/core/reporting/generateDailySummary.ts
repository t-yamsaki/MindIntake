import {
  getBrowsingSessionsByStartedAtRange,
  getClassificationFeedbackBySessionIds,
  getClassificationsByCreatedAtRange,
  getDailySummary,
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

export const getOrGenerateDailySummary = async (date: Date = new Date()) => {
  const dateKey = toLocalDateKey(date);
  const existing = await getDailySummary(dateKey);

  if (existing) {
    return existing;
  }

  await generateDailySummary(date);
  return getDailySummary(dateKey);
};
