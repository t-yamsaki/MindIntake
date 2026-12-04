# Mind Intake

SNS・動画・AIツール・ニュースの利用を「情報摂取カロリー」として可視化し、自分の情報摂取傾向を振り返るためのChrome拡張です。

Mind Intake v0.1.1 は、X / YouTube / 明示的に許可したChatGPT・Gemini / 登録したニュースサイトでのアクティブ閲覧時間とページ内容の傾向を端末内で集計します。分類はルールベースで、閲覧内容を外部サーバーやAI APIへ送信しません。

> 情報摂取カロリーと各カテゴリのスコアは、セルフリフレクションを支援する独自の参考指標です。医療・心理上の診断、治療、助言を目的としません。

## v0.1.1で実装済みの機能

- X / Twitter、YouTubeの固定対象計測
- ユーザーがChromeの権限を許可した場合だけ有効になるChatGPT / Gemini計測
- ユーザーが登録し、権限を許可したHTTPSニュースドメインの計測
- active tab / window / idleを考慮した閲覧時間計測
- ルールベース分類と情報摂取カロリー計算
- Popup、7日間のDashboard、Daily Report、翌日の方針
- Daily Report、高カロリー、長時間セッションの通知
- 分類結果の修正、手動・feedback由来ルール、ルールのON/OFF
- 重複ルール警告、サイト限定ルール、Rule Preview、サイト別カテゴリ補正
- Feedback / RulesのJSON・CSV出力
- 設定とルールのJSONバックアップ・復元
- 7 / 30 / 90日の保持期間、自動削除、活動データ削除、全リセット
- Playwrightによる拡張機能UI・storageの自動スモークテスト
- 再現可能なChrome Web Store向けZIPとGitHub Actionsのリリース検証

## リリース前に必要な検証

実装と自動検証は完了していますが、一般提供前に次の作業が必要です。

- WindowsのChrome Stableとクリーンプロファイルで全手動テストを実行する
- 実サイトのDOM抽出、権限の許可・拒否・取消、日跨ぎ、idle、通知、IndexedDB移行を確認する
- Chrome Web Storeのpublisher名、掲載画像、プライバシー申告を確定する
- 公開候補commitとZIPのSHA-256を記録し、P0 / P1 Issueが0件であることを確認する

手順と記録様式は[リリースチェックリスト](RELEASE_CHECKLIST.md)と[Chrome実機スモークテスト](docs/CHROME_RELEASE_SMOKE_TEST_ja.md)を参照してください。

## 将来の機能

- ユーザー許可制のAI分類（ローカルLLMまたは外部APIを選択できる設計）
- Serendipity Engineによる偏り検出と推薦
- Obsidian / Notionなどとの連携
- Chrome以外のブラウザやモバイル環境への展開

ChatGPT / Geminiの「AI tools計測」は、許可した会話ページを現在のルールベース分類で振り返る機能です。将来機能の「AI分類」とは異なります。

## 主な画面

Dashboard・Daily Report・Optionsの上部には共通ナビがあります。同じタブ内で画面を切り替え、現在の画面を強調表示します。初回同意前のOptionsでは表示しません。ツールバーのPopupは、従来どおり詳細画面を開く入口です。

### Popup

- 今日の閲覧時間と情報摂取カロリー
- 現在ページの分類
- 高負荷・ポジティブ傾向
- Daily Report、Dashboard、Optionsへの導線

### Dashboard

- 7日間の情報摂取カロリー推移
- サイト別・カテゴリ別の内訳
- Feedback Reviewと分類修正

### Daily Report

- 1日の要約とカテゴリドライバー
- サイト別内訳
- 翌日のおすすめ方針

### Options

- 対象サイト、通知、保持期間の設定
- AI toolsとニュースドメインの実行時権限
- 分類キーワード、ルール、サイト別補正、Rule Preview
- Feedback / Rulesの出力、設定・ルールのバックアップと復元
- 活動データ削除と全リセット

## 権限

manifestの固定権限は次のとおりです。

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

`tabs`と`activeTab`は要求しません。`optional_host_permissions`の宣言だけでは全HTTPSサイトへアクセスできません。ChatGPT / GeminiはユーザーがAI toolsをオンにした時、ニュースはユーザーが入力した具体的なHTTPS originについてだけChromeの許可を要求します。拒否または取消後は、そのサイトへのcontent script登録とbackgroundでの記録を停止します。

権限ごとの用途とChrome Web Store向け説明は[Chrome権限の説明](docs/PERMISSIONS_ja.md)を参照してください。

## データとプライバシー

