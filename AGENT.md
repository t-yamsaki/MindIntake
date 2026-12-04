# Mind Intake 開発エージェント指示書

このドキュメントは、Codex / Claude Code / Cursor / その他AIコーディングエージェントに Mind Intake を実装させるための作業指示書である。

---

## 1. プロジェクト概要

Mind Intake は、SNS・YouTube・ユーザーが登録・許可したニュースサイトの閲覧時間とコンテンツ特徴をもとに、ユーザーの“情報摂取カロリー”を可視化するChrome拡張である。

MVPでは以下を実装する。

1. X / YouTube / ChatGPT / Gemini / ユーザーが登録・許可したニュースサイトの閲覧時間を記録
2. ページ・投稿をカテゴリ分類
3. 今日の情報摂取カロリーを表示
4. 炎上・比較・不安・学習・創造性・偶然性をスコア化
5. 1日の終わりにレポート
6. 翌日のおすすめ摂取方針を提案

---

## 2. 開発方針

### 2.1 最優先事項

以下を優先する。

1. プライバシー
2. MVPとして動くこと
3. Chrome拡張として安定すること
4. 分類・スコアリングロジックが後から差し替え可能であること
5. UIがシンプルで理解しやすいこと

### 2.2 やってはいけないこと

- ユーザーの許可なく外部APIへ本文やURL履歴を送信しない
- `*://*/*` のような広すぎるhost permissionを安易に使わない
- DM、メール、フォーム入力内容、パスワード欄を解析しない
- X / Twitterの`/messages`、`/i/chat`、`/i/messages`と配下は抽出・分類・時間計測の前に除外する。通常ページも公開投稿本文のみを抽出し、DMパネル・ダイアログ・メタデータ・body fallbackは使わない。backgroundではpayload・送信元・現在タブURLを照合する。
- 分類スコアを医療的・心理診断的なものとして扱わない
- content scriptで重い処理をしない
- DOMを過剰に監視しない
- `eval` を使わない
- 機微データをconsole.logしない

---

## 3. 技術スタック

基本スタック:

- TypeScript
- React
- Vite
- Chrome Extension Manifest V3
- IndexedDB
- Vitest
- ESLint

MVPでは外部AI APIを使わない。  
分類は `src/core/classifier/` のルールベース実装で行う。

### 3.1 現在の実装ステータス

2026-08-30時点で、v0.1.1のMVP機能とリリース自動化は実装済みである。

- X / YouTube / ChatGPT / Gemini / 許可済みニュースドメインの計測
- active tab / idle / 現在進行中セッションの時間管理
- コンテンツ抽出、分類、カロリー計算、日次集計
- Popup / Dashboard / Daily Report / Options
- next-day policy、通知、保持期間削除
- feedback correction loopとカスタム分類ルール
- Feedback Review、Rule Preview、ルールON/OFF・重複警告・サイト限定編集、サイト別カテゴリ補正
- Feedback / RulesのJSON・CSV export、設定・ルールのbackup / import
- Playwrightスモークテスト、配布ZIP検証、GitHub Actions

次の優先事項はWindowsのChrome Stableでの全手動検証とChrome Web Store掲載準備である。AI分類とSerendipity Engineは将来対応であり、v0.1.1では外部APIへ閲覧内容を送信しない。ChatGPT / GeminiのAI tools計測は、許可されたページを既存のルールベース分類で処理する機能であり、AI分類ではない。

---

## 4. 推奨ディレクトリ構成

```txt
mind-intake/
  README.md
  SPEC.md
  AGENT.md
  package.json
  tsconfig.json
  vite.config.ts
  public/
    manifest.json
    icons/
  src/
    background/
      serviceWorker.ts
      alarmScheduler.ts
    content/
      tracker.ts
      extractor.ts
    popup/
      PopupApp.tsx
      components/
    dashboard/
      DashboardApp.tsx
      components/
    report/
      DailyReportApp.tsx
      components/
    options/
      OptionsApp.tsx
    core/
      classifier/
        classifyContent.ts
        keywordRules.ts
        categoryTypes.ts
      scoring/
        calculateMindCalorie.ts
        calculateCategoryScores.ts
      storage/
        db.ts
        repositories.ts
      sites/
        siteRules.ts
        supportedSites.ts
      time/
        activeTimeTracker.ts
      recommendations/
        generateNextDayPolicy.ts
    shared/
      types.ts
      constants.ts
      utils.ts
  tests/
    classifier/
    scoring/
    storage/
```

