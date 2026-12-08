# Mind Intake 仕様書

## 1. 概要

Mind Intake は、SNS・YouTube・ユーザーが登録・許可したニュースサイト・AI利用などによって発生する“情報摂取カロリー”を可視化するChrome拡張である。

MVPでは、X / YouTube / ChatGPT / Gemini / ユーザーが登録・許可したニュースサイトの閲覧時間とコンテンツ特徴を取得し、情報摂取を以下の6カテゴリでスコア化する。

- 炎上
- 比較
- 不安
- 学習
- 創造性
- 偶然性

ユーザーは、今日の情報摂取カロリー、カテゴリ別の負荷、ポジティブ情報摂取、1日の終わりのレポート、翌日のおすすめ摂取方針を確認できる。

### 1.1 v0.1.1の位置づけ

本仕様のうち、対象サイト計測、ルールベース分類、Popup / Dashboard / Daily Report / Options、分類feedbackとルール管理、export / backup、通知、保持期間削除、配布パッケージ検証はv0.1.1で実装済みである。

WindowsのChrome Stableによる全手動スモークテスト、Chrome Web Storeのpublisher・掲載画像・申告確定はリリース前の必須検証であり、未実装機能ではない。AI分類（ローカルLLM・外部AI API）とSerendipity Engineによる推薦は将来機能である。

ChatGPT / Geminiの「AI tools計測」は、許可した会話ページを現在のルールベース分類で処理する機能であり、将来の「AI分類」とは異なる。

情報摂取カロリーとカテゴリスコアはセルフリフレクションを支援する独自の参考指標である。医療・心理上の診断、治療、助言を提供しない。

---

## 2. プロダクトゴール

### 2.1 解決したい課題

ユーザーは、SNSやAI、ニュースを利用する中で、以下の問題を抱えている。

- 情報を見すぎて疲れる
- 炎上や不安を煽る情報に時間を奪われる
- 他人との比較で自己肯定感が下がる
- 本来の学習・創造・研究・仕事のための情報収集から脱線する
- レコメンドに最適化されすぎて、良い偶然が減る
- 自分が何に情報時間を使っているか把握できない

### 2.2 提供価値

Mind Intake は、ユーザーに以下の価値を提供する。

- 情報摂取量の可視化
- 疲れやすい情報カテゴリの特定
- ポジティブな情報摂取の可視化
- 翌日の情報摂取方針の提案
- セレンディピティの回復
- SNSやAIとの付き合い方の改善

---

## 3. MVPスコープ

### 3.1 対象サイト

MVPの初期対象サイトは以下。

| サイト | 対応内容 |
|---|---|
| X / Twitter | タイムライン・投稿ページの閲覧時間、投稿テキスト抽出 |
| YouTube | 動画ページ・トップ・検索結果の閲覧時間、タイトル・説明・チャンネル名抽出 |
| ChatGPT / Gemini | 初期状態では計測対象外。ユーザーがAI toolsをオンにし、Chromeの具体的なhost accessを許可した場合だけ、会話ページの閲覧時間、ページタイトル、ユーザー入力・AI回答の安全な抜粋を取得する。入力中テキスト、フォーム、パスワード欄は保存しない |
| ニュースサイト | 初期状態では計測対象外。ユーザーがOptions画面で登録し、Chromeの権限許可を行ったドメインのみ、閲覧時間・タイトル・本文冒頭を取得する |

ニュースサイト対応は、任意のニュースサイトを最初から読むことではない。ユーザーがOptions画面で登録し、権限を許可したドメインのみを対象に、title / meta description / article本文冒頭 / activeSeconds を取得する。

### 3.2 対象外

MVPでは以下は対象外とする。

- スマホアプリの利用計測
- Safari / Firefox拡張
- SNSへの投稿制御
- 強制ブロック
- 医療的・心理診断的な評価
- 完全自動のAI分類
- 外部APIへのデータ送信
- 初期インストール時点でのニュースサイト全般の計測
- DMや非公開メッセージの本文解析
- ユーザーの個人情報を用いた広告配信

---

## 4. 機能要件

## FR-001 閲覧時間の記録

### 概要

対象サイトにおけるユーザーのアクティブ閲覧時間を記録する。

### 詳細

