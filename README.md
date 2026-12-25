# 世界観設計工房 — Worldbuilding Studio（Phase 1）

世界の理から、物語を紡ぐ。

**開発中。まだ公開していない。** このフォルダは、Phase 1（要件定義・辞書統合・設計）の成果物。

まず [docs/PHASE1_REPORT.md](docs/PHASE1_REPORT.md) を読む。

| 場所 | 内容 |
|---|---|
| `source/` | 辞書・種族・ルール・プリセットの原稿（ここを編集する） |
| `data/` | 原稿から生成した配布用データ（手で編集しない） |
| `tools/` | 生成・検証・変換の道具。依存ライブラリなし（Node.js 22で確認） |
| `tests/` | 自動テスト |
| `prototype/` | 検証用の画面試作。本実装ではない |
| `samples/` | 作品データの見本 |
| `docs/` | 報告書と設計資料 |

```sh
node tools/build.mjs              # 原稿 → data/
node tools/ledger.mjs <資料>      # 5者の資料との対応づけ（展開したフォルダを指定）
node tools/validate.mjs           # 機械的検証
node tools/docs.mjs               # FIELDS.md と RULES.md
node tools/bundle-prototype.mjs   # 試作用のデータ
node --test tests/*.test.mjs      # LOREBOOK_LAB と OC_MAKER に手元のクローンを指定すると互換性も確認
```

`ledger.mjs` に渡すフォルダには、資料を `01_muse`・`02_grok`・`04_copilot`・`05_manus` の名前で展開しておく。