---

## 5. 実装ルール

## 5.1 TypeScript

- `any` の使用は避ける
- 共有型は `src/shared/types.ts` に集約する
- ドメイン固有型は近いディレクトリに置いてよい
- スコアは `0 <= score <= 100` を保証する
- 日付はISO stringで保存する
- 集計時はユーザーのローカル日付に変換する

## 5.2 React

- Dashboard・Daily Report・同意後Optionsの画面移動は共通のPageNavigationを使用し、同一タブ内で行う。初回同意前のOptionsに表示しない。Popupの起動導線とは区別する。

- Popup / Dashboard / Report / Options を分離する
- UIコンポーネントは小さく保つ
- スコア計算やDB処理をReactコンポーネント内に直接書かない
- 表示用データ整形はhooksまたはadapterに切り出す

## 5.3 Chrome Extension

- Manifest V3で実装する
- backgroundはservice workerとする
- content scriptは抽出と軽いイベント送信のみ担当
- 固定host permissionsとstatic content scriptは X / Twitter、YouTubeの4 URL patternだけに限定する
- ChatGPT / GeminiはAI toolsをオンにしたユーザー操作で3つの具体的なoriginを要求し、許可済みの場合だけ動的登録する
- ニュースサイトは初期host_permissionsには含めない
- Options画面でユーザーが登録したドメインに対してのみ optional_host_permissions を使って権限を要求する
- 権限が許可されたドメインだけ、content script または chrome.scripting による抽出対象にする
- DB保存・日次集計はbackgroundまたはcore層で行う
- `chrome.alarms` を使って日次集計をスケジュールする
- `chrome.idle` を使って放置時間を検出する

## 5.4 Storage

- IndexedDB `mind-intake` version 2を使用する
- version 2では既存データを維持して `classification_rules` storeを追加する
- storeは `browsing_sessions` / `content_snapshots` / `classifications` / `daily_summaries` / `settings` / `feedback` / `classification_rules`
- 生のURL、タイトル、text snippetは分類時に端末内メモリで一時処理するだけで保存しない
- `BrowsingSession.url`には`mind-intake://<siteType>/<SHA-256>`形式の擬似URLキーを保存し、`pageTitle`は空文字とする
- `ContentSnapshot`にはURL・タイトル・text snippetのハッシュとdomain / siteType / pageTypeなどの最小化特徴を保存する
- ハッシュを暗号化または完全な匿名化として説明しない
- `chrome.storage.local`には進行中tracker状態、通知cooldown、最終レポート日だけを保存し、Chrome Syncは使わない
- Optionsでデータ保存期間を変更し、background cleanupへ即時反映する

---

## 6. 実装順序

### Phase 1: プロジェクト初期化

- Vite + React + TypeScriptのプロジェクトを作成
- Chrome Extension Manifest V3設定
- Popupが表示される状態まで実装
- buildしてChromeで読み込めることを確認

完了条件:

- `npm run build` が成功する
- Chrome拡張として読み込める
- Popupに `Mind Intake` と表示される

実装状況: 完了。Vite + React + TypeScript + Manifest V3 の初期構成、Popup、background service worker、content script、build/test/lint/typecheckを追加済み。

---

### Phase 2: 閲覧時間トラッキング

実装対象:

- `src/content/tracker.ts`
- `src/background/serviceWorker.ts`
- `src/core/time/activeTimeTracker.ts`

要件:

- 対象サイトで閲覧セッションを開始
- タブ切り替えでセッションを停止・再開
- idle状態を検知
- activeSecondsを記録
- URL・domain・siteTypeを保存

完了条件:

- Xを閲覧するとactiveSecondsが増える
- YouTubeを閲覧するとactiveSecondsが増える
- 別タブに移動すると計測が止まる
- 放置時間がactiveSecondsに含まれない

