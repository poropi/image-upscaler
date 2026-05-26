# 配布対応 MVP 設計書

作成日: 2026-05-27
対象ブランチ: `develop`
前段: 全機能実装完了済み(`651c193` まで)

## 1. 目的と背景

`develop` ブランチで MVP 機能(画像アップスケーリング、バッチ処理、プレビュー比較)は完成済み。ただし `npm run tauri dev` で動かす形でのみ動作確認可能。
本フェーズで `.dmg` を生成し、開発環境を持たない macOS ユーザーに配布可能な形にする。

成功条件:
- `npm run tauri build` で `.dmg` が生成される
- 別の macOS Apple Silicon マシン(クリーンな環境)で `.dmg` をマウント → `Applications` にドラッグ → 「右クリック → 開く」で起動できる
- 起動後、全機能(D&D、バッチ、キャンセル、プレビュー)が `dev` モードと同等に動く

## 2. 確定要件

| 項目 | 内容 |
|---|---|
| 配布対象 | 内部(自分・社内・許可同僚)のみ |
| コード署名 | adhoc 署名(無料、Apple Developer Program 不要) |
| Notarization | 無し |
| Gatekeeper 対応 | README で「右クリック→開く」手順を案内 |
| 対象 OS | macOS 11.0 以上 |
| 対象アーキ | Apple Silicon(aarch64-apple-darwin)のみ |
| 配布形式 | .dmg(+ 副産物として .app も生成される) |
| アプリ表示名 | Image Upscaler |
| Bundle identifier | com.poropi.image-upscaler |
| version | 0.1.0 |
| アイコン | シンプルなオリジナルアイコンを生成(SVG → PNG → tauri icon) |
| Cargo パッケージ名 | image-upscaler |
| npm パッケージ名 | image-upscaler |

## 3. 変更対象ファイル

新規:
- `src-tauri/icons/source.svg` — アイコンソース(1024×1024)
- `README.md`(上書き)

変更:
- `src-tauri/tauri.conf.json` — productName, identifier, bundle.targets, bundle.macOS, bundle.category, descriptions
- `src-tauri/Cargo.toml` — `[package].name`, `[lib].name`
- `src-tauri/src/main.rs` — `[lib].name` 変更に追従し `image_upscaler_lib::run()` を呼ぶよう更新
- `package.json` — `"name"`
- `src-tauri/icons/*` — `cargo tauri icon` による上書き再生成

## 4. アイコンデザイン

ミニマル、macOS 標準スタイル(角丸 squircle 風)。