- 対象タブがアクティブな場合のみ計測する
- ブラウザが非アクティブな場合は停止する
- ユーザーが一定時間操作していない場合は idle とみなす
- URL単位、ドメイン単位、カテゴリ単位で集計できるようにする
- 日次集計の単位はユーザーのローカルタイムゾーンに従う
- 現在の実装では、X / YouTube、ユーザーが明示許可したChatGPT / Gemini、ユーザーが登録・許可したニュースドメインを計測し、完了済みセッションを IndexedDB の `browsing_sessions` に保存する
- Popupの今日の閲覧時間は、`browsing_sessions` の当日開始セッションと現在進行中セッションから集計する

### 受け入れ条件

- Xを5分閲覧した場合、日次閲覧時間に概ね5分として記録される
- 別タブを開いている間は計測されない
- PCを放置した時間はアクティブ閲覧時間に含まれない

---

## FR-002 コンテンツ抽出

### 概要

閲覧ページから分類に必要な情報を抽出する。

### 抽出対象

- URL
- domain
- page title
- meta description
- visible text
- YouTube video title
- YouTube channel name
- X post text
- page type

### 制約

- パスワード入力欄やフォーム入力値は取得しない
- DM・メール・プライベートページの本文は解析対象外とする
- X / Twitterの`/messages`、`/i/chat`、`/i/messages`と配下はタイトル・本文の抽出、分類、時間計測から除外する。通常ページも公開投稿本文のみを抽出し、DMパネル・ダイアログ、メタデータ、body fallbackは使用しない。SPAでDMへ移動すると停止し、通常ページへ戻ると再開する。backgroundでpayload・送信元・現在タブURLを照合し、不一致や除外URLのsnapshotを拒否する。
- 対象ページのURL、タイトル、最大500文字の安全な表示テキストは端末内メモリで一時処理する。AI会話ページでは表示済みのユーザー発言と応答も抽出候補になる
- フォーム、入力欄、編集可能領域、入力中テキストは抽出対象から除外する
- 生のURL、タイトル、抽出スニペットは保存せず、分類後に擬似URLキー、ハッシュ、特徴量へ変換する
- 現在の実装では、`content_snapshots` に URLハッシュ、本文スニペットハッシュ、ドメイン・サイト種別・ページ種別・タイトルハッシュなどの特徴量を保存する
- 一時データと保存データは外部サーバー、AI API、分析サービスへ送信しない

### 受け入れ条件

- YouTube動画ページで動画タイトルが取得できる
- X投稿ページで投稿本文の一部が取得できる
- ニュース記事ページでタイトルと本文冒頭が取得できる

---

## FR-003 カテゴリ分類

### 概要

抽出したコンテンツを、情報摂取カテゴリに分類する。

### 分類カテゴリ

```ts
type IntakeCategory =
  | "outrage"
  | "comparison"
  | "anxiety"
  | "learning"
  | "creativity"
  | "serendipity"
  | "neutral";
```

### 分類方法

MVPではルールベース分類を採用する。

入力:

- domain
- URL
- title
- visible text snippet
- site type
- referrer
- browsing context

出力:

```ts
type ClassificationResult = {
  categories: IntakeCategory[];
  scores: {
    outrage: number;
    comparison: number;
    anxiety: number;
    learning: number;
    creativity: number;
    serendipity: number;
  };
  confidence: number;
  reasonCodes: string[];
};
```

### ルール例

| スコア | 検出例 |
|---|---|
| 炎上 | 炎上、批判、論破、晒し、対立、スキャンダル |
| 比較 | 年収、資産、成功者、勝ち組、負け組、フォロワー数 |
| 不安 | 暴落、危機、失敗、リストラ、病気、将来不安 |
| 学習 | 入門、解説、チュートリアル、論文、講座、実装 |
| 創造性 | アイデア、制作、デザイン、研究、プロトタイプ、創作 |
| 偶然性 | 普段の主要カテゴリと異なるが、学習・創造性が一定以上あるもの |

### 受け入れ条件

- 「炎上」「批判」「晒し」などを含む投稿は炎上スコアが上がる
- 「入門」「解説」「チュートリアル」を含むページは学習スコアが上がる
- 「アイデア」「制作」「プロトタイプ」を含むページは創造性スコアが上がる
- 現在の実装では、content scriptから受け取ったページ特徴をルールベース分類し、`classifications` に `sessionId` / `classifierVersion` / `createdAt` 付きで保存する

