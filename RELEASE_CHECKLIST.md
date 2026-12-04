# Mind Intake v0.1.1 Release Checklist

## Blocking items

- [ ] Confirm the Chrome Web Store publisher name
- [ ] Make the GitHub repository public
- [ ] Confirm the public privacy policy URL opens without authentication: https://github.com/t-yamsaki/MindIntake/blob/main/PRIVACY.md
- [ ] Confirm the public support URL opens without authentication: https://github.com/t-yamsaki/MindIntake/issues
- [ ] Prepare store screenshots from a clean profile

## Automated checks

- [ ] `npm ci`
- [ ] `npm audit --audit-level=high`
- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run test`
- [ ] `npm run test:e2e:install`
- [ ] `npm run test:e2e`
- [ ] Windowsで`npm run test:e2e:headed`（`docs/PLAYWRIGHT_E2E_ja.md`）
- [ ] E2E全シナリオ成功・runtime errorなし。失敗時はPNG・traceとIssueを記録
- [ ] 固定ページE2EとChrome Stable実サイト手動検証を区別して結果を保存
- [ ] DM除外E2E成功。Chrome Stable実サイトでもDM一覧・会話・パネル・通常→DM→通常のSPA遷移を確認（`SITE-X-DM-01`）
- [ ] `npm run release:package`
- [ ] Confirm `release/mind-intake-v0.1.1.zip` exists
- [ ] Confirm `release/mind-intake-v0.1.1.zip.sha256` matches the ZIP
- [ ] Confirm the ZIP root contains `manifest.json`
- [ ] Confirm the ZIP contains no source maps, tests, or development-only files

## Documentation and manifest

- [ ] 共通ナビで3画面間を同一タブで移動できる。初回同意前のOptionsで非表示、現在項目・キーボード・狭い表示幅・保存データ維持を確認（`NAV-01`）

- [ ] `LICENSE`はApache-2.0全文、`NOTICE`の著作権者・年を確認
- [ ] README・package metadata・名称／ロゴ利用方針が一致し、コードの有料再配布を制限していない
- [ ] 実行時依存更新後に`npm ci`と`npm run licenses:update`を実行し、第三者ライセンス表示を確認
- [ ] ZIP内の`LICENSE`・`NOTICE`・`TRADEMARKS.md`・`THIRD_PARTY_NOTICES.txt`が原本と一致（`release:check`で自動検証）

- [ ] `package.json` and manifest versions are both `0.1.1`
- [ ] Name and description match `docs/STORE_LISTING_ja.md`
- [ ] README, SPEC, AGENT, privacy policy, permission disclosure, store listing describe the same v0.1.1 scope
- [ ] No implemented v0.1.1 feature is listed as future work
- [ ] AI tools site tracking and future AI classification are clearly distinguished
- [ ] Privacy policy accurately separates transient raw processing from locally stored minimized data
- [ ] Retention, activity deletion, full reset, backup/import behavior match implementation
- [ ] Information-intake metrics are described as self-reflection aids, not medical or diagnostic claims
- [ ] Repository-relative documentation links resolve
- [ ] Public privacy and support URLs are final and resolve after repository publication

## Manifest and permissions

- [ ] 16 / 32 / 48 / 128px PNG icons render correctly
- [ ] Fixed host permissions contain only X / Twitter and YouTube
- [ ] Static content script matches equal the fixed host permissions
- [ ] ChatGPT and Gemini require a user-triggered optional permission request
- [ ] News domains require a user-triggered, origin-specific optional permission request
- [ ] `tabs` and `activeTab` are not requested
- [ ] Permission warnings, purposes, and data flow match `docs/PERMISSIONS_ja.md`
- [ ] No remote code, remotely hosted JavaScript, external data transmission, or `eval` is included

## Chrome clean-profile smoke test

実行手順、期待結果、証跡、結果テンプレートは`docs/CHROME_RELEASE_SMOKE_TEST_ja.md`を使用する。チェックはWindowsのChrome Stableで公開候補commitを実行した場合だけ付ける。

- [ ] Candidate commit、ZIP SHA-256、Windows build、Chrome Stable version、実行者を記録
- [ ] Load unpacked、install warning、manifest、service worker（INST-01）
- [ ] 初回同意前の非収集、対象選択、Popup空状態（CONSENT-01〜02）
- [ ] X、YouTube、ChatGPT、Gemini、許可済みニュースdomain（SITE-X/YT/AI/NEWS）
- [ ] AI・ニュース権限の許可、拒否、取消、再許可
- [ ] tab切替、window blur、idle、tracking OFF（STATE-01〜02）
- [ ] ブラウザ/service worker再起動で重複時間なし（STATE-03）
- [ ] ローカル日付のmidnight split（TIME-01）
- [ ] IndexedDB v1→v2 migrationで既存record保持（MIGRATE-01）
- [ ] Popup、Dashboard、Daily Report、Options（UI-01）
- [ ] 分類補正、rules、preview、export/import（DATA-01〜02）
- [ ] 活動データ削除、全reset（DATA-03）
- [ ] 通知ON/OFF、発火、click先、cooldown（NOTIFY-01）
- [ ] 保持期間cleanupと境界record（RETAIN-01）
- [ ] 保存領域に生URL、タイトル、スニペットが残らないことを確認
- [ ] FAIL/BLOCKEDと既知の実サイトDOM制約をIssue URL付きで記録
- [ ] P0/P1 open issueが0件
- [ ] GO / NO-GOを記録

### Current verification status

- [x] Playwright同梱Chromium向けのextension-owned UI/storage自動スモークテストを追加（2026-08-29）
- [x] Windows Chrome Stable向けのクリーンプロファイル手順と手動ライブサイトcaseを追加（2026-08-29）
- [ ] Windows + Chrome Stableで全caseを実行（未実行のため一般提供はNO-GO）

## Store submission

- [ ] Upload the generated ZIP without modification
- [ ] Add the short and detailed descriptions from `docs/STORE_LISTING_ja.md`
- [ ] Add privacy disclosures matching `PRIVACY.md` and `docs/PERMISSIONS_ja.md`
- [ ] Add screenshots showing Popup, Dashboard, Daily Report, and Options
- [ ] Complete the single-purpose and permission justifications
- [ ] Confirm the listing does not advertise future AI classification or Serendipity Engine as current functionality
- [ ] Save the submitted ZIP, SHA-256, listing text, screenshots, and review responses with the release tag