**source.svg(1024×1024)概要:**
- 背景: 青(#3B82F6)→ 紫(#8B5CF6)のリニアグラデーション、角丸 200px の正方形
- 中央モチーフ:
  - 小さなピクセル(64×64、白塗りつぶし、左下)
  - 大きなピクセル(192×192、白塗りつぶし、右上)
  - 2 つを繋ぐ細い斜めの矢印(白、線幅 16px)
- 全体パディング 160px

このデザインは「小→大」「アップスケール」のメタファーを示し、フォント不要・ベクター 1 枚で完結する。

**生成パイプライン:**
1. `source.svg` を手動でリポジトリにコミット
2. ビルド時に `rsvg-convert source.svg -w 1024 -h 1024 -o source.png` で PNG 化
3. `cd src-tauri && cargo tauri icon icons/source.png` で全サイズ(.png/.icns/.ico)を生成

`rsvg-convert` が無い場合のフォールバック: 既存の `icons/icon.png`(scaffold 由来)をそのまま使い、PNG 直入力で `cargo tauri icon` を叩く。または ImageMagick `magick convert source.svg -resize 1024x1024 source.png` を試す。

## 5. tauri.conf.json 変更

```json
{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": "Image Upscaler",
  "version": "0.1.0",
  "identifier": "com.poropi.image-upscaler",
  "build": {
    "frontendDist": "../dist",
    "devUrl": "http://localhost:1420",
    "beforeDevCommand": "npm run dev",
    "beforeBuildCommand": "npm run build"
  },
  "app": {
    "windows": [
      {
        "title": "Image Upscaler",
        "width": 1100,
        "height": 760
      }
    ],
    "security": {
      "csp": null
    }
  },
  "bundle": {
    "active": true,
    "targets": ["app", "dmg"],
    "category": "GraphicsDesign",
    "shortDescription": "AI image upscaling using Real-ESRGAN",
    "longDescription": "Upscale images 2x/4x using Real-ESRGAN AI models. Supports general photos and anime illustrations. Apple Silicon only.",
    "icon": [
      "icons/32x32.png",
      "icons/128x128.png",
      "icons/128x128@2x.png",
      "icons/icon.icns",
      "icons/icon.ico"
    ],
    "externalBin": ["binaries/realesrgan-ncnn-vulkan"],
    "resources": ["resources/models/*"],
    "macOS": {
      "minimumSystemVersion": "11.0",
      "signingIdentity": "-"
    }
  }
}
```

主な変更点:
- `productName`: アプリ表示名
- `identifier`: bundle ID
- `app.windows[0].title`: ウィンドウタイトル
- `app.windows[0].width/height`: 起動時サイズ(UI に合わせて広めに)
- `bundle.targets`: `"all"` → `["app", "dmg"]`(明示)
- `bundle.category`: macOS 標準カテゴリ
- `bundle.macOS.signingIdentity: "-"`: adhoc 署名
- `bundle.macOS.minimumSystemVersion`: 11.0

## 6. Cargo.toml / package.json 変更

`src-tauri/Cargo.toml`:
```toml
[package]
name = "image-upscaler"
version = "0.1.0"
description = "AI image upscaling app"
edition = "2021"

[lib]
name = "image_upscaler_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

# 以下、[dependencies]/[build-dependencies] は既存のまま
```

`package.json`:
```json
{
  "name": "image-upscaler",
  "private": true,
  "version": "0.1.0",
  ...
}
```

## 7. ビルドプロセス

開発者ローカルで実行:
```bash
cd /Users/poropi/Documents/develop/imageUpscaling
source "$HOME/.cargo/env"
npm run tauri build -- --target aarch64-apple-darwin
```

成果物:
- `src-tauri/target/aarch64-apple-darwin/release/bundle/macos/Image Upscaler.app`
- `src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/Image Upscaler_0.1.0_aarch64.dmg`

`.dmg` を配布する。

## 8. README

`README.md` の章立て:

```markdown
# Image Upscaler

Real-ESRGAN を使った画像アップスケーリング macOS アプリ。

## 動作環境
- macOS 11.0 以上
- Apple Silicon (M1 / M2 / M3 / M4)

## インストール
1. `Image Upscaler_0.1.0_aarch64.dmg` をダブルクリックしてマウント
2. `Image Upscaler.app` を `Applications` フォルダにドラッグ
3. Finder で `Applications` を開く
4. **初回のみ**: `Image Upscaler.app` を **Control + クリック → 「開く」** を選択 → 警告ダイアログで **「開く」** をクリック
5. 2 回目以降は通常通りダブルクリックで起動

### 隔離属性を一括解除したい場合(上級者向け)
```bash
xattr -dr com.apple.quarantine "/Applications/Image Upscaler.app"
```

## 使い方
1. 画像をウィンドウにドラッグ&ドロップ、または「ファイルを選択」ボタンから追加(PNG/JPG/WebP)
2. 倍率(2x / 4x)、モデル(一般 / アニメ)を選択
3. 「アップスケール開始」をクリック
4. 完了行をクリックすると Before/After スライダー比較が開く
5. 出力は入力と同じフォルダに `<元名>_x<倍率>.png` として保存

## 制約
- Apple Silicon Mac でのみ動作(Intel Mac 非対応)
- 大きな画像(8K 以上)を 4x にすると GPU メモリ不足になる場合あり
- コード署名は adhoc。「身元不明な開発者」の警告が出るが、上記手順で 1 度だけ許可すれば以降は通常起動可能
```

## 9. 検証手順

ビルド完了後の確認:

1. **ローカル起動確認**
   - `open "/Users/poropi/Documents/develop/imageUpscaling/src-tauri/target/aarch64-apple-darwin/release/bundle/macos/Image Upscaler.app"`
   - 隔離属性を付与しないローカル起動なので Gatekeeper をスキップ
   - 1 枚アップスケールできることを確認

2. **DMG マウント確認**
   - `open "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/Image Upscaler_0.1.0_aarch64.dmg"`
   - マウントされて中身が見えること
   - .app を Applications にコピー → 「右クリック → 開く」で起動できること

3. **クリーン環境シミュレーション(任意)**
   - 別ユーザー or 他のマシンで実際に dmg を渡し、README の手順通りに起動できることを確認

## 10. リスクと前提

- **`models_dir` パスの再確認**: リリースビルドの `.app/Contents/Resources/` 配下に `resources/models/*` がコピーされる前提。実行時に sidecar が "models not found" 系のエラーを返したら、`src-tauri/src/sidecar.rs` の `resource_dir().join("resources").join("models")` を `BaseDirectory::Resource` 経由解決に変更する(本フェーズ内で対応)
- **巨大な dmg**: 同梱バイナリ+モデルで 70MB 程度。dmg は圧縮されて少し小さくなる程度
- **`rsvg-convert` 未インストール**: `brew install librsvg` をユーザーに依頼。または手元で 1024×1024 の PNG を直接用意するフォールバック手順を README/プランに記載

## 11. スコープ外(後続フェーズ)

- Apple Developer ID 経由の正式署名・notarization
- 自動アップデータ(Tauri updater)
- Windows / Linux ビルド
- CI/CD によるリリース自動化
- App Store 配布