---

## FR-004 今日の情報摂取カロリー表示

### 概要

Popupに、今日の情報摂取カロリーを表示する。

### 表示項目

- 今日の総カロリー
- 前日比
- 高負荷カテゴリ上位3つ
- ポジティブカテゴリ上位3つ
- 現在のページ分類
- 今日の一言アドバイス

### カロリー計算

この節の計算式は、Popup表示で内訳を説明するための表示要件として扱う。実装時のスコアリング計算は「10. スコアリング仕様」、特に「10.3 セッションカロリー」を唯一のソース・オブ・トゥルースとする。

```txt
base_time_score = active_minutes * site_weight

negative_load =
  outrage_score * 1.4
  + comparison_score * 1.2
  + anxiety_score * 1.3

positive_value =
  learning_score * 0.5
  + creativity_score * 0.6
  + serendipity_score * 0.4

mind_calorie =
  base_time_score
  + negative_load
  - positive_value
  + long_session_penalty
```

### 制約

- mind_calorie は 0 未満にならない
- 長時間の学習・創造も疲労につながるため、一定時間を超えたら long_session_penalty を加える
- スコアは厳密な健康指標ではなく、自己観察のための補助指標として扱う

---

## FR-005 日次レポート

### 概要

1日の終わりに、情報摂取の振り返りレポートを生成する。

### 表示項目

- 今日の総閲覧時間
- 今日の情報摂取カロリー
- サイト別内訳
- カテゴリ別内訳
- 疲れやすい情報TOP3
- 良かった情報TOP3
- 偶然性のある発見
- 明日に向けた注意点

### レポート生成タイミング

- ユーザーがDashboardを開いたとき
- 毎日指定時刻以降にPopupを開いたとき
- Chrome alarmにより日次集計を作成
- 現在の実装では、Chrome alarmまたはDaily Report画面の表示時に `browsing_sessions` と `classifications` から `daily_summaries` を生成・保存する

### 受け入れ条件

- 同日の閲覧履歴からレポートが生成される
- 日付をまたいだ場合、前日分と当日分が分かれる
- レポートはローカルデータから生成される
- 現在の実装では、`report.html` で閲覧時間、情報摂取カロリー、疲れやすい情報、良かった情報摂取、サイト別内訳を表示する

---

## FR-006 翌日のおすすめ摂取方針

### 概要

日次レポートをもとに、翌日の情報摂取方針を提案する。

### 提案例

- 「明日はXの炎上系トピックを午前中は避ける」
- 「YouTubeは学習動画を先に30分だけ見る」
- 「ニュース閲覧は夜ではなく昼にまとめる」
- 「今日は比較スコアが高かったので、明日は制作・実装系の情報を優先する」
- 「偶然性が低かったので、普段見ない分野の記事を1本読む」

### 入力

- 当日のカテゴリ別スコア
- 当日のサイト別閲覧時間
- 過去7日間の傾向
- ユーザー設定
- 摂取上限目標

### 出力

