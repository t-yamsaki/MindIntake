import { useEffect, useState } from "react";
import { CategoryCorrection } from "../components/CategoryCorrection";
import { findDuplicateClassificationRule } from "../core/classifier/customClassificationRules";
import { createRuleFromFeedbackSuggestion } from "../core/feedback/feedbackReview";
import { formatDuration } from "../core/reporting/dailyBrowsingSummary";
import {
  CATEGORY_LABELS,
  NEGATIVE_CATEGORY_KEYS,
  POSITIVE_CATEGORY_KEYS,
  labelCategory
} from "../core/reporting/displayLabels";
import { buildSiteBreakdownView } from "../core/reporting/siteBreakdownView";
import { saveUserClassificationRule } from "../core/storage/repositories";
import type { CategoryScores, DailySummary, UserClassificationRule } from "../shared/types";
import { loadDashboardData, type DashboardData } from "./dashboardData";

type DashboardState =
  | { status: "loading" }
  | { status: "ready"; data: DashboardData }
  | { status: "error"; message: string };

const formatCalorie = (value: number): string => `${Math.round(value)} kcal`;
const formatMinutes = (value: number): string => `${Math.round(value)}分`;

const maxCalorie = (summaries: DailySummary[]): number =>
  Math.max(1, ...summaries.map((summary) => summary.totalMindCalorie));

const openPage = (path: string): void => {
  chrome.tabs.create({ url: chrome.runtime.getURL(path) });
};

const openOptions = (): void => {
  chrome.runtime.openOptionsPage();
};

const categoryList = (categories: string[] | undefined): string =>
  categories && categories.length > 0
    ? categories.map(labelCategory).join(" / ")
    : "なし";

const shortPolicy = (summary?: string): string => {
  if (!summary) {
    return "今日の集計後に表示されます。";
  }

  return summary.length > 72 ? `${summary.slice(0, 72)}...` : summary;
};

const formatPercent = (value: number): string => `${Math.round(value * 100)}%`;

const CategoryBars = ({
  title,
  scores,
  categories
}: {
  title: string;
  scores: CategoryScores;
  categories: (keyof CategoryScores)[];
}) => (
  <article>
    <h2>{title}</h2>
    <div className="category-bars">
      {categories.map((category) => (
        <div className="bar-row" key={category}>
          <span>{CATEGORY_LABELS[category]}</span>
          <div className="bar-track" aria-hidden="true">
            <div className="bar-fill" style={{ width: `${Math.min(100, scores[category])}%` }} />
          </div>
          <strong>{Math.round(scores[category])}</strong>
        </div>
      ))}
    </div>
  </article>
);

const SiteBreakdown = ({ siteBreakdown }: { siteBreakdown: Record<string, number> }) => {
  const breakdown = buildSiteBreakdownView(siteBreakdown);

  return (
    <article>
      <h2>サイト別閲覧時間</h2>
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
    </article>
  );
};

const TrendChart = ({ summaries, todayDate }: { summaries: DailySummary[]; todayDate?: string }) => {
  const max = maxCalorie(summaries);

  return (
    <div className="trend-chart" aria-label="過去7日カロリー推移">
      {summaries.map((summary) => (
        <div className={summary.date === todayDate ? "trend-day is-today" : "trend-day"} key={summary.date}>
          <div className="trend-bar-track">
            <div
              className="trend-bar"
              style={{ height: `${Math.max(4, (summary.totalMindCalorie / max) * 100)}%` }}
            />
          </div>
          <span>{summary.date === todayDate ? "Today" : summary.date.slice(5)}</span>
          <strong>{Math.round(summary.totalMindCalorie)}</strong>
        </div>
      ))}
    </div>
  );
};

const TodaySummaryCard = ({ today }: { today?: DailySummary }) => (
  <article className="wide-panel today-summary">
    <h2>今日の要約</h2>
    <div className="summary-grid">
      <div>
        <span>主な負荷</span>
        <strong>{categoryList(today?.topNegativeDrivers)}</strong>
      </div>
      <div>
        <span>良い摂取</span>
        <strong>{categoryList(today?.topPositiveDrivers)}</strong>
      </div>
      <div>
        <span>一言</span>
        <strong>{shortPolicy(today?.nextDayPolicy?.summary)}</strong>
      </div>
    </div>
  </article>
);