実装状況: 完了。`src/core/time/activeTimeTracker.ts` に純粋ロジックを実装し、background service workerで tab/window/idle/alarm イベントを購読する。完了済みセッションは IndexedDB `browsing_sessions` に保存し、現在進行中セッションはPopupの閲覧時間へリアルタイム加算する。

---

### Phase 3: コンテンツ抽出

実装対象:

- `src/content/extractor.ts`
- `src/core/sites/siteRules.ts`
- `src/core/sites/supportedSites.ts`

要件:

- URL
- domain
- page title
- visible text snippet
- X post text
- YouTube video title
- 許可済みニュースドメインの記事タイトル / description / 本文冒頭

ニュースサイト対応:

- 任意のニュースサイトを最初から読むことではない
- ユーザーがOptions画面で登録し、権限を許可したドメインのみ対象にする
- 初期host_permissionsにはニュースサイト全般を含めない
- 登録ドメインに対してのみ optional_host_permissions を使って権限を要求する
- 権限が許可されたドメインだけ、content script または chrome.scripting による抽出対象にする

完了条件:

- X投稿のテキストが抽出できる
- YouTube動画タイトルが抽出できる
- ニュース記事タイトルが抽出できる
- 抽出失敗時もアプリが落ちない

実装状況: 完了。content scriptがURL、domain、title、meta description、記事本文、動画タイトル、AI会話本文などから安全なsnippetを抽出し、backgroundへ送信する。フォーム、入力中テキスト、パスワード欄は対象外とする。ニュースドメインはoptional permission許可後に動的content script登録へ同期する。

---

### Phase 4: 分類ロジック

実装対象:

- `src/core/classifier/classifyContent.ts`
- `src/core/classifier/keywordRules.ts`
- `src/core/classifier/categoryTypes.ts`

要件:

- outrage / comparison / anxiety / learning / creativity / serendipity / neutral を判定
- 各カテゴリのスコアを0〜100で返す
- reasonCodesを返す
- confidenceを返す

完了条件:

- 「炎上」「晒し」「批判」を含むテキストでoutrageが上がる
- 「年収」「成功者」「勝ち組」を含むテキストでcomparisonが上がる
- 「暴落」「危機」「リストラ」を含むテキストでanxietyが上がる
- 「入門」「解説」「チュートリアル」でlearningが上がる
- 「アイデア」「制作」「プロトタイプ」でcreativityが上がる

実装状況: 完了。ルールベース分類、サイト別重み、AI利用向け語彙、reasonCodes、confidenceを実装した。content snapshot受信時に分類し、`classifications` へ保存する。手動・feedback由来のカスタムキーワードとサイト別カテゴリ補正も分類時に適用する。

---

### Phase 5: スコアリング

実装対象:

- `src/core/scoring/calculateMindCalorie.ts`
- `src/core/scoring/calculateCategoryScores.ts`

要件:

- セッションごとの情報摂取カロリーを計算
- 日次情報摂取カロリーを計算
- カテゴリ別スコアを集計
- longSessionPenaltyを反映

完了条件:

- テストで計算結果が安定している
- mind_calorieが0未満にならない
- 長時間セッションにペナルティがつく

実装状況: 完了。`SPEC.md 10.3` を実装ソース・オブ・トゥルースとして `calculateMindCalorie.ts` に実装し、日次集計、Popup、Dashboard、Daily Report、通知判定へ接続している。

---

### Phase 6: Popup UI

実装対象:

- `src/popup/PopupApp.tsx`
- `src/popup/components/`

表示項目:

- 今日の情報摂取カロリー
- 現在ページの分類
- 高負荷カテゴリ
- ポジティブカテゴリ
- 今日の一言アドバイス
- Dashboardへのリンク

完了条件:

- Chrome拡張アイコンからPopupが開く
- 今日の集計が表示される
- データがない場合は空状態が表示される

実装状況: 完了。Popupは完了済みセッションと現在進行中セッションを合算し、今日のカロリー、閲覧時間、サイト別時間、現在ページ分類、高負荷・ポジティブ傾向を表示する。Daily Report、Dashboard、Optionsへの導線と分類修正UIを持つ。

