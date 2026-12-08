# Chrome拡張の画面付きE2E

## 実行

リポジトリ指定のNode.jsとnpmを使います。Windows PowerShellでも同じnpmコマンドを実行できます。

```sh
npm ci
npm run test:e2e:install
npm run test:e2e:headed
```

毎回型チェックと専用ビルドを行い、Playwright同梱Chromiumを表示します。実行中はテスト用ウィンドウを操作しないでください。実時間・タブのフォーカスを使うため、画面ロックや別アプリへの切替は失敗の原因になります。

```sh
npm run test:e2e          # 同じテストをheadlessで実行
npm run test:e2e:debug    # Inspectorでステップ実行
npm run test:e2e:headed -- --grep "content script"
```

Inspector停止中も時間は進みます。閲覧秒数の上限に関する失敗は通常実行で再確認してください。`playwright.config.mjs`は1 worker、再試行なし、各60秒、条件待機10秒を基本にしています。

## 分離と再現性

- `.e2e-dist/`へビルドし、通常の`dist/`とインストール済み拡張を上書きしません。
- 各テストがOS一時フォルダーへ専用プロファイルを作り、終了後に削除します。日常利用中のChromeへの接続や拡張IDの固定は行いません。
- MV3 Service Workerと初回Optionsの起動を待ち、URLから拡張IDを取得します。
- YouTubeのURLに対し`tests/e2e/pages/youtube.html`を固定応答として返します。content script、Chromeタブイベント、メッセージ、IndexedDB、分類、集計、UIは実装そのものが動きます。対象外ページも固定応答とし、その他のテストページのHTTP(S)通信は遮断します。
- ログイン・実際のYouTubeサーバー・個人の閲覧データは使いません。追跡テストはセッションや分類を注入せず、UIから同意・対象設定を行います。既存のバックアップ／削除テストのみ合成レコードを投入します。
- 閲覧時間の増加と停止を短い観測区間・許容幅で確認し、長い固定sleepや時計の偽装は行いません。
- OS idleイベントだけは`prepare-e2e.mjs`が専用ビルドで購読を抑止します。無人実行中のOS idleで時間が止まるのを防ぐためです。通常の`dist/`には入らず、idleの正しさをこのE2Eで検証済みとは扱いません。タブイベント・実時間・content script・分類・保存はモックしません。

## シナリオと合格条件

| シナリオ | 検証 |
| --- | --- |
| clean install | MV3起動、同意前の非計測、同意保存、4画面の空状態 |
| settings and data | 計測設定保存、ルール・preview、backup/import、活動削除、全reset |
| popup buttons | PopupのボタンからDashboard・Report・Optionsを開く |
| shared navigation | 3画面間の全6方向の同一タブ遷移、現在項目、初回同意前の非表示、空状態、設定と活動データの維持、キーボード操作、320px表示 |
| real content script | 空の日次Reportを先に生成→固定YouTubeの抽出・分類・保存→他画面を開く前にReportを再読み込みして時間更新、対象外タブで停止、保存データ最小化、3画面の時間・カロリー整合 |
| toggles | All tracking・YouTubeのOFF／ONの保持、実際の計測・分類の停止／再開 |
| direct messages | X / TwitterのDM一覧・会話URLの非収集、DMパネルとメタデータの分類への非混入、公開投稿なし時の非抽出、SPA遷移の停止・再開、偽装snapshotのbackground拒否。実サービスのDOM検証は手動 |

全テストでページ例外・console error・Service Workerのconsole errorを検出します。Popupは`popup.html`をタブとして表示しています。ツールバーから開くネイティブPopupのサイズや閉じる動作は手動検証です。

公開候補commitでheaded E2Eと型検査・lint・unit・releaseチェックがすべて成功することを自動検証の合格条件とします。最終GO判断には、下記の手動検証も必要です。

## 失敗の調査

失敗テストごとに`test-results/playwright/`以下へ各画面PNGと`trace.zip`を保存します。出力に表示された実際のパスで開いてください。

```sh
npx playwright show-trace "test-results/playwright/<失敗テスト>/trace.zip"
```

動画が必要な場合（PowerShell）:

```powershell
$env:MIND_INTAKE_E2E_VIDEO = "1"
npm run test:e2e:headed
Remove-Item Env:MIND_INTAKE_E2E_VIDEO
```

動画は成功時も保存します。結果は次回実行時に置き換わるので、必要な証跡は別の場所に退避してください。プロファイル・結果・ビルドはGitに含めません。合成データだけを使い、実履歴・本文・認証情報を持ち込まないでください。

CIではUbuntuのXvfb上で同じheadedコマンドを実行し、失敗証跡を14日間保存します。これはWindows Chrome Stableでの検証結果ではありません。

## 公開前に手動確認する範囲

| 対象 | 分担 |
| --- | --- |
| 実サイトDOM | 固定YouTubeのみ自動化。実YouTube・X・AI・ニュースは実サイトで確認 |
| 権限の許可／拒否／取消 | Chromeの実プロンプトは手動。ユニットテストのモックを実権限の証明にしない |
| idle・ウィンドウ非アクティブ | タブ切替は自動。OS idle・ロック・別アプリへの移動は手動 |
| 通知 | 保存設定は自動。OS表示・クリック・cooldownは手動 |
| ブラウザ／worker再起動 | 今回のE2E対象外。手動手順で記録保持・時間の重複を確認 |
| 日跨ぎ | 純粋ロジックのunitと実際のローカルmidnightの手動確認を併用 |
| IndexedDB v1→v2 | スキーマunitに加え、既存プロファイルの移行を手動確認 |
| Chrome Stable・Popup | Windowsの専用Chrome Stableでツールバー操作を含む最終スモークテスト |

詳細は`RELEASE_CHECKLIST.md`と`docs/CHROME_RELEASE_SMOKE_TEST_ja.md`に従い、GO／NO-GOを記録します。