const AccuracyEvaluation = ({ data }: { data: DashboardData }) => {
  const { accuracyMetrics, representativeEvaluation } = data;
  const hasReviews = accuracyMetrics.reviewedClassifications > 0;

  return (
    <article className="wide-panel accuracy-evaluation">
      <div className="accuracy-heading">
        <div>
          <h2>分類精度評価</h2>
          <p className="muted">端末内の修正履歴と代表ケースから算出します。</p>
        </div>
        <strong>
          {representativeEvaluation.passedCases}/{representativeEvaluation.totalCases}
        </strong>
      </div>
      <div className="accuracy-metrics">
        <div>
          <span>修正率</span>
          <strong>{formatPercent(accuracyMetrics.correctionRate)}</strong>
          <small>
            {accuracyMetrics.correctedClassifications}/{accuracyMetrics.totalClassifications} 分類
          </small>
        </div>
        <div>
          <span>観測誤判定率</span>
          <strong>
            {hasReviews
              ? formatPercent(accuracyMetrics.observedMisclassificationRate)
              : "データ不足"}
          </strong>
          <small>{accuracyMetrics.reviewedClassifications} 件レビュー済み</small>
        </div>
        <div>
          <span>代表ケース通過率</span>
          <strong>{formatPercent(representativeEvaluation.exactMatchRate)}</strong>
          <small>
            {representativeEvaluation.failedCaseIds.length === 0
              ? "全ケース通過"
              : `${representativeEvaluation.failedCaseIds.length} 件を要調整`}
          </small>
        </div>
      </div>
      {!hasReviews ? (
        <p className="accuracy-note">
          分類を修正すると、実利用データに基づく誤判定率がここに表示されます。
        </p>
      ) : null}
    </article>
  );
};