---

### Phase 7: Dashboard UI

実装対象:

- `src/dashboard/DashboardApp.tsx`
- `src/dashboard/components/`

表示項目:

- 日次カロリー
- サイト別閲覧時間
- カテゴリ別スコア
- 過去7日推移
- 高負荷 / ポジティブ分類

完了条件:

- Dashboardページを開ける
- 日次データが一覧表示される
- 過去7日分の傾向が見られる

実装状況: 完了。7日分の日次カロリー推移、今日の要約、固定順のサイト別内訳、Negative / Positiveカテゴリ、Feedback Review、分類修正、feedbackからのルール化を表示する。

---

### Phase 8: Daily Report

実装対象:

- `src/report/DailyReportApp.tsx`
- `src/core/recommendations/generateNextDayPolicy.ts`

表示項目:

- 今日の総評
- 疲れやすい情報
- 良かった情報
- 偶然性のある発見
- 翌日のおすすめ摂取方針

完了条件:

- 日次集計からレポートが生成される
- 翌日の方針が生成される
- PopupまたはDashboardから開ける

実装状況: 完了。`daily_summaries` の生成、`report.html`、閲覧時間、情報摂取カロリー、カテゴリドライバー、サイト別内訳、next-day policyを実装した。通知クリックから対象日のレポートを開ける。

---

### Phase 9: Options

実装対象:

- `src/options/OptionsApp.tsx`

設定項目:

- trackingEnabled
- 対象サイトON/OFF
- customNewsDomains
- dataRetentionDays
- scoringSensitivity
- dailyReportTime
- aiClassificationEnabled

完了条件:

- 設定を変更できる
- 現在開いているサイト、または手入力したドメインをニュースサイトとして追加できる
- ニュースドメイン追加時に具体的なoriginだけ `chrome.permissions.request` で要求できる
- 設定がIndexedDBまたはchrome.storageに保存される
- 設定がトラッキング・分類・レポートに反映される

実装状況: 完了。対象サイトON/OFF、保持期間、通知、ニュースドメイン追加とoptional permission、動的content script同期、分類キーワード管理、Rule Preview、サイト別カテゴリ補正を実装している。

---

### Phase 10: Feedback / Custom Rules

実装対象:

- 分類修正の保存
- 日次集計へのfeedback反映
- reasonCodes / classifierVersion / confidenceの確認
- 手動キーワードルール
- Feedback Reviewからのルール化
- Rule Preview
- サイト別カテゴリ補正

実装状況: 完了。`feedback` と `classification_rules` storeを使用し、`manual` / `feedback_suggestion` を区別する。手動ルールは `user_keyword_*`、feedback由来ルールは `user_feedback_rule_*`、サイト別補正は `user_site_bias_*` reasonCodeを付与する。

---

### Phase 11: 通知・データ保持

実装状況: 完了。Daily Report、高カロリー、長時間セッション通知、通知種別ごとのcooldown、Optionsの通知ON/OFF、データ保持期間とbackground cleanupを実装している。

---

## 7. 主要型定義

最低限、以下の型を実装する。

```ts
export type SiteType = "x" | "youtube" | "news" | "ai" | "other";

export type IntakeCategory =
  | "outrage"
  | "comparison"
  | "anxiety"
  | "learning"
  | "creativity"
  | "serendipity"
  | "neutral";

export type CategoryScores = {
  outrage: number;
  comparison: number;
  anxiety: number;
  learning: number;
  creativity: number;
  serendipity: number;
};

export type BrowsingSession = {
  id: string;
  url: string;
  domain: string;
  siteType: SiteType;
  pageTitle: string;
  startedAt: string;
  endedAt?: string;
  activeSeconds: number;
  idleSeconds: number;
  createdAt: string;
  updatedAt: string;
};

export type ClassificationResult = {
  id: string;
  sessionId: string;
  categories: IntakeCategory[];
  scores: CategoryScores;
  confidence: number;
  reasonCodes: string[];
  classifierVersion: string;
  createdAt: string;
};

export type DailySummary = {
  id: string;
  date: string;
  totalActiveSeconds: number;
  totalMindCalorie: number;
  siteBreakdown: Record<string, number>;
  categoryScores: CategoryScores;
  topNegativeDrivers: string[];
  topPositiveDrivers: string[];
  nextDayPolicy?: NextDayPolicy;
  createdAt: string;
  updatedAt: string;
};

export type NextDayPolicy = {
  summary: string;
  avoid: string[];
  increase: string[];
  suggestedTimeBudget: {
    xMinutes?: number;
    youtubeMinutes?: number;
    newsMinutes?: number;
    aiMinutes?: number;
  };
  serendipityPrompt?: string;
};
```

