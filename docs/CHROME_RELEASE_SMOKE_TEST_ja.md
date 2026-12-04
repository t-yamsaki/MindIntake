# Chrome リリーススモークテスト

この手順は、公開候補の `dist` をクリーンなブラウザプロファイルで検証し、trusted testerへの提供可否を判断するためのものです。拡張が所有するUI・IndexedDB・設定の安定したフローはPlaywright同梱Chromiumで自動化し、実サービスのDOM、Chrome Stableの権限UI、Windows固有動作は手動で確認します。

## 1. クリーンcheckoutからの自動テスト

必要環境はNode.js 22.12以上のNode 22 LTSです。

```powershell
git clone https://github.com/t-yamsaki/MindIntake.git
cd MindIntake
npm ci
npm run test:e2e:install
npm run test:e2e
```

`npm run test:e2e` はrelease buildを作成してから、テストごとに新しい一時プロファイルを作り、Manifest V3拡張をPlaywright同梱Chromiumへ読み込みます。失敗時のスクリーンショットとtraceは `test-results/playwright/<scenario>/` に保存されます。このディレクトリはgit管理しません。

自動テストの対象:

- manifest読み込みとservice worker起動、ページ・service workerの未処理error
- 同意前のデータ非収集、初回同意、設定の再読み込み後の永続化
- Popup、Dashboard、Daily Report、Optionsの空状態
- tracking OFF/ON、保持期間、通知設定
- カスタムルール、Rule preview、ルールexport
- 設定・ルールbackupのexport/import
- 活動データ削除、全データreset、IndexedDBと`chrome.storage.local`の結果

Playwrightの拡張サイドロードは同梱Chromiumを使います。Chrome StableとMicrosoft Edgeは拡張サイドロード用コマンドラインフラグを受け付けないため、次節のChrome Stable確認を省略できません。

## 2. Windows + Chrome Stableの準備

1. `npm ci`、`npm run test`、`npm run release:package`を実行する。
2. 次のコマンドで専用プロファイルのChrome Stableを開く。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/open-clean-chrome.ps1
```

3. 開いた `chrome://extensions/` でDeveloper modeをオンにし、`Load unpacked`からcheckout直下の`dist`を選ぶ。
4. `Errors`が表示されていないこと、service workerが起動できること、manifestのversionが候補versionと一致することを記録する。
5. スクリプトが表示したプロファイルパスは検証完了まで保持する。

Chromeのversionは `chrome://version/` のGoogle Chrome、OS、Profile Pathを記録します。スクリーンショット名は `YYYY-MM-DD_case-id_result.png` とし、リリース記録と同じ場所へ保存します。アカウント名、会話本文、閲覧履歴などの個人情報は証跡へ含めません。

## 3. 手動テストケース

各ケースは同じ公開候補、同じ専用プロファイルで実施します。結果は `PASS`、`FAIL`、`BLOCKED` のいずれかとし、`FAIL`と`BLOCKED`にはIssue URLまたは制約を記録します。

