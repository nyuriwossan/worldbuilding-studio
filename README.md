# 世界観設計工房 — Worldbuilding Studio

世界の理から、物語を紡ぐ。

選択肢と自由記入で、オリジナルの世界観を設計する無料のWebツールです。登録・APIキーは不要で、書いた内容を外部に送りません。

**https://nyuriwossan.github.io/worldbuilding-studio/** （v1.0.0）

## できること

- 22カテゴリの海図から、気になるところだけ決める。候補を選ぶことも、自由に書くこともできる。必ず書く項目はない。
- 「かんたん・じっくり・詳細」の3つの設計方法を、途中で切り替えられる。
- 国・地域・種族・組織・時代ごとの違いを、分けて決められる。
- おまかせ抽選、プリセット、名前の候補、物価と賃金の比較。
- 矛盾・要確認・深掘り提案を分けて知らせる点検。設定を自動で書き換えない。
- 設定資料（Markdown・テキスト）と、AIへの依頼文の書き出し。
- 複数の作品の保存、JSONでの控えと読み込み。

## 知っておいてほしいこと

- 作品は、使っている端末のブラウザの中だけに保存する。別の端末やブラウザとは共有されない。閲覧データを消すと消えるので、大切な作品は「データ」からJSONで残してほしい。
- iPhoneでホーム画面に追加するとき「Webアプリとして開く」を入れると、保存場所がSafariと別になる。
- 点検は、選んだ候補と数値から判定する。書いた文章の意味までは読まない。
- 名前の候補は、実在の名前と重なることがある。
- 詳しくは、画面の「使い方と注意」に。出典は [docs/CREDITS.md](docs/CREDITS.md)。

## 利用条件

- 個人・商用を問わず無料で利用できます。
- 通常の操作で得たプロンプト・文章等の出力物は、自由に編集・加工・公開・配布・再配布・販売・商用利用できます。出力物をもとに制作した作品も公開・販売できます。
- 利用報告・許可申請・クレジット表記は不要です。
- ツールの紹介・公式URLの共有は自由です。
- ツール本体の無断改変・転載・再配布・販売・有料提供、ソースコードの無断転用、内蔵辞書やデータベースの一括抽出・無断転載・転用、内蔵画像・デザイン素材等の無断転用は禁止します。

既存の許諾や第三者の権利・ライセンスについては、それぞれの条件に従ってください。詳細は [LICENSE](./LICENSE) を参照してください。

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
| `icons/`・`manifest.webmanifest` | アイコンとホーム画面の設定（`tools/icons.py` で作る） |
| `docs/` | 報告書と設計資料 |

## 開発

```sh
npm run build      # 原稿 → data/ と docs/FIELDS.md・RULES.md
npm run validate   # 辞書の機械的検証
npm test           # 自動テスト（LOREBOOK_LAB と OC_MAKER に手元のクローンを指定すると、互換性も確認）
python3 tests/e2e/ui.py http://localhost:8080/       # 画面の通し試験（Playwright が必要）
python3 tests/e2e/phase3.py http://localhost:8080/   # 点検・書き出し・作品管理
python3 tests/e2e/webkit.py http://localhost:8080/   # WebKitGTK での試験
python3 tests/e2e/compat.py                          # 前の版で作った作品を、いまの版で開く
```

依存ライブラリはありません（Node.js 22 で確認）。`tools/ledger.mjs` だけは、5者の調査資料を展開したフォルダが必要です（資料はこのリポジトリに含めていません）。

## 文書

- [変更の記録](CHANGELOG.md)／[出典と権利表記](docs/CREDITS.md)
- [Phase 4 報告書](docs/PHASE4_REPORT.md)／[Phase 3 報告書](docs/PHASE3_REPORT.md)／[Phase 2 報告書](docs/PHASE2_REPORT.md)／[Phase 2 設計](docs/PHASE2_DESIGN.md)／[Phase 1 報告書](docs/PHASE1_REPORT.md)
- [データ形式](docs/SCHEMA.md)／[画面](docs/UI.md)／[項目一覧](docs/FIELDS.md)／[ルール一覧](docs/RULES.md)／[辞書の変更点](docs/CHANGELOG_DICTIONARY.md)
- [既存工房の再利用](docs/REUSE.md)／[Phase 1 の品質検査](docs/QA.md)