---

## 8. 分類ルール実装指針

`keywordRules.ts` には、カテゴリごとのキーワードと重みを定義する。

例:

```ts
export const keywordRules = {
  outrage: [
    { keyword: "炎上", weight: 20, reasonCode: "outrage_fire" },
    { keyword: "晒し", weight: 18, reasonCode: "outrage_callout" },
    { keyword: "論破", weight: 12, reasonCode: "outrage_debate" }
  ],
  comparison: [
    { keyword: "年収", weight: 14, reasonCode: "comparison_income" },
    { keyword: "成功者", weight: 12, reasonCode: "comparison_success" },
    { keyword: "勝ち組", weight: 16, reasonCode: "comparison_status" }
  ],
  anxiety: [
    { keyword: "暴落", weight: 16, reasonCode: "anxiety_crash" },
    { keyword: "危機", weight: 12, reasonCode: "anxiety_crisis" },
    { keyword: "リストラ", weight: 18, reasonCode: "anxiety_layoff" }
  ],
  learning: [
    { keyword: "入門", weight: 12, reasonCode: "learning_intro" },
    { keyword: "解説", weight: 10, reasonCode: "learning_explainer" },
    { keyword: "チュートリアル", weight: 14, reasonCode: "learning_tutorial" }
  ],
  creativity: [
    { keyword: "アイデア", weight: 12, reasonCode: "creativity_idea" },
    { keyword: "制作", weight: 10, reasonCode: "creativity_making" },
    { keyword: "プロトタイプ", weight: 14, reasonCode: "creativity_prototype" }
  ]
};
```

---

## 9. テスト方針

### 必須テスト

- `classifyContent.test.ts`
- `calculateMindCalorie.test.ts`
- `calculateCategoryScores.test.ts`
- `generateNextDayPolicy.test.ts`

### テスト観点

- キーワード分類が期待通り動く
- スコアが0〜100に収まる
- mind_calorieが0未満にならない
- 長時間ペナルティが加算される
- 不安・炎上・比較が高い日の翌日方針が生成される
- データなし状態で落ちない

---

## 10. UIトーン

Mind Intake のUIは、ユーザーを責めない。

避ける表現:

- 「見すぎです」
- 「あなたはSNS依存です」
- 「悪い情報ばかり見ています」
- 「今すぐやめましょう」

使う表現:

- 「今日は少し刺激が強めでした」
- 「比較系の情報が多めでした」
- 「明日は先に学習系を入れるとバランスが取りやすそうです」
- 「今日は偶然性が低めでした。普段見ない分野を1つ足してもよさそうです」

---

## 11. Definition of Done

MVPの完了条件:

- `npm run build` が成功する
- `npm run test` が成功する
- Chrome拡張として読み込める
- Popupが表示される
- X / YouTube / ChatGPT / Gemini / ユーザーが登録・許可したニュースサイトの閲覧時間が保存される
- コンテンツ分類が動く
- 情報摂取カロリーが計算される
- Daily Reportが生成される
- 翌日のおすすめ方針が生成される
- 外部APIへデータ送信していない
- README / SPEC / AGENT と実装が大きく乖離していない

現在の検証コマンド:

```bash
npm run typecheck
npm run lint
npm run test
npm run test:e2e
npm run test:e2e:headed
npm run release:package
```

CIでは型検査、lint、unit test、依存関係監査、release build、配布ZIP内容を検証する。一般提供前にはWindowsのChrome Stableとクリーンプロファイルで、インストール、再起動、日跨ぎ、idle、権限拒否・取消、通知、IndexedDB version 1 → 2 migration、実サイト抽出を確認する。

