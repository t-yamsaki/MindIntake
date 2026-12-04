import { describe, expect, it } from "vitest";
import { toLocalDateKey } from "../../src/core/reporting/generateDailySummary";
import { dateFromReportQuery } from "../../src/report/DailyReportApp";

describe("Daily Report helpers", () => {
  it("creates local date keys for summaries", () => {
    expect(toLocalDateKey(new Date("2026-05-26T12:00:00"))).toMatch(/^2026-05-26$/);
  });

  it("reads the report date from the query string", () => {
    const date = dateFromReportQuery("?date=2026-05-27");

    expect(date).toBeInstanceOf(Date);
    expect(toLocalDateKey(date as Date)).toBe("2026-05-27");
    expect(dateFromReportQuery("?date=invalid")).toBeUndefined();
  });
});