```ts
type NextDayPolicy = {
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

## 5. 非機能要件

## NFR-001 プライバシー

- 初回同意と対象サイト選択が完了するまで抽出、記録、通知を行わない
- データはIndexedDBと`chrome.storage.local`だけに保存し、Chrome Syncを使用しない
- 閲覧内容を外部サーバー、AI API、分析サービスへ送信しない
- AI分類を導入する場合は、ユーザーの明示的なON設定が必要
- 生のURL、タイトル、スニペットを保存せず、擬似URLキー、ハッシュ、分類結果、特徴量、reasonCodesを保存する
- ハッシュを暗号化または完全な匿名化として説明しない
- DMや非公開ページの解析を避ける
- 保持期間cleanup、活動データ削除、全リセットの対象差をUIとポリシーで説明する

## NFR-002 パフォーマンス

- content script は軽量に保つ
- DOM監視は過剰に行わない
- 分類処理はdebounceする
- IndexedDBへの書き込みはバッチ化する
- ページ表示を遅くしない

## NFR-003 拡張性

- siteRulesを追加することで対象サイトを増やせる
- classifierはrule-based / AI-basedを差し替え可能にする
- scoring weightsを設定ファイル化する
- レポート生成ロジックを独立モジュールにする

## NFR-004 セキュリティ

- 不要なhost_permissionsを避ける
- ニュースサイトは初期host_permissionsに含めず、`optional_host_permissions` と `chrome.permissions.request` でユーザー登録ドメインごとに許可を得る
- ChatGPT / Geminiは初期host_permissionsに含めず、AI toolsをオンにしたユーザー操作で具体的な3 originを要求する
- 固定 `host_permissions` は X / Twitter、YouTubeだけに限定する
- `tabs`は要求せず、固定または実行時に許可されたhost permissionの範囲だけでTab URLを取得する
- `notifications` はDaily Report、高カロリー、長時間セッション通知にのみ使用する
- `scripting` は許可済みAI・ニュースoriginへのcontent script登録に使用する
- `eval` を使わない
- remote code executionにつながる設計を避ける
- 外部スクリプトを読み込まない

現在のmanifest権限:

```json
{
  "permissions": [
    "storage",
    "alarms",
    "idle",
    "scripting",
    "notifications"
  ],
  "host_permissions": [
    "https://x.com/*",
    "https://twitter.com/*",
    "https://www.youtube.com/*",
    "https://m.youtube.com/*"
  ],
  "optional_host_permissions": ["https://*/*"]
}
```
- 機微データをログ出力しない

---

## 6. データモデル

## 6.1 BrowsingSession

```ts
type BrowsingSession = {
  id: string;
  url: string;
  domain: string;
  siteType: "x" | "youtube" | "news" | "ai" | "other";
  pageTitle: string;
  startedAt: string;
  endedAt?: string;
  activeSeconds: number;
  idleSeconds: number;
  createdAt: string;
  updatedAt: string;
};
```

## 6.2 ContentSnapshot

```ts
type ContentSnapshot = {
  id: string;
  sessionId: string;
  urlHash: string;
  textSnippetHash?: string;
  extractedFeatures: string[];
  pageType?: string;
  createdAt: string;
};
```

`BrowsingSession.url`には生URLではなく`mind-intake://<siteType>/<SHA-256>`形式の擬似URLキーを保存し、`pageTitle`は空文字とする。`ContentSnapshot`のハッシュはデータ最小化のための表現であり、暗号化や完全な匿名化を保証しない。

## 6.3 ClassificationResult

```ts
type ClassificationResult = {
  id: string;
  sessionId: string;
  categories: IntakeCategory[];
  scores: CategoryScores;
  confidence: number;
  reasonCodes: string[];
  classifierVersion: string;
  createdAt: string;
};
```

## 6.4 CategoryScores

```ts
type CategoryScores = {
  outrage: number;
  comparison: number;
  anxiety: number;
  learning: number;
  creativity: number;
  serendipity: number;
};
```

各スコアは 0〜100 の数値とする。

## 6.5 DailySummary

```ts
type DailySummary = {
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
```

---

## 7. ストレージ設計

IndexedDBに以下のobject storeを作成する。

| Store | 目的 |
|---|---|
| browsing_sessions | 閲覧セッション |
| content_snapshots | コンテンツ特徴 |
| classifications | 分類結果 |
| daily_summaries | 日次集計 |
| settings | ユーザー設定 |
| feedback | ユーザーの分類修正・評価 |
| classification_rules | 手動またはfeedback由来のカスタム分類ルール |

現在の実装では、IndexedDB `mind-intake` version 2 を使用する。version 2はversion 1の既存データを維持し、upgrade transaction内で `classification_rules` storeを追加する。

- `browsing_sessions`: `by_startedAt` / `by_domain` / `by_siteType`
- `content_snapshots`: `by_sessionId` / `by_createdAt`
- `classifications`: `by_sessionId` / `by_createdAt`
- `daily_summaries`: uniqueな `by_date`
- `feedback`: `by_sessionId` / `by_createdAt`
- `classification_rules`: `by_category` / `by_enabled` / `by_source`

---

## 8. UI仕様

Dashboard・Daily Report・同意後のOptionsの上部に、`Dashboard`、`Daily Report`、`Options`の順で共通ナビゲーションを表示する。通常のリンクで同一タブ内を移動し、現在項目は`aria-current="page"`と色で示す。キーボード操作と狭い表示幅に対応し、空状態でも移動できる。初回同意前・同意状態の読み込み中のOptionsには表示しない。Dashboard・Daily Reportは読み込み中・エラー時も導線を維持する。Popupの既存の画面起動方法は維持する。