初回セットアップで同意し、対象サイトを選ぶまでは閲覧データを収集しません。初期状態では計測・AI tools・通知はすべてオフです。

分類時には、対象ページのURL、タイトル、最大500文字の安全に抽出したスニペットを端末内メモリで一時的に処理します。AI会話ページでは、表示済みのユーザー発言と応答も抽出候補になります。フォーム、入力中テキスト、パスワード欄、編集可能領域は抽出対象から除外します。

X / TwitterのDMページ（`/messages`、`/i/chat`、`/i/messages`とその配下）は、タイトル・本文の抽出、分類、閲覧時間の計測から除外します。通常ページでも公開投稿本文だけを読み、DMパネル・ダイアログやページ全体・メタデータへのフォールバックは使用しません。DMへ移動すると計測を停止し、通常ページに戻ると再開します。

生のURL、タイトル、スニペットはIndexedDBへ保存しません。保存する主なデータは次のとおりです。

- ドメイン、サイト種別、開始・終了時刻、active / idle秒数
- URLから生成した擬似URLキーとURLハッシュ
- タイトル・スニペットのハッシュ、ページ種別などの最小化した特徴
- ルールベース分類、スコア、reason codes、日次集計
- ユーザー設定、分類feedback（任意のメモを含む場合あり）、分類ルール
- `chrome.storage.local`内の進行中tracker状態、通知cooldown、最終レポート日

ハッシュはデータ最小化のための表現であり、暗号化や完全な匿名化を保証するものではありません。保存先は端末内のIndexedDBと`chrome.storage.local`だけで、分析、広告、販売、第三者共有、外部AI APIへの送信はありません。

保持期間の自動削除は活動記録とfeedbackに適用されます。活動データ削除では設定と分類ルールを残し、全リセットでは権限を返却して全データを削除し、未同意・全機能オフの初期設定へ戻します。ユーザーがダウンロードしたexportファイルは拡張機能の外にあるため、拡張機能からは削除できません。

詳しくは[プライバシーポリシー](PRIVACY.md)を参照してください。問い合わせ・不具合報告は[GitHub Issues](https://github.com/t-yamsaki/MindIntake/issues)で受け付けます。

## 開発

Node.js 22.12以上が必要です。CIは`.nvmrc`のNode.js 22.12を使用します。

```bash
npm ci
npm run dev
```

Chromeで読み込む場合:

1. `npm run build`を実行する
2. `chrome://extensions`を開き、デベロッパーモードをオンにする
3. `dist/`を「パッケージ化されていない拡張機能」として読み込む

主な検証コマンド:

```bash
npm run typecheck
npm run lint
npm run test
npm run test:e2e
npm run test:e2e:headed
npm run release:package
```

初回実行前に`npm run test:e2e:install`を実行してください。画面付きE2Eは専用ビルドと一時プロファイルを使い、通常の`dist/`や日常利用中のChromeへ影響しません。セットアップ・デバッグ・trace／動画と手動確認の分担は[画面付きE2E](docs/PLAYWRIGHT_E2E_ja.md)を参照してください。

Pull Requestと`main`へのpushでは、GitHub Actionsが型検査、lint、unit test、依存関係監査、release build、パッケージ内容検証と、Xvfb上の画面付き拡張E2Eを実行します。`npm run release:package`は`release/mind-intake-v<version>.zip`とSHA-256ファイルを生成します。

詳細仕様は[SPEC.md](SPEC.md)、実装上の規約は[AGENT.md](AGENT.md)を参照してください。

## ライセンス

Copyright 2026 t-yamsaki

Mind Intakeは[Apache License 2.0](LICENSE)で公開しています。ライセンスの条件に従い、商用利用・改変・再配布が可能です。貢献に関する特許許諾、無保証、責任制限などの条件はLICENSE全文を参照してください。

名称・ロゴの利用は[名称・ロゴの利用方針](TRADEMARKS.md)を参照してください。派生版は公式版と区別できる名称・アイコンを使用し、公式の推奨や提携を示唆しないでください。この方針はコードの商用利用や有料再配布を禁止するものではありません。

著作権等の表示は[NOTICE](NOTICE)、配布に含む第三者ソフトウェアのライセンスは[THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)にまとめています。第三者ソフトウェアにはそれぞれのライセンスが適用されます。

通常のビルドと配布ZIPには、これら4つのファイルを同梱します。実行時依存を更新した場合は`npm ci`後に`npm run licenses:update`を実行し、生成された表示もコミットしてください。リリース検証は同梱漏れ・原本との不一致・依存更新後の表示漏れを検出します。
