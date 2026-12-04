# Chrome権限とデータフローの説明

Mind Intake v0.1.1が要求する権限、許可のタイミング、処理データ、拒否・取消時の動作をChrome Web Store審査向けにまとめます。実装と`public/manifest.json`をソース・オブ・トゥルースとします。

## manifest権限

Dashboard・Daily Report・同意後Optionsの共通ナビは拡張内HTMLへの通常リンクを使い、同一タブ内で移動します。追加のChrome権限や外部通信は使用しません。

| 権限 | 取得時 | 用途 | データ |
|---|---|---|---|
| `storage` | インストール | 進行中tracker状態、通知cooldown、最終レポート日の端末内保存 | `chrome.storage.local`のみ。Chrome Syncは不使用 |
| `alarms` | インストール | 1分heartbeat、日次集計、保持期間cleanup | 時刻をトリガーとしてローカル処理を実行 |
| `idle` | インストール | PC放置時間をactiveSecondsから除外 | idle状態のみ |
| `scripting` | インストール | 許可済みAI・ニュースoriginへのcontent script動的登録 | 許可済みorigin以外には登録しない |
| `notifications` | インストール | ユーザーが有効化したDaily Report、高カロリー、長時間セッション通知 | ローカル集計から通知を生成 |
| X / Twitter・YouTube host access | インストール | 固定対象ページの閲覧時間と内容傾向の計測 | 対象ページURL、タイトル、安全な短い表示テキストを端末内処理 |
| ChatGPT・Gemini host access | AI toolsをオンにした時 | 許可したAI会話ページの閲覧時間と内容傾向の計測 | 表示済みの会話を含む短いテキストを端末内処理 |
| 登録ニュースorigin host access | ドメイン追加時 | そのoriginだけの閲覧時間と内容傾向の計測 | 記事タイトルと本文冒頭を端末内処理 |

`tabs`と`activeTab`は要求しません。権限のない任意タブのURLを読まないため、ニュースドメインはOptionsで明示入力します。`chrome.tabs.query`、タブイベント、`chrome.tabs.create`は、固定または実行時に許可されたhost accessの範囲で使用します。

## 固定host permissions

X / TwitterのDMページ（`/messages`、`/i/chat`、`/i/messages`と配下）は権限の有無にかかわらず、本文・タイトルの抽出、分類、閲覧時間計測から除外します。通常ページもDMパネル・ダイアログを除く公開投稿本文のみを抽出し、タイトル・説明・body fallbackは使いません。backgroundでも送信元と現在タブURLを照合します。追加の権限は要求しません。

インストール時の固定対象は、manifestとstatic content scriptで同一の4パターンです。

- `https://x.com/*`
- `https://twitter.com/*`
- `https://www.youtube.com/*`
- `https://m.youtube.com/*`

ChatGPT、Gemini、ニュースサイトは固定host permissionsに含めません。

## 実行時に要求するhost access

AI toolsをオンにしたユーザー操作内で、次の3パターンだけをまとめて要求します。

```ts
chrome.permissions.request({
  origins: [
    "https://chatgpt.com/*",
    "https://chat.openai.com/*",
    "https://gemini.google.com/*"
  ]
});
```

ニュース追加では、入力・正規化した具体的なHTTPS originだけを要求します。

```ts
chrome.permissions.request({
  origins: ["https://example-news.com/*"]
});
```

manifestの`optional_host_permissions`は`https://*/*`ですが、この宣言だけでは全HTTPSサイトへのアクセスを取得しません。ユーザーが指定したoriginごとのChrome許可が必要です。HTTP origin、ワイルドカードドメイン、`<all_urls>`は要求しません。

拒否時は設定へ有効状態を保存せず、content scriptも登録しません。AI toolsをオフにすると3つのAI originを返却します。Chromeのサイトアクセス設定から権限が取り消された場合も、設定をオフにして動的scriptを解除し、既に開いているページからのmessageをbackground側で拒否します。

## 審査向けデータフロー

| 段階 | 処理 | 保存・送信 |
|---|---|---|
| 1. 同意 | 初回セットアップで同意と対象サイトを選択 | 同意前は抽出・記録・通知なし |
| 2. 抽出 | URL、タイトル、最大500文字の表示テキストを端末内メモリへ抽出。フォーム、入力欄、編集可能領域は除外 | 生データは一時的。外部送信なし |
| 3. 分類 | backgroundが対象設定とhost accessを再確認し、端末内ルールで分類 | 外部AI API・分析サービス不使用 |
| 4. 最小化保存 | URLを擬似URLキーとハッシュへ、タイトル・スニペットをハッシュ・特徴へ変換 | IndexedDBと`chrome.storage.local`だけに保存 |
| 5. 集計・表示 | Popup、Dashboard、Daily Report、通知を生成 | 第三者共有、広告利用、販売なし |
| 6. 削除 | 保持期間cleanup、活動削除、全リセット | 全リセットではAI・ニュース権限も返却 |

AI会話ページでは、表示済みのユーザー発言と応答も分類用の一時テキストに含まれ得ます。生のURL、タイトル、会話、記事本文、投稿本文は保存しません。ハッシュはデータ最小化のための表現であり、暗号化や完全な匿名化を保証するものではありません。

## Chromeの警告文と確認基準

Chromeの表示言語やバージョンで文言が変わるため、次は英語UIでの想定です。公開候補ZIPごとにWindowsのChrome Stableとクリーンプロファイルで実表示を記録します。

| 操作 | 想定警告文 |
|---|---|
| インストール | `Read and change your data on a number of websites` / `Display notifications` |
| AI toolsをオン | `Read and change your data on chat.openai.com, chatgpt.com, and gemini.google.com` |
| `example-news.com`を追加 | `Read and change your data on example-news.com` |
| `tabs` / `activeTab` | 表示なし（要求しない） |

## Chrome Web Store申告

- 単一目的: 選択された対象サイトの利用時間と内容傾向を端末内で分類・集計し、ユーザー自身の振り返りに表示する
- 閲覧履歴相当データの理由: 対象サイト、滞在時間、内容傾向を日次に集計するため
- 保存場所: ユーザー端末内のIndexedDBと`chrome.storage.local`
- 外部送信、販売、広告利用、第三者共有、人による閲覧: なし
- AI利用: v0.1.1はルールベース分類のみ。外部AI APIとChrome Built-in AIは不使用
- 指標の性質: セルフリフレクション用であり、医療・心理上の診断、治療、助言ではない

- プライバシーポリシー: https://github.com/t-yamsaki/MindIntake/blob/main/PRIVACY.md
- サポート: https://github.com/t-yamsaki/MindIntake/issues

## クリーンプロファイル確認項目

1. 同意前に閲覧データが保存されず、計測・AI tools・通知がオフである。
2. AI tools未選択ではChatGPT・Geminiにtrackerが登録されない。
3. AI toolsまたはニュースoriginの許可拒否・取消後は記録されない。
4. 許可時は指定originだけが追加される。
5. X / Twitter、YouTube、許可済みAI、登録ニュース、Popup、Dashboard、Report、通知が`tabs` / `activeTab`なしで動作する。
6. 保存データに生のURL、タイトル、スニペットが含まれない。
7. 活動削除と全リセットがポリシーどおり動作する。
8. `npm run test && npm run build:release && npm run release:check`が成功する。
