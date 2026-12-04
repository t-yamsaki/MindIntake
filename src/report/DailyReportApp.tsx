import { useEffect, useState } from "react";
import { CategoryCorrection } from "../components/CategoryCorrection";
import { PageNavigation } from "../components/PageNavigation";
import { latestClassification } from "../core/feedback/classificationFeedback";
import { formatDuration } from "../core/reporting/dailyBrowsingSummary";
import { getOrGenerateDailySummary } from "../core/reporting/generateDailySummary";
import { labelCategory } from "../core/reporting/displayLabels";
import { buildSiteBreakdownView } from "../core/reporting/siteBreakdownView";
import { getClassificationsByCreatedAtRange } from "../core/storage/repositories";
import { getLocalDayRange } from "../core/time/localDate";
import type { ClassificationResult, DailySummary, NextDayPolicy } from "../shared/types";

type ReportState =
  | { status: "loading" }
  | { status: "ready"; summary: DailySummary; latestClassification?: ClassificationResult }
  | { status: "error"; message: string };

export const dateFromReportQuery = (search: string): Date | undefined => {
  const dateKey = new URLSearchParams(search).get("date");

  if (!dateKey) {
    return undefined;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);

  if (!match) {
    return undefined;
  }

  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
};

const formatCalorie = (value: number): string => `${Math.round(value)} kcal`;
const formatMinutes = (value: number): string => `${Math.round(value)}分`;

const formatCategoryDrivers = (drivers: string[]): string =>
  drivers.length > 0 ? drivers.map(labelCategory).join(" / ") : "なし";

const formatList = (items: string[]): string[] => (items.length > 0 ? items : ["なし"]);

const budgetRows = (budget: NextDayPolicy["suggestedTimeBudget"]) => [
  budget.xMinutes ? `X / Twitter ${budget.xMinutes}分` : undefined,
  budget.youtubeMinutes ? `YouTube ${budget.youtubeMinutes}分` : undefined,
  budget.aiMinutes ? `AI tools ${budget.aiMinutes}分` : undefined,
  budget.newsMinutes ? `News ${budget.newsMinutes}分` : undefined
];

const loadReportData = async (
  date: Date | undefined
): Promise<{ summary?: DailySummary; latestClassification?: ClassificationResult }> => {
  const { startIso, endIso } = getLocalDayRange(date);
  const [summary, classifications] = await Promise.all([
    getOrGenerateDailySummary(date),
    getClassificationsByCreatedAtRange(startIso, endIso)
  ]);

  return {
    summary,
    latestClassification: latestClassification(classifications)
  };
};

const SiteBreakdown = ({ siteBreakdown }: { siteBreakdown: Record<string, number> }) => {
  const breakdown = buildSiteBreakdownView(siteBreakdown);

  return (
    <section className="site-breakdown">
      <h2>サイト別内訳</h2>
      {breakdown.hasAnyMinutes ? (
        <ul className="site-breakdown-list">
          {breakdown.rows.map((row) => (
            <li className={row.isEmpty ? "is-empty" : ""} key={row.siteType}>
              <div className="site-row-header">
                <span>{row.label}</span>
                <strong>{formatMinutes(row.minutes)}</strong>
              </div>
              <div className="bar-track" aria-hidden="true">
                <div className="bar-fill" style={{ width: `${row.percentage}%` }} />
              </div>
              <small>{row.percentage}%</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">今日の完了済みセッションがまだありません。</p>
      )}
    </section>
  );
};

const NextDayPolicyCards = ({ policy }: { policy: NextDayPolicy }) => (
  <section className="next-day-policy">
    <h2>明日の摂取方針</h2>
    <div className="policy-grid">
      <article>
        <span>Summary</span>
        <p>{policy.summary}</p>
      </article>
      <article>
        <span>Avoid</span>
        <ul>
          {formatList(policy.avoid).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>
      <article>
        <span>Increase</span>
        <ul>
          {formatList(policy.increase).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>
      <article>
        <span>Suggested time budget</span>
        <ul>
          {budgetRows(policy.suggestedTimeBudget)
            .filter((row): row is string => Boolean(row))
            .concat(
              Object.values(policy.suggestedTimeBudget).some(Boolean)
                ? []
                : ["必要に応じて短時間"]
            )
            .map((item) => (
              <li key={item}>{item}</li>
            ))}
        </ul>
      </article>
      <article className="wide-policy-card">
        <span>Serendipity prompt</span>
        <p>{policy.serendipityPrompt ?? "普段見ないが目的に近い情報源を1つだけ試す"}</p>
      </article>
    </div>
  </section>
);

export const DailyReportApp = () => {
  const [state, setState] = useState<ReportState>({ status: "loading" });

  useEffect(() => {
    let isMounted = true;

    loadReportData(dateFromReportQuery(window.location.search))
      .then(({ summary, latestClassification }) => {
        if (!isMounted) {
          return;
        }

        if (summary) {
          setState({ status: "ready", summary, latestClassification });
          return;
        }

        setState({ status: "error", message: "日次レポートを生成できませんでした" });
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "日次レポートを読み込めませんでした"
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (state.status === "loading") {
    return (
      <main className="report-shell">
        <PageNavigation current="report" />
        <p className="eyebrow">Daily Report</p>
        <h1>読み込み中</h1>
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="report-shell">
        <PageNavigation current="report" />
        <p className="eyebrow">Daily Report</p>
        <h1>取得失敗</h1>
        <p className="muted">{state.message}</p>
      </main>
    );
  }

  const { summary } = state;
  const hasCompletedSessions = summary.totalActiveSeconds > 0;

  return (
    <main className="report-shell">
      <PageNavigation current="report" />
      <header className="report-header">
        <p className="eyebrow">Daily Report</p>
        <h1>{summary.date}</h1>
        <p className="muted">今日の完了済みセッションから生成したレポートです。</p>
      </header>

      {!hasCompletedSessions ? (
        <section className="empty-state">
          <h2>今日の完了済みセッションがまだありません</h2>
          <p>対象サイトを開いてアクティブに閲覧し、タブ移動や終了でセッションが保存されるとレポートに反映されます。</p>
        </section>
      ) : null}

      <section className="metrics" aria-label="今日の概要">
        <article>
          <span>閲覧時間</span>
          <strong>{formatDuration(summary.totalActiveSeconds)}</strong>
        </article>
        <article>
          <span>情報摂取カロリー</span>
          <strong>{formatCalorie(summary.totalMindCalorie)}</strong>
        </article>
      </section>

      <section className="report-grid">
        <article>
          <h2>疲れやすい情報</h2>
          <p>{formatCategoryDrivers(summary.topNegativeDrivers)}</p>
        </article>
        <article>
          <h2>良かった情報摂取</h2>
          <p>{formatCategoryDrivers(summary.topPositiveDrivers)}</p>
        </article>
      </section>

      <SiteBreakdown siteBreakdown={summary.siteBreakdown} />

      <CategoryCorrection
        classification={state.latestClassification}
        title="この日の最新分類を修正"
      />

      {summary.nextDayPolicy ? <NextDayPolicyCards policy={summary.nextDayPolicy} /> : null}
    </main>
  );
};