## 8.1 Popup

### 目的

ユーザーが現在の状態をすぐ確認できるようにする。

### コンポーネント

- TodayCalorieCard
- CurrentPageClassification
- CategoryBalanceMiniChart
- AdviceCard
- OpenDashboardButton

現在の実装では、Popupは当日の完了済みセッションと現在進行中セッションを合算し、合計閲覧時間、サイト別時間、情報摂取カロリー、現在ページ分類、今日の高負荷・ポジティブ傾向を表示する。Daily Report、Dashboard、Optionsへの導線と、最新分類の修正UIを持つ。

### 状態

- loading
- empty
- ready
- error

---

## 8.2 Dashboard

### 目的

日次・週次の傾向を確認する。

### コンポーネント

- DateRangeSelector
- TotalCalorieTrend
- SiteBreakdownChart
- CategoryScoreChart
- NegativeLoadPanel
- PositiveIntakePanel
- SerendipityPanel

---

## 8.3 Daily Report

### 目的

1日の情報摂取を振り返り、翌日の方針を決める。

当日・日付指定のレポートは、画面を開く／再読み込みする際に、その日の保存済みセッション・分類・feedbackから再集計する。保存済みの日次集計があっても固定値として再利用しない。進行中セッションはPopupの閲覧時間だけに加算し、Reportへの反映はセッション保存後とする。

### コンポーネント

- DailySummaryHeader
- IntakeCalorieOverview
- FatigueDrivers
- PositiveFindings
- NextDayPolicyCard

---

## 8.4 Options

### 目的

ユーザーが計測対象・保存期間・スコア感度を調整できるようにする。

### 設定項目

- trackingEnabled
- xTrackingEnabled
- youtubeTrackingEnabled
- newsTrackingEnabled
- customNewsDomains
- dataRetentionDays
- scoringSensitivity
- dailyReportTime
- aiClassificationEnabled
- aiTrackingEnabled
- aiHostAccessGrantedAt
- dailyReportNotificationEnabled
- highCalorieNotificationEnabled
- longSessionNotificationEnabled
- siteCategoryBiases

カスタム分類ルールは `classification_rules` storeに保存する。`source` は `manual` または `feedback_suggestion` とし、Rule Previewでは標準ルール、ユーザーキーワード、feedback由来ルール、サイト別カテゴリ補正を含む実際の分類結果とreasonCodesを表示する。

AI tools許可フロー:

- 初回セットアップまたはOptionsでAI toolsをオンにしたユーザー操作内で、ChatGPT / Chat OpenAI / Geminiの3 originを`chrome.permissions.request`する
- 許可された場合だけ`aiTrackingEnabled`と`aiHostAccessGrantedAt`を保存し、AI content scriptを動的登録する
- 拒否時はAI計測をオフのままにする
- トグルOFFまたはChromeでの権限取消時は動的登録を解除し、既に注入済みのページからのmessageもbackgroundの権限確認で拒否する

ニュースサイト追加フロー:

- ドメインを手入力して追加
- 追加時に `chrome.permissions.request({ origins: ["https://example-news.com/*"] })` で具体的なoriginのみを要求する
- 許可された場合のみ `customNewsDomains` に保存し、content script または `chrome.scripting` による抽出対象にする
- 現在の実装では、`options.html` でドメイン手入力、Chrome optional permission要求、`settings.customNewsDomains` への保存、登録済みドメイン一覧表示を行う
- 許可済みドメインは `chrome.scripting.registerContentScripts` により動的な抽出対象へ同期する

---

## 9. サイト別仕様

## 9.1 X / Twitter

### 取得対象

- 投稿本文
- 投稿詳細ページURL
- タイムライン上の表示テキスト
- 検索結果ページのクエリ
- トレンド関連テキスト

### 注意点

- DOM構造変更が頻繁なため、selectorは複数候補を持つ
- DMページは解析対象外
- 入力中の投稿内容は取得しない

---

## 9.2 YouTube

### 取得対象

