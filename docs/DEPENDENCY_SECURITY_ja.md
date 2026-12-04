# 依存関係のセキュリティ更新

確認日: 2026-11-15

## 更新方針

GitHub Advisory Database、上流のセキュリティアドバイザリ、npmレジストリを確認し、既存のメジャーバージョン内で開発用依存を更新しています。`package-lock.json` をコミットし、CIでは `npm ci` と `npm audit --audit-level=high` を実行します。

主な解消対象と採用バージョン:

| パッケージ | 採用バージョン | アドバイザリ例 |
|---|---|---|
| Vite | 7.3.8 | [GHSA-9jrq-w75r-8gcw](https://github.com/vitejs/vite/security/advisories/GHSA-9jrq-w75r-8gcw) |
| Vitest / @vitest/mocker | 4.1.12 | [GHSA-82fw-gwwq-j7x9](https://github.com/advisories/GHSA-82fw-gwwq-j7x9) |
| brace-expansion | 1.1.22 / 5.0.13 | [GHSA-qhr7-859c-m2p7](https://github.com/juliangruber/brace-expansion/security/advisories/GHSA-qhr7-859c-m2p7) |
| browserslist | 4.29.5 | [GHSA-c83g-rgw3-j3cx](https://github.com/advisories/GHSA-c83g-rgw3-j3cx) |
| source-map-js | 1.2.2 | [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) |
| zod | 4.6.7 | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |
| minimatch（typescript-estree配下） | 11.0.8 | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) |

これらはビルド・lint・テスト用の依存です。監査結果は開発環境のリスクも含み、拡張機能の配布物にすべての依存が同梱されることを意味しません。監査で報告される脆弱性は新たな公開情報により変化するため、更新時に毎回再確認します。

## minimatchの限定override

`@typescript-eslint/typescript-estree@8.72.2` は `minimatch ^10.2.2` に依存しています。上記アドバイザリの修正は11.0.1以降であるため、`package.json` のoverrideでtypescript-estree配下だけを11.0.8に固定します。ESLint本体が使うminimatch 3系は変更しません。

`tests/tooling/parserCompatibility.test.mjs` は、パーサーのproject serviceを実際に呼び出し、globに一致するdotfileの許可と一致しないファイルの拒否を検証します。通常のlint・型検査・アプリケーションテストも合わせて実行してください。

typescript-estreeが修正版minimatchを正式に採用したら、このoverrideを削除し、lockfileを再生成して監査と互換性テストを再実行します。`npm audit fix --force` による古いtypescript-eslintへのダウングレードは行いません。

## TypeScriptの互換範囲

`@typescript-eslint/parser` と `@typescript-eslint/eslint-plugin` の8.72.2は、npmのpeerDependenciesで `typescript >=4.8.4 <6.1.0` を要求しています。TypeScript 7への単独更新は `npm ci` のERESOLVEを起こすため、現状は5.9.3を維持します。

Dependabotではtypescript-eslintの更新をまとめ、TypeScript 6.1以上を一時的に除外しています。typescript-eslint側の対応範囲が広がったら、この除外を見直し、TypeScript・パーサー・プラグインを整合した組み合わせで更新してください。