現在の実装済み範囲:

- Chrome Extension Manifest V3 shell
- Popupの閲覧時間表示
- X / YouTube static content script、許可済みChatGPT / Gemini / ニュースoriginのdynamic content script
- active tab time tracking
- idle detection
- IndexedDB version 2 schema / migration
- `browsing_sessions` 保存
- `content_snapshots` 保存
- `classifications` 保存
- ルールベース分類の初期実装
- `SPEC.md 10.3` 準拠のセッションカロリー計算
- Popupの現在ページ分類 / 今日のカテゴリ傾向表示
- daily summary aggregation
- Daily Report生成/表示
- Options + customNewsDomains + optional permissions
- Dashboard / next-day policy
- retention cleanup / notifications
- feedback correction / classification rules / ON/OFF / duplicate warning / site scope / Rule Preview / site category bias
- Feedback / Rules export、settings / rules backup / import
- Playwright smoke test、release ZIP validation、GitHub Actions

---

## 12. 実装時の注意

- 本プロジェクトはApache-2.0。LICENSE全文は改変せず、名称・ロゴの利用方針はTRADEMARKS.mdで別途説明する。コードの商用利用・有料再配布を禁止する追加条件を付けない。
- 配布物にLICENSE、NOTICE、TRADEMARKS.md、THIRD_PARTY_NOTICES.txtを同梱する。実行時依存を更新した場合は`npm ci`後に`npm run licenses:update`を実行し、第三者ライセンス表示も更新する。

- まずは完璧な分類精度より、可視化できる体験を優先する
- 分類ロジックは後から改善できるように疎結合にする
- スコアの意味がユーザーに伝わるUI文言にする
- 「制限」より「気づき」と「方針提案」を重視する
- 疲れを煽らない
- プライバシーの不安を生まない
- まずはローカル完結で信頼を作る

---

## 13. v0.1.1リリース作業

実装済み機能を「次の実装タスク」へ戻さない。次に行う作業は以下である。

1. `RELEASE_CHECKLIST.md`と`docs/CHROME_RELEASE_SMOKE_TEST_ja.md`に従い、WindowsのChrome Stableで全caseを実行する
2. 公開候補commit、ZIP SHA-256、OS / Chrome version、証跡、P0 / P1 Issue、GO / NO-GOを記録する
3. GitHubリポジトリをpublicにし、privacy / support URLが未認証で開けることを確認する
4. Chrome Web Storeのpublisher名、スクリーンショット、単一目的、権限理由、データ申告を確定する
5. 自動生成したZIPを変更せず提出し、提出物をrelease tagとともに保管する

## 14. 現在・検証・将来の境界

- 現在: v0.1.1の対象サイト計測、ルールベース分類、全UI、feedback / rules、export / import、通知、削除、リリース自動化
- 必須検証: Windows Chrome Stableの全手動case、公開URL、publisher、掲載画像、Store申告
- 将来: AI分類、ローカルLLM / 外部AI API、Serendipity Engine、外部サービス連携

新しい機能を現在スコープへ加える場合は、実装、manifest、README、SPEC、PRIVACY、権限説明、掲載文、チェックリストを同じ変更で更新する。

---

## 15. 将来のAI分類に関する方針

MVPではAI分類を実装しない。  
AI分類を追加する場合は、以下を満たすこと。

- ユーザーが明示的にONにした場合のみ使う
- 送信対象データをUIで説明する
- 生本文送信モードと特徴量送信モードを分ける
- API keyは安全に扱う
- ローカル分類へいつでも戻せる
- AI分類結果にもreasonCodesを付与する
- 分類ミスをユーザーが修正できる

---

## 16. まとめ

Mind Intake のMVPでは、完璧なAI分類よりも「自分の情報摂取が見える」ことを優先する。

最初に作るべき体験は以下。

```txt
今日、XとYouTubeとニュースで何分使ったかが見える。
その情報が、炎上・比較・不安・学習・創造性・偶然性に分かれて見える。
1日の終わりに、明日はどう摂取すればよいかが分かる。
```

この体験が成立すれば、Mind Intake のコア価値は検証できる。