- 動画タイトル
- チャンネル名
- 説明文冒頭
- 検索クエリ
- 関連動画タイトル
- 再生ページ滞在時間

### 注意点

- 動画の実再生時間とページ滞在時間は別扱い
- Shortsは高刺激コンテンツとして別係数を持たせる余地がある
- コメント欄の解析はMVPでは対象外

---

## 9.3 ニュースサイト

### 取得対象

- 記事タイトル
- meta description
- 本文冒頭
- ドメイン
- カテゴリURL

### 注意点

- 初期状態ではユーザー登録ドメインのみ対象
- ニュースサイトは初期host_permissionsには含めない
- Options画面でユーザーが登録したドメインに対してのみ optional_host_permissions を使って権限を要求する
- 権限が許可されたドメインだけ、content script または chrome.scripting による抽出対象にする
- paywallや会員ページの本文取得は無理に行わない
- コメント欄は対象外

---

## 10. スコアリング仕様

実装時のスコアリングは、この章を正とする。優先順位は以下。

1. 10.3 セッションカロリー
2. 10.4 長時間ペナルティ
3. 10.5 日次カロリー
4. FR-004 はPopupの表示要件として扱う
5. READMEの基本式はコンセプト説明として扱う

特に `sessionCalorie` は 10.3 の式を唯一の実装ソース・オブ・トゥルースとする。

## 10.1 スコア範囲

全カテゴリスコアは 0〜100。

```ts
const clampScore = (value: number) => Math.max(0, Math.min(100, value));
```

## 10.2 サイト重み

| SiteType | weight |
|---|---:|
| x | 1.2 |
| youtube | 1.1 |
| news | 1.0 |
| ai | 0.9 |
| other | 0.8 |

## 10.3 セッションカロリー

```ts
type SessionCalorieInput = {
  activeMinutes: number;
  siteWeight: number;
  scores: CategoryScores;
  longSessionPenalty: number;
};
```

```txt
sessionCalorie =
  activeMinutes * siteWeight
  + scores.outrage * 0.08
  + scores.comparison * 0.06
  + scores.anxiety * 0.07
  - scores.learning * 0.025
  - scores.creativity * 0.03
  - scores.serendipity * 0.02
  + longSessionPenalty
```

## 10.4 長時間ペナルティ

```txt
if activeMinutes <= 30:
  longSessionPenalty = 0
else:
  longSessionPenalty = (activeMinutes - 30) * 0.4
```

## 10.5 日次カロリー

```txt
dailyMindCalorie = sum(sessionCalorie)
```

---

## 11. レコメンド仕様

## 11.1 翌日の方針生成ロジック

以下の順で判断する。

1. 当日の最大負荷カテゴリを特定
2. 過去7日平均より高いカテゴリを特定
3. ポジティブカテゴリの不足を特定
4. サイト別の過剰閲覧を特定
5. 翌日の避ける情報・増やす情報・時間配分を生成

## 11.2 例

```json
{
  "summary": "今日は比較スコアと不安スコアが高めでした。明日は朝のX閲覧を控え、学習系YouTubeを先に見る方針がおすすめです。",
  "avoid": ["朝のXトレンド", "資産比較系投稿", "不安を煽るニュース連続閲覧"],
  "increase": ["実装チュートリアル", "長めの解説記事", "普段見ない分野の記事1本"],
  "suggestedTimeBudget": {
    "xMinutes": 20,
    "youtubeMinutes": 40,
    "newsMinutes": 15
  },
  "serendipityPrompt": "普段見ない分野から、研究・制作につながりそうな記事を1本だけ読む"
}
```

---

## 12. 分類フィードバック仕様

MVP後半またはPhase 2で追加する。

### ユーザー操作

- この分類は違う
- このページは学習だった
- このページは疲れた
- このページは良い偶然だった

### 保存データ

```ts
type ClassificationFeedback = {
  id: string;
  sessionId: string;
  originalCategories: IntakeCategory[];
  correctedCategories: IntakeCategory[];
  note?: string;
  createdAt: string;
};
```

---

## 13. 分析イベント

内部分析用に、以下のイベント名を定義する。MVPでは外部送信せず、ローカルログとして扱う。

