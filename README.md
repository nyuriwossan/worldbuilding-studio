# 世界観設計工房 — Worldbuilding Studio

世界の理から、物語を紡ぐ。

選択肢と自由記入で、オリジナルの世界観を設計する無料のWebツールです。登録・APIキーは不要で、書いた内容を外部に送りません。

**開発中（Phase 3 完了、最終承認前）。** 動作確認用：https://nyuriwossan.github.io/worldbuilding-studio/ （GitHub Pages を有効にすると開けます）。正式な案内は、最終承認のあとに行います。

## 動かす

```sh
python3 -m http.server 8080   # → http://localhost:8080/
```

ビルドは不要です。ES Modules を使うため、`index.html` を直接開いても動きません。

## 構成

| 場所 | 内容 |
|---|---|
| `index.html`・`styles/`・`src/ui/` | 画面 |
| `src/core/` | 画面から独立した処理（継承・判定・単位・抽選・プリセット・命名・保存・資料の組み立て・点検・読み込みの検証） |
| `source/` | 辞書・意味説明・種族・ルール・プリセットの原稿（ここを編集する） |
| `data/` | 原稿から生成したデータ（手で編集しない） |
| `tools/`・`tests/`・`samples/` | 生成と検証の道具、自動テスト、作品の見本 |
| `docs/` | 報告書と設計資料 |

## 開発

```sh
npm run build      # 原稿 → data/ と docs/FIELDS.md・RULES.md
npm run validate   # 辞書の機械的検証
npm test           # 自動テスト（LOREBOOK_LAB と OC_MAKER に手元のクローンを指定すると、互換性も確認）
python3 tests/e2e/ui.py http://localhost:8080/       # 画面の通し試験（Playwright が必要）
python3 tests/e2e/phase3.py http://localhost:8080/   # 点検・書き出し・作品管理
python3 tests/e2e/webkit.py http://localhost:8080/   # WebKitGTK での試験
```

依存ライブラリはありません（Node.js 22 で確認）。`tools/ledger.mjs` だけは、5者の調査資料を展開したフォルダが必要です（資料はこのリポジトリに含めていません）。

## 文書

- [Phase 3 報告書](docs/PHASE3_REPORT.md)／[Phase 2 報告書](docs/PHASE2_REPORT.md)／[Phase 2 設計](docs/PHASE2_DESIGN.md)／[Phase 1 報告書](docs/PHASE1_REPORT.md)
- [データ形式](docs/SCHEMA.md)／[画面](docs/UI.md)／[項目一覧](docs/FIELDS.md)／[ルール一覧](docs/RULES.md)／[辞書の変更点](docs/CHANGELOG_DICTIONARY.md)
- [既存工房の再利用](docs/REUSE.md)／[Phase 1 の品質検査](docs/QA.md)
