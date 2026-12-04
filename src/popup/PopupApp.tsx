import { useEffect, useState } from "react";
import {
  formatDuration,
  summarizeBrowsingSessions,
  type DailyBrowsingSummary
} from "../core/reporting/dailyBrowsingSummary";
import { latestClassification } from "../core/feedback/classificationFeedback";
import {
  CATEGORY_LABELS,
  summarizeClassifications,
  type CategorySummary
} from "../core/reporting/categorySummary";
import {
  getBrowsingSessionsByStartedAtRange,
  getClassificationsByCreatedAtRange,
  getOrCreateSettings
} from "../core/storage/repositories";
import { getLocalDayRange } from "../core/time/localDate";
import { getOrGenerateDailySummary } from "../core/reporting/generateDailySummary";
import { hasCurrentPrivacyConsent } from "../core/privacy/consent";
import { UNCONSENTED_BROWSING_STORAGE_KEYS } from "../core/privacy/dataMinimization";
import { CategoryCorrection } from "../components/CategoryCorrection";
import type { ClassificationResult, DailySummary } from "../shared/types";
import { getCurrentSessionContribution } from "./trackerStateStorage";

type PopupState =
  | { status: "loading" }
  | {
      status: "ready";
      browsing: DailyBrowsingSummary;
      categories: CategorySummary;
      dailySummary?: DailySummary;
      latestClassification?: ClassificationResult;
      setupRequired: boolean;
    }
  | { status: "error"; message: string };

type PopupData = {
  browsing: DailyBrowsingSummary;
  categories: CategorySummary;
  dailySummary?: DailySummary;
  latestClassification?: ClassificationResult;
  setupRequired: boolean;
};

const loadTodaySummary = async (): Promise<PopupData> => {
  const settings = await getOrCreateSettings();

  if (!hasCurrentPrivacyConsent(settings)) {
    await chrome.storage.local.remove([...UNCONSENTED_BROWSING_STORAGE_KEYS]);

    return {
      browsing: summarizeBrowsingSessions([]),
      categories: summarizeClassifications([]),
      setupRequired: true
    };
  }

  const { startIso, endIso } = getLocalDayRange();
  const [sessions, classifications, dailySummary, currentSession] = await Promise.all([
    getBrowsingSessionsByStartedAtRange(startIso, endIso),
    getClassificationsByCreatedAtRange(startIso, endIso),
    getOrGenerateDailySummary(),
    getCurrentSessionContribution()
  ]);

  return {
    browsing: summarizeBrowsingSessions(sessions, currentSession),
    categories: summarizeClassifications(classifications),
    dailySummary,
    latestClassification: latestClassification(classifications),
    setupRequired: false
  };
};

const formatCalorie = (value: number): string => `${Math.round(value)} kcal`;

export const PopupApp = () => {
  const [state, setState] = useState<PopupState>({ status: "loading" });

  useEffect(() => {
    let isMounted = true;

    loadTodaySummary()
      .then((data) => {
        if (isMounted) {
          setState({ status: "ready", ...data });
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "閲覧時間を読み込めませんでした"
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const totalActiveSeconds =
    state.status === "ready" ? state.browsing.totalActiveSeconds : undefined;
  const sessionCount = state.status === "ready" ? state.browsing.sessionCount : undefined;
  const classificationCount =
    state.status === "ready" ? state.categories.classificationCount : undefined;
  const totalMindCalorie =
    state.status === "ready" ? state.dailySummary?.totalMindCalorie : undefined;

  const openDailyReport = (): void => {
    chrome.tabs.create({ url: chrome.runtime.getURL("report.html") });
  };

  const openDashboard = (): void => {
    chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
  };

  const openOptions = (): void => {
    chrome.runtime.openOptionsPage();
  };

  return (
    <main className="popup-shell">
      <section className="summary">
        <p className="eyebrow">Today</p>
        <h1>Mind Intake</h1>
        <p className="calorie">
          {state.status === "loading" && "読み込み中"}
          {state.status === "error" && "取得失敗"}
          {typeof totalMindCalorie === "number" && formatCalorie(totalMindCalorie)}
          {state.status === "ready" && typeof totalMindCalorie !== "number" && "0 kcal"}
        </p>
        <p className="caption">
          {state.status === "ready" && sessionCount === 0
            ? "今日はまだ記録された閲覧セッションがありません。"
            : "今日の情報摂取カロリーです。"}
        </p>
      </section>

      {state.status === "ready" && state.setupRequired ? (
        <section className="setup-panel" aria-label="初回設定">
          <strong>計測はまだ開始されていません</strong>
          <p>データの扱いを確認し、計測するサイトを選択してください。</p>
          <button type="button" onClick={openOptions}>初回設定を開く</button>
        </section>
      ) : null}

      {state.status !== "ready" || !state.setupRequired ? (
        <>
          <section className="panel" aria-label="今日の閲覧時間">
        <div>
          <span className="label">閲覧時間</span>
          <strong>
            {typeof totalActiveSeconds === "number" ? formatDuration(totalActiveSeconds) : "-"}
          </strong>
        </div>
        <div>
          <span className="label">セッション数</span>
          <strong>{typeof sessionCount === "number" ? `${sessionCount}件` : "-"}</strong>
        </div>
        <div>
          <span className="label">進行中</span>
          <strong>
            {state.status === "ready"
              ? formatDuration(state.browsing.currentSessionActiveSeconds)
              : "-"}
          </strong>
        </div>
        <div>
          <span className="label">X / Twitter</span>
          <strong>
            {state.status === "ready"
              ? formatDuration(state.browsing.siteBreakdownSeconds.x ?? 0)
              : "-"}
          </strong>
        </div>
        <div>
          <span className="label">YouTube</span>
          <strong>
            {state.status === "ready"
              ? formatDuration(state.browsing.siteBreakdownSeconds.youtube ?? 0)
              : "-"}
          </strong>
        </div>
        <div>
          <span className="label">AI tools</span>
          <strong>
            {state.status === "ready"
              ? formatDuration(state.browsing.siteBreakdownSeconds.ai ?? 0)
              : "-"}
          </strong>
        </div>
          </section>

          <section className="panel category-panel" aria-label="今日の分類傾向">
        <div>
          <span className="label">現在ページ</span>
          <strong>{state.status === "ready" ? state.categories.latestCategoryLabel : "-"}</strong>
        </div>
        <div>
          <span className="label">高負荷</span>
          <strong>
            {state.status === "ready"
              ? state.categories.negativeTop?.label ?? CATEGORY_LABELS.neutral
              : "-"}
          </strong>
        </div>
        <div>
          <span className="label">ポジティブ</span>
          <strong>
            {state.status === "ready"
              ? state.categories.positiveTop?.label ?? CATEGORY_LABELS.neutral
              : "-"}
          </strong>
        </div>
        <div>
          <span className="label">分類数</span>
          <strong>{typeof classificationCount === "number" ? `${classificationCount}件` : "-"}</strong>
        </div>
          </section>

          {state.status === "ready" ? (
            <CategoryCorrection
              classification={state.latestClassification}
              title="分類を修正"
            />
          ) : null}

          <button className="report-button" type="button" onClick={openDailyReport}>
            Daily Report
          </button>
          <button className="secondary-report-button" type="button" onClick={openDashboard}>
            Dashboard
          </button>
        </>
      ) : null}

      <button className="secondary-report-button" type="button" onClick={openOptions}>
        Options
      </button>

      {state.status === "error" ? <p className="error-text">{state.message}</p> : null}
    </main>
  );
};