| Event | 意味 |
|---|---|
| session_started | 計測開始 |
| session_ended | 計測終了 |
| content_classified | 分類完了 |
| daily_summary_generated | 日次集計完了 |
| popup_opened | Popup表示 |
| dashboard_opened | Dashboard表示 |
| next_day_policy_generated | 翌日方針生成 |
| settings_updated | 設定変更 |

---

## 14. エラーハンドリング

- DOM抽出に失敗した場合はURL・titleのみで分類する
- 分類に失敗した場合は neutral とする
- IndexedDB書き込みに失敗した場合はメモリ上に一時保持し、次回再試行する
- サイト仕様変更で抽出不能になっても、閲覧時間計測は継続する
- UIでは「一部データの取得に失敗しました」と表示する

---

## 15. 受け入れ基準

MVP完了条件:

- Chrome拡張として読み込める
- X / YouTube の閲覧時間が記録される
- ユーザーが登録・許可したニュースサイトの閲覧時間が記録される
- 抽出したテキストからカテゴリ分類される
- Popupで今日の情報摂取カロリーが見られる
- Popupで今日の完了済み閲覧時間が見られる
- Dashboardで日次内訳が見られる
- Daily Reportが生成される
- 翌日のおすすめ摂取方針が表示される
- データはローカルに保存される
- 外部APIに本文を送信しない
- 基本的なスコアリング関数のテストがある

現在の実装で満たしている項目:

- Chrome拡張としてビルドできる
- X / YouTubeと、明示許可したChatGPT / Geminiのactive tab time trackingが`tabs`権限なしでできる
- ユーザーが登録・許可したニュースドメインを動的な計測対象にできる
- 完了済み閲覧セッションを `browsing_sessions` に保存する
- コンテンツ特徴を `content_snapshots` に保存する
- 分類結果を `classifications` に保存する
- 日次集計を `daily_summaries` に保存する
- Popupで今日の完了済み閲覧時間と現在進行中セッション時間が見られる
- Popupで今日の情報摂取カロリーが見られる
- Popupで現在ページ分類と今日のカテゴリ傾向が見られる
- Dashboardで7日推移、サイト別・カテゴリ別内訳が見られる
- Daily Reportが生成・表示できる
- next-day policyが生成・表示できる
- Optionsでニュースドメインを登録し、optional permissionを要求できる
- OptionsでAI toolsをオンにした時だけChatGPT / Geminiのoptional permissionを要求し、拒否・取消時は記録しない
- 対象サイト、保持期間、通知、カスタムルール、サイト別補正を設定できる
- 分類feedbackを保存し、日次集計へ反映できる
- Feedback Reviewから分類ルールを作成できる
- 分類ルールのON/OFF、重複警告、サイト限定編集ができる
- Feedback / classification rulesをJSON・CSVでexportできる
- 設定・ルールのbackup / importができ、import時に同意・計測・AI tools・Chrome権限を復元しない
- Daily Report、高カロリー、長時間セッション通知を表示できる
- 7 / 30 / 90日の保持期間cleanup、活動データ削除、権限返却を伴う全resetができる
- IndexedDB version 2へ既存データを維持して移行できる
- 拡張機能UI・storageの自動スモークテストと、再現可能なリリースZIP検証がある
- 外部APIに本文を送信しない
- スコアリング、分類、feedback、設定、通知、サイト判定、時間トラッキング、ストレージ、各集計のテストがある

リリース前に確認する項目:

- WindowsのChrome Stableとクリーンプロファイルで、インストール、再起動、日跨ぎ、idle、AI・ニュース権限の許可・拒否・取消を全件実行する
- IndexedDB version 1からversion 2への実データmigration、notification click / cooldown、実サイト抽出を確認する
- 公開候補commit、ZIP SHA-256、実行環境、証跡、P0 / P1 Issue、GO / NO-GOを記録する
- Chrome Web Storeのpublisher名、スクリーンショット、privacy / support URL、申告内容を確定する

---

## 16. 今後の拡張候補

- AI分類
- ローカルLLM連携
- Gemini / OpenAI API連携
- Obsidian連携
- Notion連携
- スマホスクリーンタイムとの統合
- 情報摂取カレンダー
- SNS摂取カロリーラベル表示
- 高負荷投稿の軽い警告
- セレンディピティ推薦エンジン
- 研究・個人開発向け情報摂取モード
- 投資情報摂取モード
- ニュース断食モード
