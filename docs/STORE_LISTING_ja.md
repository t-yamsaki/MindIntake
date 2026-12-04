# Mind Intake Chrome Web Store 掲載文

## 名前

Mind Intake

## 短い説明

SNS・動画・AI・ニュースの閲覧時間と内容傾向を端末内で分析し、情報摂取カロリーとして可視化します。

## 詳細説明

Mind Intakeは、日々の情報摂取を「時間」だけでなく、内容の傾向も含めて振り返るためのChrome拡張です。

X、YouTube、ユーザーが許可したChatGPT・Gemini、ユーザーが登録してChromeの権限を許可したニュースサイトを対象に、アクティブな閲覧時間を記録します。ページのタイトルや安全に抽出した短い表示テキストを端末内でルールベース分類し、炎上、比較、不安、学習、創造性、偶発的発見の傾向を情報摂取カロリーとして表示します。

主な機能:

- 今日の閲覧時間と情報摂取カロリー
- Dashboard・Daily Report・設定間を同じタブで移動できる共通ナビゲーション
- サイト別・カテゴリ別の内訳と7日間のDashboard
- Daily Reportと翌日の情報摂取方針
- 分類結果の手動修正
- 手動・feedback由来ルール、ルールのON/OFF、重複警告、サイト限定ルール
- Rule Previewとサイト別カテゴリ補正
- 通知、7 / 30 / 90日の保持期間、対象サイトの設定
- FeedbackとルールのJSON・CSV出力
- 設定とルールのバックアップ・復元
- 活動データ削除と全リセット

プライバシー:

- 初回同意と対象選択が完了するまでは閲覧データを収集しません
- 分類と集計は端末内で実行し、外部AI API、分析サービス、広告サービスへ送信しません
- URL、タイトル、最大500文字の安全な短いテキストは分類時に一時処理し、生データのまま保存しません
- 保存時は擬似URLキー、ハッシュ、サイト種別、時間、分類、集計などへ最小化します
- パスワード欄、フォーム、入力中テキスト、編集可能領域は抽出しません
- X / TwitterのDM専用ページは抽出・分類・時間計測から除外します。通常ページも公開投稿本文のみを読み、DMパネル・ダイアログは抽出しません
- AI toolsとニュースサイトは、ユーザーがChromeの具体的なorigin権限を許可した場合だけ計測します
- 保存データはOptionsから削除でき、全リセットでは追加権限も返却します

ChatGPT / Geminiの計測は、表示済み会話を端末内のルールで分類する機能です。外部AIを分類エンジンとして利用する「AI分類」はv0.1.1に含まれません。

情報摂取カロリーと各カテゴリの数値は、自分の傾向を振り返るための参考指標です。医療・心理上の診断、治療、助言を提供するものではありません。

## 単一目的

ユーザーが選択した対象サイトのアクティブ閲覧時間と内容傾向を端末内で記録・分類し、日次の情報摂取傾向として可視化すること。

## カテゴリ候補

Productivity

## v0.1.1 リリースノート

- X、YouTube、許可制のChatGPT・Gemini・ニュースドメイン計測
- Popup、Dashboard、Daily Reportと通知
- ルールベース分類、情報摂取カロリー、分類修正
- ルール管理、重複警告、サイト限定ルール、Rule Preview
- Feedback / Rules出力、設定・ルールのバックアップ・復元
- 保持期間、自動削除、全リセット
- 配布ZIPの自動検証と拡張機能UIのスモークテスト

## URL

ソースコードはApache License 2.0で公開します。名称・ロゴの利用方針はリポジトリの`TRADEMARKS.md`、第三者ソフトウェアの表示は`THIRD_PARTY_NOTICES.txt`を参照してください。

- プライバシーポリシー: https://github.com/t-yamsaki/MindIntake/blob/main/PRIVACY.md
- サポート: https://github.com/t-yamsaki/MindIntake/issues

リポジトリをpublicにした後、送信前に両URLをシークレットウィンドウで開けることを確認します。

## 権限・データ申告

- 固定host access: X / Twitter、YouTube
- ユーザー操作時の任意host access: ChatGPT、Chat OpenAI、Gemini、登録ニュースorigin
- `tabs` / `activeTab`: 不使用
- 保存: IndexedDB、`chrome.storage.local`（Chrome Syncは不使用）
- 外部送信、第三者共有、販売、広告利用、人による閲覧: なし

詳細な権限理由とデータフローは`docs/PERMISSIONS_ja.md`、保存・削除方針は`PRIVACY.md`を使用して申告します。

## 将来機能（掲載文へ含めない）

- AI分類、ローカルLLM、外部AI API連携
- Serendipity Engineによる推薦
- Obsidian / Notionなどとの連携
