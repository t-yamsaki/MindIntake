import { useEffect, useState, type ChangeEvent } from "react";
import { PageNavigation } from "../components/PageNavigation";
import { classifyContent } from "../core/classifier/classifyContent";
import {
  createUserClassificationRule,
  findDuplicateClassificationRule,
  updateUserClassificationRule
} from "../core/classifier/customClassificationRules";
import {
  createDataFileName,
  createFeedbackCsvExport,
  createFeedbackJsonExport,
  createMindIntakeBackup,
  createRulesCsvExport,
  createRulesJsonExport,
  parseMindIntakeBackup,
  serializeJson
} from "../core/data/dataManagement";
import {
  CATEGORY_LABELS,
  NEGATIVE_CATEGORY_KEYS,
  POSITIVE_CATEGORY_KEYS,
  SITE_LABELS
} from "../core/reporting/displayLabels";
import {
  applyPrivacyConsent,
  EMPTY_TRACKING_CONSENT_SELECTIONS,
  hasCurrentPrivacyConsent,
  type TrackingConsentSelections
} from "../core/privacy/consent";
import { UNCONSENTED_BROWSING_STORAGE_KEYS } from "../core/privacy/dataMinimization";
import { createDefaultSettings } from "../core/settings/defaultSettings";
import {
  hasAiHostPermissions,
  removeAiHostPermissions,
  requestAiHostPermissions
} from "../core/settings/aiHostPermissions";
import { createCustomNewsDomain, upsertCustomNewsDomain } from "../core/settings/newsDomains";
import { removeAllOptionalHostPermissions } from "../core/settings/optionalHostPermissions";
import {
  updateNotificationSetting,
  type NotificationSettingKey
} from "../core/settings/notificationSettings";
import {
  RETENTION_DAY_OPTIONS,
  updateRetentionDaysSetting
} from "../core/settings/retentionSettings";
import {
  updateTrackingTargetSetting,
  type TrackingTargetSettingKey
} from "../core/settings/trackingTargets";
import {
  SITE_BIAS_DELTAS,
  SITE_BIAS_SITE_TYPES,
  upsertSiteCategoryBias
} from "../core/settings/siteCategoryBiases";
import {
  clearActivityData,
  clearAllMindIntakeData,
  deleteUserClassificationRule,
  getClassificationFeedback,
  getOrCreateSettings,
  getUserClassificationRules,
  replaceUserClassificationRules,
  saveSettings,
  saveUserClassificationRule
} from "../core/storage/repositories";
import type {
  CategoryScores,
  IntakeCategory,
  MindIntakeMessage,
  SiteType,
  UserClassificationRule,
  UserSettings
} from "../shared/types";

type OptionsState =
  | { status: "loading" }
  | {
      status: "ready";
      settings: UserSettings;
      rules: UserClassificationRule[];
      message?: string;
      error?: string;
    };

const CUSTOM_RULE_CATEGORIES: IntakeCategory[] = [
  ...NEGATIVE_CATEGORY_KEYS,
  ...POSITIVE_CATEGORY_KEYS
];
const BIAS_CATEGORIES = CUSTOM_RULE_CATEGORIES as (keyof CategoryScores)[];

const TRACKING_TOGGLES: {
  key: TrackingTargetSettingKey;
  consentKey: keyof TrackingConsentSelections;
  label: string;
  description: string;
}[] = [
  {
    key: "xTrackingEnabled",
    consentKey: "x",
    label: "X / Twitter",
    description: "Posts and timelines on x.com and twitter.com"
  },
  {
    key: "youtubeTrackingEnabled",
    consentKey: "youtube",
    label: "YouTube",
    description: "Videos and watch pages on youtube.com"
  },
  {
    key: "aiTrackingEnabled",
    consentKey: "ai",
    label: "AI tools",
    description: "ChatGPT and Gemini sessions"
  },
  {
    key: "newsTrackingEnabled",
    consentKey: "news",
    label: "News tracking",
    description: "Only domains added and permitted below"
  }
];

const requestOriginPermission = (originPattern: string): Promise<boolean> =>
  chrome.permissions.request({ origins: [originPattern] });