const FeedbackReview = ({ data }: { data: DashboardData }) => {
  const [keywords, setKeywords] = useState<Record<string, string>>({});
  const [createdRules, setCreatedRules] = useState<Record<string, UserClassificationRule>>({});
  const [status, setStatus] = useState<
    Record<string, "idle" | "saved" | "error" | "duplicate">
  >({});

  const createRule = async (feedbackId: string): Promise<void> => {
    const item = data.feedbackReviewItems.find((entry) => entry.feedback.id === feedbackId);

    if (!item) {
      return;
    }

    const rule = createRuleFromFeedbackSuggestion(
      item.feedback,
      keywords[feedbackId] ?? "",
      new Date().toISOString()
    );

    if (!rule) {
      setStatus((current) => ({ ...current, [feedbackId]: "error" }));
      return;
    }

    if (
      findDuplicateClassificationRule(
        [...data.classificationRules, ...Object.values(createdRules)],
        rule
      )
    ) {
      setStatus((current) => ({ ...current, [feedbackId]: "duplicate" }));
      return;
    }

    try {
      await saveUserClassificationRule(rule);
      setKeywords((current) => ({ ...current, [feedbackId]: "" }));
      setCreatedRules((current) => ({ ...current, [feedbackId]: rule }));
      setStatus((current) => ({ ...current, [feedbackId]: "saved" }));
    } catch {
      setStatus((current) => ({ ...current, [feedbackId]: "error" }));
    }
  };

  return (
    <article className="wide-panel feedback-review">
      <h2>Feedback Review</h2>
      {data.feedbackReviewItems.length > 0 ? (
        <ul className="feedback-review-list">
          {data.feedbackReviewItems.map((item) => (
            <li key={item.feedback.id}>
              <div className="feedback-review-main">
                <span>{new Date(item.feedback.createdAt).toLocaleString()}</span>
                <strong>
                  {item.feedback.originalCategories.map(labelCategory).join(" / ")} -&gt;{" "}
                  {item.feedback.correctedCategories.map(labelCategory).join(" / ")}
                </strong>
                <small>
                  {item.classification
                    ? `${item.classification.classifierVersion} / ${item.classification.reasonCodes.join(", ")}`
                    : item.feedback.sessionId}
                </small>
              </div>
              {item.rule || createdRules[item.feedback.id] ? (
                <div className="feedback-rule-created">
                  <strong>ルール化済み</strong>
                  <span>
                    {(item.rule ?? createdRules[item.feedback.id]).keyword} /{" "}
                    {(item.rule ?? createdRules[item.feedback.id]).siteType ?? "All sites"}
                  </span>
                </div>
              ) : (
                <div className="feedback-rule-form">
                  <input
                    aria-label="Rule keyword"
                    placeholder="keyword to treat this way"
                    value={keywords[item.feedback.id] ?? ""}
                    onChange={(event) => {
                      setKeywords((current) => ({
                        ...current,
                        [item.feedback.id]: event.target.value
                      }));
                      setStatus((current) => ({ ...current, [item.feedback.id]: "idle" }));
                    }}
                  />
                  <button type="button" onClick={() => void createRule(item.feedback.id)}>
                    ルール化
                  </button>
                </div>
              )}
              {status[item.feedback.id] === "saved" ? (
                <p className="notice-text">feedback_suggestion として保存しました。</p>
              ) : null}
              {status[item.feedback.id] === "duplicate" ? (
                <p className="error-text">同じカテゴリ・サイト範囲のルールが既にあります。</p>
              ) : null}
              {status[item.feedback.id] === "error" ? (
                <p className="error-text">キーワードを入力してください。</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">まだ分類修正の履歴がありません。</p>
      )}
    </article>
  );
};

export const DashboardApp = () => {
  const [state, setState] = useState<DashboardState>({ status: "loading" });

  useEffect(() => {
    let isMounted = true;

    loadDashboardData()
      .then((data) => {
        if (isMounted) {
          setState({ status: "ready", data });
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "Dashboardを読み込めませんでした"
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (state.status === "loading") {
    return (
      <main className="dashboard-shell">
        <p className="eyebrow">Dashboard</p>
        <h1>読み込み中</h1>
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="dashboard-shell">
        <p className="eyebrow">Dashboard</p>
        <h1>取得失敗</h1>
        <p className="muted">{state.message}</p>
      </main>
    );
  }

  const { data } = state;
  const today = data.today;
  const todayDate = today?.date;
  const hasData = data.summaries.some((summary) => summary.totalActiveSeconds > 0);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>Mind Intake</h1>
          <p className="muted">過去7日分の情報摂取をまとめて確認できます。</p>
        </div>
        <div className="header-actions">
          <button type="button" onClick={() => openPage("report.html")}>
            Daily Report
          </button>
          <button className="secondary-button" type="button" onClick={openOptions}>
            Options
          </button>
        </div>
      </header>

      {!hasData ? (
        <section className="empty-state">
          <h2>まだ集計データがありません</h2>
          <p>対象サイトを閲覧すると、7日推移・サイト別内訳・カテゴリ傾向がここに表示されます。</p>
        </section>
      ) : null}

      <section className="metric-grid" aria-label="今日と7日間の概要">
        <article>
          <span>今日のカロリー</span>
          <strong>{formatCalorie(today?.totalMindCalorie ?? 0)}</strong>
        </article>
        <article>
          <span>今日の閲覧時間</span>
          <strong>{formatDuration(today?.totalActiveSeconds ?? 0)}</strong>
        </article>
        <article>
          <span>7日間カロリー</span>
          <strong>{formatCalorie(data.totalMindCalorie)}</strong>
        </article>
        <article>
          <span>7日間閲覧時間</span>
          <strong>{formatDuration(data.totalActiveSeconds)}</strong>
        </article>
      </section>

      <section className="dashboard-grid">
        <TodaySummaryCard today={today} />

        <AccuracyEvaluation data={data} />

        <article className="wide-panel">
          <h2>カロリー推移</h2>
          <TrendChart summaries={data.summaries} todayDate={todayDate} />
        </article>

        <SiteBreakdown siteBreakdown={data.siteBreakdown} />

        <div className="category-split">
          <CategoryBars title="Negative" scores={data.averageCategoryScores} categories={NEGATIVE_CATEGORY_KEYS} />
          <CategoryBars title="Positive" scores={data.averageCategoryScores} categories={POSITIVE_CATEGORY_KEYS} />
        </div>

        <CategoryCorrection
          classification={data.latestClassification}
          title="今日の最新分類を修正"
        />

        <FeedbackReview data={data} />
      </section>
    </main>
  );
};
