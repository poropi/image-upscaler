# Image Upscaler

Real-ESRGAN を使った画像アップスケーリング macOS アプリ。
複数画像をバッチ処理し、2x / 4x への高解像度化を行います。

設計書: [docs/superpowers/specs/2026-05-27-upscaler-mvp-design.md](docs/superpowers/specs/2026-05-27-upscaler-mvp-design.md)

## ダウンロード

最新の `.dmg` は **[Releases ページ](https://github.com/poropi/image-upscaler/releases/latest)** から取得してください。

## 動作環境

- macOS 11.0 以上
- Apple Silicon(M1 / M2 / M3 / M4)
- ※ Intel Mac は非対応

## インストール

1. `Image Upscaler_0.1.0_aarch64.dmg` をダブルクリックしてマウント
2. `Image Upscaler.app` を `Applications` フォルダにドラッグ
3. Finder で `Applications` を開く
4. **初回のみ**: `Image Upscaler.app` を **Control + クリック → 「開く」** を選択 → 警告ダイアログで **「開く」** をクリック
5. 2 回目以降は通常通りダブルクリックで起動

### 「破損しているため開けません」と表示される場合

ターミナルで以下を実行して隔離属性を一括解除してください:

```bash
xattr -dr com.apple.quarantine "/Applications/Image Upscaler.app"
```

その後、通常通り起動できます。

## 使い方

1. 画像をウィンドウにドラッグ&ドロップ、または「ファイルを選択」ボタンから追加(PNG / JPG / WebP)
2. 右パネルで倍率(2x / 4x)とモデル(一般 / アニメ)を選択
3. 「アップスケール開始」をクリック
4. 完了行をクリックすると Before/After スライダー比較が開く
5. 出力は入力と同じフォルダに `<元のファイル名>_x<倍率>.png` として保存(衝突時は連番)

「すべて中断」ボタンで処理中・待機中のファイルを一括キャンセルできます。

## 制約

- Apple Silicon Mac でのみ動作
- 大きな画像(8K 以上)を 4x にすると GPU メモリ不足で失敗する場合あり
- 出力形式は PNG 固定(可逆=劣化なし)
- コード署名は adhoc。「身元不明な開発者」の警告は上記手順で 1 度だけ許可すれば以降は出ません

## 開発者向け

開発環境セットアップ:

```bash
# Rust 1.95+ と Node.js 22+ が必要
npm install
npm run tauri dev
```

ビルド:

```bash
npm run tauri build -- --target aarch64-apple-darwin
# → src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/ に .dmg が生成
```

詳細は `docs/superpowers/specs/` 配下のスペックを参照。

## ライセンス

- 本アプリのソースコード: [MIT License](LICENSE)
- 同梱している Real-ESRGAN バイナリ・モデル、および ncnn フレームワークは BSD 3-Clause ライセンス。詳細は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照。