const sendRuntimeMessage = (message: MindIntakeMessage): void => {
  chrome.runtime.sendMessage(message).catch(() => {
    // The background worker also checks settings on later extension events.
  });
};

const notifyNewsDomainsChanged = (): void => {
  sendRuntimeMessage({ type: "MI_NEWS_DOMAINS_CHANGED" });
};

const notifySettingsChanged = (): void => {
  sendRuntimeMessage({ type: "MI_SETTINGS_CHANGED" });
};

const downloadTextFile = (fileName: string, content: string, mimeType: string): void => {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

export const OptionsApp = () => {
  const [state, setState] = useState<OptionsState>({ status: "loading" });
  const [domainInput, setDomainInput] = useState("");
  const [ruleInputs, setRuleInputs] = useState<Record<string, string>>({});
  const [ruleSites, setRuleSites] = useState<
    Record<string, Exclude<SiteType, "other"> | "all">
  >({});
  const [previewText, setPreviewText] = useState("");
  const [previewSiteType, setPreviewSiteType] = useState<Exclude<SiteType, "other">>("ai");
  const [biasCategories, setBiasCategories] = useState<Record<string, keyof CategoryScores>>({});
  const [pendingDelete, setPendingDelete] = useState<"activity" | "all">();
  const [consentSelections, setConsentSelections] = useState<TrackingConsentSelections>(
    EMPTY_TRACKING_CONSENT_SELECTIONS
  );

  useEffect(() => {
    let isMounted = true;

    Promise.all([
      getOrCreateSettings(),
      getUserClassificationRules(),
      hasAiHostPermissions()
    ])
      .then(async ([loadedSettings, rules, hasAiAccess]) => {
        const settings =
          loadedSettings.aiTrackingEnabled &&
          (!loadedSettings.aiHostAccessGrantedAt || !hasAiAccess)
            ? {
                ...loadedSettings,
                aiTrackingEnabled: false,
                aiHostAccessGrantedAt: undefined,
                updatedAt: new Date().toISOString()
              }
            : loadedSettings;

        if (settings !== loadedSettings) {
          await saveSettings(settings);
          notifySettingsChanged();
        }

        if (!hasCurrentPrivacyConsent(settings)) {
          await chrome.storage.local.remove([...UNCONSENTED_BROWSING_STORAGE_KEYS]);
        }

        if (isMounted) {
          setState({ status: "ready", settings, rules });
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setState({
            status: "ready",
            settings: createDefaultSettings(new Date().toISOString()),
            rules: [],
            error: error instanceof Error ? error.message : "Settings could not be loaded"
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const acceptPrivacyConsent = async (): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    const acceptedAt = new Date().toISOString();
    let aiAccessGranted = false;

    try {
      aiAccessGranted = consentSelections.ai
        ? await requestAiHostPermissions()
        : false;
      if (!consentSelections.ai) {
        await removeAiHostPermissions();
      }
      const effectiveSelections = {
        ...consentSelections,
        ai: consentSelections.ai && aiAccessGranted
      };
      const settings = applyPrivacyConsent(
        state.settings,
        effectiveSelections,
        acceptedAt
      );

      await saveSettings(settings);
      notifySettingsChanged();
      setState({
        status: "ready",
        settings,
        rules: state.rules,
        message: aiAccessGranted || !consentSelections.ai
          ? "プライバシー設定を保存しました"
          : "プライバシー設定を保存しました。AI toolsはChrome権限が許可されなかったためオフです",
        error: undefined
      });
    } catch (error: unknown) {
      if (aiAccessGranted) {
        await removeAiHostPermissions().catch(() => false);
      }
      setState({
        ...state,
        error: error instanceof Error ? error.message : "同意設定を保存できませんでした",
        message: undefined
      });
    }
  };

  const updateGlobalTracking = async (trackingEnabled: boolean): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    const settings = {
      ...state.settings,
      trackingEnabled,
      updatedAt: new Date().toISOString()
    };

    try {
      await saveSettings(settings);
      notifySettingsChanged();
      setState({
        status: "ready",
        settings,
        rules: state.rules,
        message: trackingEnabled ? "計測を再開しました" : "計測を停止しました",
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "計測設定を保存できませんでした",
        message: undefined
      });
    }
  };

  const updateTrackingToggle = async (
    key: TrackingTargetSettingKey,
    enabled: boolean
  ): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    let aiAccessGranted = false;

    try {
      if (key === "aiTrackingEnabled") {
        if (enabled) {
          aiAccessGranted = await requestAiHostPermissions();

          if (!aiAccessGranted) {
            setState({
              ...state,
              error: "AI toolsのChrome権限が許可されなかったため、計測はオフのままです",
              message: undefined
            });
            return;
          }
        } else {
          await removeAiHostPermissions();
        }
      }

      const updatedAt = new Date().toISOString();
      const settings = {
        ...updateTrackingTargetSetting(state.settings, key, enabled, updatedAt),
        ...(key === "aiTrackingEnabled"
          ? { aiHostAccessGrantedAt: enabled ? updatedAt : undefined }
          : {})
      };

      await saveSettings(settings);
      notifySettingsChanged();
      setState({
        status: "ready",
        settings,
        rules: state.rules,
        message: "Tracking target settings saved",
        error: undefined
      });
    } catch (error: unknown) {
      if (key === "aiTrackingEnabled" && enabled && aiAccessGranted) {
        await removeAiHostPermissions().catch(() => false);
      }
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Tracking target settings could not be saved",
        message: undefined
      });
    }
  };

  const updateRetentionDays = async (dataRetentionDays: number): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    const settings = updateRetentionDaysSetting(
      state.settings,
      dataRetentionDays,
      new Date().toISOString()
    );

    try {
      await saveSettings(settings);
      notifySettingsChanged();
      setState({
        status: "ready",
        settings,
        rules: state.rules,
        message: "Data retention settings saved",
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Data retention settings could not be saved",
        message: undefined
      });
    }
  };

  const updateNotificationToggle = async (
    key: NotificationSettingKey,
    enabled: boolean
  ): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    const settings = updateNotificationSetting(
      state.settings,
      key,
      enabled,
      new Date().toISOString()
    );

    try {
      await saveSettings(settings);
      notifySettingsChanged();
      setState({
        status: "ready",
        settings,
        rules: state.rules,
        message: "Notification settings saved",
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error:
          error instanceof Error
            ? error.message
            : "Notification settings could not be saved",
        message: undefined
      });
    }
  };

  const exportFeedback = async (format: "json" | "csv"): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    try {
      const now = new Date();
      const feedback = await getClassificationFeedback();
      const content =
        format === "json"
          ? createFeedbackJsonExport(feedback, now.toISOString())
          : createFeedbackCsvExport(feedback);

      downloadTextFile(
        createDataFileName("feedback", format, now),
        content,
        format === "json" ? "application/json" : "text/csv"
      );
      setState({ ...state, message: `Feedback ${format.toUpperCase()} exported`, error: undefined });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Feedback could not be exported",
        message: undefined
      });
    }
  };

  const exportRules = (format: "json" | "csv"): void => {
    if (state.status !== "ready") {
      return;
    }

    const now = new Date();
    const content =
      format === "json"
        ? createRulesJsonExport(state.rules, now.toISOString())
        : createRulesCsvExport(state.rules);

    downloadTextFile(
      createDataFileName("rules", format, now),
      content,
      format === "json" ? "application/json" : "text/csv"
    );
    setState({ ...state, message: `Rules ${format.toUpperCase()} exported`, error: undefined });
  };

  const exportBackup = (): void => {
    if (state.status !== "ready") {
      return;
    }

    const now = new Date();
    const backup = createMindIntakeBackup(state.settings, state.rules, now.toISOString());
    downloadTextFile(
      createDataFileName("backup", "json", now),
      serializeJson(backup),
      "application/json"
    );
    setState({ ...state, message: "Settings and rules backup exported", error: undefined });
  };

  const importBackup = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.currentTarget;
    const file = input.files?.[0];

    if (state.status !== "ready" || !file) {
      return;
    }

    try {
      const backup = parseMindIntakeBackup(await file.text(), new Date().toISOString());
      await removeAllOptionalHostPermissions();
      await replaceUserClassificationRules(backup.rules);
      await saveSettings(backup.settings);
      notifyNewsDomainsChanged();
      notifySettingsChanged();
      setState({
        status: "ready",
        settings: backup.settings,
        rules: backup.rules,
        message: "Settings and rules restored. Site permissions need approval again.",
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Backup could not be imported",
        message: undefined
      });
    } finally {
      input.value = "";
    }
  };

  const deleteLocalData = async (scope: "activity" | "all"): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    try {
      if (scope === "all") {
        await removeAllOptionalHostPermissions();
      }
      await chrome.storage.local.clear();

      if (scope === "activity") {
        await clearActivityData();
        notifySettingsChanged();
        setPendingDelete(undefined);
        setState({
          ...state,
          message: "Browsing, classification, report, and feedback data deleted",
          error: undefined
        });
        return;
      }

      await clearAllMindIntakeData();
      const settings = createDefaultSettings(new Date().toISOString());
      await saveSettings(settings);
      notifyNewsDomainsChanged();
      notifySettingsChanged();
      setPendingDelete(undefined);
      setState({
        status: "ready",
        settings,
        rules: [],
        message: "All local Mind Intake data reset",
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Local data could not be deleted",
        message: undefined
      });
    }
  };

  const addNewsDomain = async (domain: string): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    try {
      const entry = createCustomNewsDomain(domain, new Date().toISOString());
      const granted = await requestOriginPermission(entry.originPattern);

      if (!granted) {
        setState({
          ...state,
          error: "Chrome permission request was cancelled",
          message: undefined
        });
        return;
      }

      const settings = upsertCustomNewsDomain(state.settings, entry);
      await saveSettings(settings);
      notifyNewsDomainsChanged();
      setDomainInput("");
      setState({
        status: "ready",
        settings,
        rules: state.rules,
        message: `${entry.domain} added`,
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "News domain could not be added",
        message: undefined
      });
    }
  };

  const addClassificationRule = async (category: IntakeCategory): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    const keyword = ruleInputs[category]?.trim();
    const selectedSite = ruleSites[category] ?? "all";
    const siteType = selectedSite === "all" ? undefined : selectedSite;

    if (!keyword) {
      setState({ ...state, error: "Keyword is required", message: undefined });
      return;
    }

    if (
      findDuplicateClassificationRule(state.rules, {
        category,
        keyword,
        siteType
      })
    ) {
      setState({
        ...state,
        error: "同じカテゴリ・サイト範囲のキーワードが既にあります",
        message: undefined
      });
      return;
    }

    try {
      const rule = createUserClassificationRule(
        {
          category,
          keyword,
          matchType: "contains",
          siteType,
          enabled: true,
          source: "manual"
        },
        new Date().toISOString()
      );

      await saveUserClassificationRule(rule);
      notifySettingsChanged();
      setRuleInputs((current) => ({ ...current, [category]: "" }));
      setState({
        status: "ready",
        settings: state.settings,
        rules: [...state.rules, rule],
        message: `${CATEGORY_LABELS[category]} keyword added`,
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Classification rule could not be saved",
        message: undefined
      });
    }
  };

  const updateClassificationRule = async (
    rule: UserClassificationRule,
    changes: Partial<Pick<UserClassificationRule, "enabled" | "siteType">>
  ): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    const updated = updateUserClassificationRule(
      rule,
      changes,
      new Date().toISOString()
    );

    if (
      findDuplicateClassificationRule(
        state.rules,
        {
          category: updated.category,
          keyword: updated.keyword,
          siteType: updated.siteType
        },
        updated.id
      )
    ) {
      setState({
        ...state,
        error: "変更先に同じキーワードのルールがあります",
        message: undefined
      });
      return;
    }

    try {
      await saveUserClassificationRule(updated);
      notifySettingsChanged();
      setState({
        status: "ready",
        settings: state.settings,
        rules: state.rules.map((entry) => (entry.id === updated.id ? updated : entry)),
        message: "Classification rule updated",
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Classification rule could not be updated",
        message: undefined
      });
    }
  };

  const deleteClassificationRule = async (ruleId: string): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    try {
      await deleteUserClassificationRule(ruleId);
      notifySettingsChanged();
      setState({
        status: "ready",
        settings: state.settings,
        rules: state.rules.filter((rule) => rule.id !== ruleId),
        message: "Classification keyword deleted",
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Classification rule could not be deleted",
        message: undefined
      });
    }
  };

  const updateSiteBias = async (
    siteType: Exclude<SiteType, "other">,
    scoreDelta: number
  ): Promise<void> => {
    if (state.status !== "ready") {
      return;
    }

    const category = biasCategories[siteType] ?? "anxiety";
    const settings = upsertSiteCategoryBias(
      state.settings,
      siteType,
      category,
      scoreDelta,
      new Date().toISOString()
    );

    try {
      await saveSettings(settings);
      notifySettingsChanged();
      setState({
        status: "ready",
        settings,
        rules: state.rules,
        message: "Site bias settings saved",
        error: undefined
      });
    } catch (error: unknown) {
      setState({
        ...state,
        error: error instanceof Error ? error.message : "Site bias settings could not be saved",
        message: undefined
      });
    }
  };

  if (state.status === "loading") {
    return (
      <main className="options-shell">
        <p className="eyebrow">Options</p>
        <h1>Loading</h1>
      </main>
    );
  }

  if (!hasCurrentPrivacyConsent(state.settings)) {
    return (
      <main className="options-shell onboarding-shell">
        <header>
          <p className="eyebrow">First setup</p>
          <h1>Mind Intakeを始める前に</h1>
          <p className="onboarding-lead">
            計測対象と端末内でのデータ利用を確認し、同意した場合だけ記録を開始します。
          </p>
        </header>

        <section className="section privacy-summary">
          <h2>データの扱い</h2>
          <ul className="privacy-points">
            <li>
              <strong>対象サイト</strong>
              <span>X / Twitter、YouTube、登録したニュースサイト、ChatGPT・Geminiから選べます。</span>
            </li>
            <li>
              <strong>端末内で処理</strong>
              <span>閲覧時間と分類結果はこのブラウザ内だけに保存し、外部サービスへ送信しません。</span>
            </li>
            <li>
              <strong>本文は保持しない</strong>
              <span>AI会話を含む表示テキストは分類時に端末内で読み取りますが、本文やページタイトルは保存しません。</span>
            </li>
            <li>
              <strong>保持と削除</strong>
              <span>初期の保持期間は30日です。Optionsで変更でき、活動データまたは全データをいつでも削除できます。</span>
            </li>
          </ul>
        </section>

        <section className="section">
          <h2>計測するサイトを選択</h2>
          <p className="muted">
            AI toolsは初期状態でオフです。選択するとChatGPT・Geminiへのアクセス許可をChromeが確認します。
          </p>
          <div className="toggle-list consent-targets">
            {TRACKING_TOGGLES.map((toggle) => (
              <label className="toggle-row" key={toggle.key}>
                <span>
                  <strong>{toggle.label}</strong>
                  <small>{toggle.description}</small>
                </span>
                <input
                  aria-label={`${toggle.label} consent`}
                  type="checkbox"
                  checked={consentSelections[toggle.consentKey]}
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setConsentSelections((current) => ({
                      ...current,
                      [toggle.consentKey]: checked
                    }));
                  }}
                />
              </label>
            ))}
          </div>
        </section>

        <button className="consent-button" type="button" onClick={() => void acceptPrivacyConsent()}>
          内容に同意して設定を保存
        </button>
        <p className="consent-note">同意するまでは本文抽出・閲覧記録・通知を行いません。</p>
        {state.error ? <p className="error-text">{state.error}</p> : null}
      </main>
    );
  }

  return (
    <main className="options-shell">
      <PageNavigation current="options" />
      <header>
        <p className="eyebrow">Options</p>
        <h1>Mind Intake</h1>
      </header>

      <section className="section">
        <h2>Tracking targets</h2>
        <div className="toggle-list">
          <label className="toggle-row global-toggle-row">
            <span>
              <strong>All tracking</strong>
              <small>Pause or resume every selected tracking target</small>
            </span>
            <input
              aria-label="All tracking"
              type="checkbox"
              checked={state.settings.trackingEnabled}
              onChange={(event) => void updateGlobalTracking(event.currentTarget.checked)}
            />
          </label>
          {TRACKING_TOGGLES.map((toggle) => (
            <label className="toggle-row" key={toggle.key}>
              <span>
                <strong>{toggle.label}</strong>
                <small>{toggle.description}</small>
              </span>
              <input
                aria-label={`${toggle.label} tracking`}
                type="checkbox"
                checked={state.settings[toggle.key]}
                disabled={!state.settings.trackingEnabled}
                onChange={(event) =>
                  void updateTrackingToggle(toggle.key, event.currentTarget.checked)
                }
              />
            </label>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>Data retention</h2>
        <div className="segmented-control" role="group" aria-label="Data retention days">
          {RETENTION_DAY_OPTIONS.map((days) => (
            <button
              className={state.settings.dataRetentionDays === days ? "selected" : ""}
              key={days}
              type="button"
              onClick={() => void updateRetentionDays(days)}
            >
              {days} days
            </button>
          ))}
        </div>
        <p className="muted">Older local records are deleted by the retention cleanup.</p>
      </section>

      <section className="section">
        <h2>Data management</h2>
        <div className="data-management-group">
          <div>
            <strong>Feedback export</strong>
            <p className="muted">Export classification corrections for review.</p>
          </div>
          <div className="data-action-row">
            <button type="button" onClick={() => void exportFeedback("json")}>
              JSON
            </button>
            <button type="button" onClick={() => void exportFeedback("csv")}>
              CSV
            </button>
          </div>
        </div>

        <div className="data-management-group">
          <div>
            <strong>Rules export</strong>
            <p className="muted">Export custom classification rules.</p>
          </div>
          <div className="data-action-row">
            <button type="button" onClick={() => exportRules("json")}>
              JSON
            </button>
            <button type="button" onClick={() => exportRules("csv")}>
              CSV
            </button>
          </div>
        </div>

        <div className="data-management-group">
          <div>
            <strong>Settings and rules backup</strong>
            <p className="muted">
              Import replaces current settings and rules. Chrome site permissions are not included.
            </p>
          </div>
          <div className="data-action-row">
            <button type="button" onClick={exportBackup}>
              Download backup
            </button>
            <label className="file-button">
              Import backup
              <input type="file" accept="application/json,.json" onChange={importBackup} />
            </label>
          </div>
        </div>

        <div className="data-management-group danger-zone">
          <div>
            <strong>Delete local data</strong>
            <p className="muted">
              Activity deletion keeps settings and rules. Full reset removes everything.
            </p>
          </div>
          {pendingDelete ? (
            <div className="delete-confirmation" role="alert">
              <p>
                {pendingDelete === "activity"
                  ? "Delete all activity, reports, classifications, and feedback?"
                  : "Reset all local Mind Intake data, including settings and rules?"}
              </p>
              <div className="data-action-row">
                <button
                  className="danger-button"
                  type="button"
                  onClick={() => void deleteLocalData(pendingDelete)}
                >
                  Confirm delete
                </button>
                <button
                  className="secondary-button compact-button"
                  type="button"
                  onClick={() => setPendingDelete(undefined)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="data-action-row">
              <button
                className="danger-button"
                type="button"
                onClick={() => setPendingDelete("activity")}
              >
                Delete activity data
              </button>
              <button
                className="danger-outline-button"
                type="button"
                onClick={() => setPendingDelete("all")}
              >
                Reset all data
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <h2>Notifications</h2>
        <div className="toggle-list">
          <label className="toggle-row">
            <span>
              <strong>Daily Report notification</strong>
              <small>Show a once-per-day notification after the report is ready</small>
            </span>
            <input
              aria-label="Daily Report notification"
              type="checkbox"
              checked={state.settings.dailyReportNotificationEnabled ?? true}
              onChange={(event) =>
                void updateNotificationToggle(
                  "dailyReportNotificationEnabled",
                  event.currentTarget.checked
                )
              }
            />
          </label>
          <label className="toggle-row">
            <span>
              <strong>High calorie notification</strong>
              <small>Warn when today's information intake gets unusually heavy</small>
            </span>
            <input
              aria-label="High calorie notification"
              type="checkbox"
              checked={state.settings.highCalorieNotificationEnabled ?? true}
              onChange={(event) =>
                void updateNotificationToggle(
                  "highCalorieNotificationEnabled",
                  event.currentTarget.checked
                )
              }
            />
          </label>
          <label className="toggle-row">
            <span>
              <strong>Long session notification</strong>
              <small>Warn when the current active session keeps running too long</small>
            </span>
            <input
              aria-label="Long session notification"
              type="checkbox"
              checked={state.settings.longSessionNotificationEnabled ?? true}
              onChange={(event) =>
                void updateNotificationToggle(
                  "longSessionNotificationEnabled",
                  event.currentTarget.checked
                )
              }
            />
          </label>
        </div>
      </section>

      <section className="section">
        <h2>Classification keywords</h2>
        <p className="muted">追加したキーワードは今後の分類に補正ルールとして反映されます。</p>
        <div className="rule-category-list">
          {CUSTOM_RULE_CATEGORIES.map((category) => {
            const rules = state.rules.filter((rule) => rule.category === category);

            return (
              <section className="rule-category" key={category}>
                <h3>{CATEGORY_LABELS[category]}</h3>
                <div className="rule-form">
                  <input
                    aria-label={`${CATEGORY_LABELS[category]} keyword`}
                    placeholder="keyword"
                    value={ruleInputs[category] ?? ""}
                    onChange={(event) =>
                      setRuleInputs((current) => ({
                        ...current,
                        [category]: event.target.value
                      }))
                    }
                  />
                  <select
                    aria-label={`${CATEGORY_LABELS[category]} site scope`}
                    value={ruleSites[category] ?? "all"}
                    onChange={(event) =>
                      setRuleSites((current) => ({
                        ...current,
                        [category]: event.target.value as Exclude<SiteType, "other"> | "all"
                      }))
                    }
                  >
                    <option value="all">All sites</option>
                    {SITE_BIAS_SITE_TYPES.map((siteType) => (
                      <option key={siteType} value={siteType}>
                        {SITE_LABELS[siteType]}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => void addClassificationRule(category)}>
                    Add
                  </button>
                </div>
                {rules.length > 0 ? (
                  <ul className="keyword-list">
                    {rules.map((rule) => (
                      <li className={rule.enabled ? "" : "is-disabled"} key={rule.id}>
                        <div className="keyword-rule-main">
                          <label className="rule-enabled-toggle">
                            <input
                              aria-label={`${rule.keyword} enabled`}
                              type="checkbox"
                              checked={rule.enabled}
                              onChange={(event) =>
                                void updateClassificationRule(rule, {
                                  enabled: event.currentTarget.checked
                                })
                              }
                            />
                            <strong>{rule.keyword}</strong>
                          </label>
                          <span className="rule-source">
                            {rule.source === "manual" ? "Manual" : "Feedback suggestion"}
                          </span>
                        </div>
                        <div className="keyword-rule-actions">
                          <select
                            aria-label={`${rule.keyword} site scope`}
                            value={rule.siteType ?? "all"}
                            onChange={(event) =>
                              void updateClassificationRule(rule, {
                                siteType:
                                  event.target.value === "all"
                                    ? undefined
                                    : (event.target.value as Exclude<SiteType, "other">)
                              })
                            }
                          >
                            <option value="all">All sites</option>
                            {SITE_BIAS_SITE_TYPES.map((siteType) => (
                              <option key={siteType} value={siteType}>
                                {SITE_LABELS[siteType]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void deleteClassificationRule(rule.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">No custom keywords yet.</p>
                )}
              </section>
            );
          })}
        </div>
      </section>

      <section className="section">
        <h2>Rule preview</h2>
        <div className="preview-form">
          <select
            aria-label="Preview site type"
            value={previewSiteType}
            onChange={(event) =>
              setPreviewSiteType(event.target.value as Exclude<SiteType, "other">)
            }
          >
            {SITE_BIAS_SITE_TYPES.map((siteType) => (
              <option key={siteType} value={siteType}>
                {SITE_LABELS[siteType]}
              </option>
            ))}
          </select>
          <textarea
            aria-label="Preview text"
            placeholder="分類を確認したいテキストを入力"
            value={previewText}
            onChange={(event) => setPreviewText(event.target.value)}
          />
        </div>
        {(() => {
          const preview = classifyContent(
            { title: "", textSnippet: previewText, siteType: previewSiteType },
            {
              customRules: state.rules.filter((rule) => rule.enabled),
              siteCategoryBiases: state.settings.siteCategoryBiases ?? []
            }
          );

          return (
            <div className="preview-result">
              <strong>{preview.categories.map((category) => CATEGORY_LABELS[category]).join(" / ")}</strong>
              <small>confidence {Math.round(preview.confidence * 100)}%</small>
              <ul>
                {preview.reasonCodes.length > 0 ? (
                  preview.reasonCodes.map((reasonCode) => <li key={reasonCode}>{reasonCode}</li>)
                ) : (
                  <li>reasonCodesなし</li>
                )}
              </ul>
            </div>
          );
        })()}
      </section>

      <section className="section">
        <h2>Site category bias</h2>
        <p className="muted">サイトごとに特定カテゴリを少し強め/弱めに補正します。</p>
        <div className="site-bias-list">
          {SITE_BIAS_SITE_TYPES.map((siteType) => {
            const selectedCategory = biasCategories[siteType] ?? "anxiety";
            const activeBias = (state.settings.siteCategoryBiases ?? []).find(
              (bias) => bias.siteType === siteType && bias.category === selectedCategory
            );

            return (
              <div className="site-bias-row" key={siteType}>
                <strong>{SITE_LABELS[siteType]}</strong>
                <select
                  aria-label={`${SITE_LABELS[siteType]} bias category`}
                  value={selectedCategory}
                  onChange={(event) =>
                    setBiasCategories((current) => ({
                      ...current,
                      [siteType]: event.target.value as keyof CategoryScores
                    }))
                  }
                >
                  {BIAS_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </select>
                <div className="bias-buttons" role="group" aria-label={`${SITE_LABELS[siteType]} bias`}>
                  {SITE_BIAS_DELTAS.map((delta) => (
                    <button
                      className={(activeBias?.scoreDelta ?? 0) === delta ? "selected" : ""}
                      key={delta}
                      type="button"
                      onClick={() => void updateSiteBias(siteType, delta)}
                    >
                      {delta === 0 ? "Off" : delta > 0 ? "+10" : "-10"}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section">
        <h2>News sites</h2>
        <div className="domain-form">
          <input
            aria-label="News domain"
            placeholder="example-news.com"
            value={domainInput}
            onChange={(event) => setDomainInput(event.target.value)}
          />
          <button type="button" onClick={() => void addNewsDomain(domainInput)}>
            Add
          </button>
        </div>
        <p className="muted">
          入力したHTTPSドメインだけをChromeへ要求し、許可されたサイトだけを計測します。
        </p>
      </section>

      <section className="section">
        <h2>Registered domains</h2>
        {state.settings.customNewsDomains.length > 0 ? (
          <ul>
            {state.settings.customNewsDomains.map((entry) => (
              <li key={entry.domain}>
                <span>{entry.domain}</span>
                <strong>{entry.enabled ? "ON" : "OFF"}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No news sites have been added yet.</p>
        )}
      </section>

      {state.message ? <p className="notice">{state.message}</p> : null}
      {state.error ? <p className="error-text">{state.error}</p> : null}
    </main>
  );
};