| ID | 操作 | 期待結果 | 必須証跡 |
|---|---|---|---|
| INST-01 | `dist`をLoad unpacked | manifest errorがなくservice workerが起動する | Extensions画面 |
| NAV-01 | 同意前後のOptions、Dashboard、Daily Reportを直接開き、共通ナビで全6方向へ移動する。Tab／Enter操作と狭いウィンドウ幅も確認する | 同意前のOptionsではナビなし。同意後は同じタブで移動でき、現在項目とフォーカスが明確でリンクが欠けない。設定と保存済みデータを維持する | 画面、URL、移動前後のタブ数 |
| CONSENT-01 | 初回画面で対象を選ばず、XとYouTubeで各1分閲覧してからPopupを開く | 同意前は本文・session・通知を保存しない | Options、Popup、DevTools Application |
| CONSENT-02 | X、YouTubeを選択して同意 | 選択対象だけONになり、Popupは空状態を表示する | Options、Popup |
| SITE-X-01 | Xのtimelineとpostを切り替え、別tabへ移動し、windowをblurする | active tabかつforegroundの時間だけ記録し、二重計上しない | PopupとDashboard |
| SITE-X-DM-01 | テスト用アカウントと架空のDM本文で、DM一覧・会話・通常ページ上のDMパネル、通常→DM→通常のSPA遷移を確認する | DM専用ページの抽出・分類・時間計測なし。パネル本文が分類へ混入せず、通常ページへ戻ると再開。実サービスのDOMが公開投稿allowlist・DM除外selectorと一致する | 個人情報を含まない検証結果、分類とsessionの前後比較 |
| SITE-YT-01 | YouTubeのhome、検索、動画を切り替える | URL遷移ごとの時間と分類が記録される | Dashboard |
| SITE-AI-01 | AI toolsをONにして権限を許可し、ChatGPTとGeminiを各1件開く | 具体的な3 originだけ許可され、対象sessionが記録される。本文は保存されない | 権限dialog、Dashboard、IndexedDB |
| SITE-AI-02 | AI権限を拒否、再要求、Chrome設定から取消、再許可する | 拒否・取消時はOFFで記録せず、再許可後のみ再開する | 各状態のOptionsと権限画面 |
| SITE-NEWS-01 | 1つのHTTPSニュースdomainを追加し、許可する | 入力originだけ許可・登録され、その記事だけ記録される | 権限dialog、Registered domains、Dashboard |
| SITE-NEWS-02 | 別domainを拒否し、許可済みdomainを取消・再許可する | 拒否domainは登録されず、取消中は記録せず、再許可後に再開する | Optionsと権限画面 |
| STATE-01 | trackingをOFFにし、全対象を各1分閲覧する | 新しいsessionとactiveSecondsが増えない | OFF前後のPopup |
| STATE-02 | 操作中にChromeをidle判定時間以上放置する | idle時間がactiveSecondsへ加算されない | 時刻付き前後記録 |
| STATE-03 | 計測中にChromeを終了し、同じ専用プロファイルで再起動する | service worker復帰後に継続でき、重複session・重複時間がない | 再起動前後のDashboard |
| TIME-01 | ローカル23:59から00:01を跨いで対象を閲覧する | sessionと日次集計がローカル日付で分割される | 2日分のDaily Report |
| MIGRATE-01 | v1 databaseを持つ検証fixtureからv2候補へ更新する | 既存storeとrecordを保持し、feedbackとclassification_rulesを追加する | 更新前後のIndexedDB |
| UI-01 | Popup、Dashboard、Daily Report、Optionsを順に開く | 空状態・データあり状態とも表示崩れとconsole errorがない | 4画面 |
| DATA-01 | 分類補正、custom rule追加/無効化/削除、Rule previewを行う | 補正とruleが保存され、previewと今後の分類へ反映される | DashboardとOptions |
| DATA-02 | feedback/rulesをJSON/CSV exportし、backupをexport/importする | downloadでき、backup復元後は再同意が必要で、権限は自動復元しない | download一覧、Options |
| DATA-03 | 活動データ削除後に設定・ruleを確認し、続けて全resetする | 活動削除は設定・ruleを保持し、全resetは全local dataとoptional権限を削除する | 削除前後のOptions/IndexedDB |
| NOTIFY-01 | 3通知を個別にON/OFFし、Daily Report、高カロリー、長時間条件を発生させる | ON時だけ通知し、cooldown内で重複せず、click先が正しい | 通知と遷移先 |
| RETAIN-01 | 保持期間より古いrecordを用意してcleanup alarmを発火する | 期限切れrecordだけ削除し、境界日と新しいrecordを保持する | cleanup前後のIndexedDB |

実サイトのDOMは変更されるため、X、YouTube、ChatGPT、Gemini、ニュースの各ケースでは次も記録します。

- 検証URLのdomainとページ種別（URL全文や本文は不要）
- 抽出できた要素種別（post、video title、conversation、articleなど）
- console errorと既知のDOM制約
- 利用したログイン状態とコンテンツが証跡から除外されていること

## 4. 実行結果テンプレート

| 項目 | 記録 |
|---|---|
| Candidate commit | `<full SHA>` |
| ZIP SHA-256 | `<hash>` |
| 実行日 / 実行者 | `<YYYY-MM-DD / name>` |
| Windows | `<edition / build>` |
| Chrome Stable | `<full version>` |
| 自動test | `<PASS/FAIL + log location>` |
| 手動test | `<PASS/FAIL/BLOCKED counts>` |
| P0/P1 open issues | `<none or issue URLs>` |
| 制約 | `<none or details>` |
| 判定 | `<GO / NO-GO>` |

trusted tester buildを提供できるのは、全P0/P1がcloseされ、上表の自動testと必須手動caseがPASSで、配布ZIPのSHA-256が記録された場合だけです。

## 5. 現在の実行状況

- 2026-08-29: 自動テスト基盤と手動ケースを追加。
- Windows + Chrome Stableの実機結果: **未実行**。このcheckoutを実機で実行し、結果テンプレートを埋めるまでtrusted tester提供はNO-GO。
- このLinux作業環境にはChrome/Chromium実行ファイルがなく、Chrome Stableの手動確認は代替していない。
