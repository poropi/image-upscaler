# Upscaler MVP 設計書

作成日: 2026-05-27
対象ブランチ: `develop`
前段スキャフォールド: コミット `ae71707`(Tauri 2 + React 19 + Vite 7 + Tailwind 4)

## 1. 目的と背景

スキャフォールドは完成済み。本フェーズで「画像を劣化させずにアップスケーリングする」MVP 機能本体を実装する。
具体的には Real-ESRGAN(`realesrgan-ncnn-vulkan` バイナリ)を sidecar として呼び出し、複数画像をバッチで 2x / 4x にアップスケーリングし、結果を可逆形式(PNG)で保存できる macOS デスクトップアプリを完成させる。

成功条件:

- 写真とアニメ絵の両方で目視に耐える品質の出力が得られる
- 複数枚を投入してまとめて処理でき、進捗が見える
- Apple Silicon の macOS で `npm run tauri dev` から起動して上記が完結する

## 2. 確定要件

| 項目 | 内容 |
|---|---|
| アップスケーラ | `realesrgan-ncnn-vulkan`(sidecar) |
| 同梱モデル | `realesrgan-x4plus`(一般用)、`realesrgan-x4plus-anime`(アニメ用) |
| 倍率 | 2x / 4x(UI トグル) |
| バッチ | MVP から対応。GPU 競合回避のため**順次処理**(並列なし) |
| 入力 | PNG / JPEG / WebP(D&D / ファイル選択) |
| 出力 | PNG(可逆) |
| 出力先 | 入力と同じフォルダ |
| 命名 | `photo.jpg` → `photo_x4.png`。衝突時は `photo_x4_1.png` のように連番 |
| 進捗 | ファイルごとに `pending / running / done / error / cancelled` のステータス + % バー |
| プレビュー | 完了行クリックで Before/After スライダー比較モーダル |
| キャンセル | 行ごとの「中断」+ 全体「Cancel All」 |
| エラー | 1 枚失敗しても他は継続。エラー詳細を行に表示 |
| ターゲット | macOS(Apple Silicon)。GPU フォールバック無し |
| 配布 | MVP では `tauri build` まで作らない。`npm run tauri dev` で動けば完了 |
| バイナリ保管 | 通常の git にコミット(`src-tauri/binaries/`、`src-tauri/resources/models/`) |

## 3. アーキテクチャ

```
┌────────────── Frontend (React + Tailwind, Vite) ──────────────┐
│ App.tsx                                                       │
│ ├ DropZone        ─ D&D + ファイル選択ダイアログ                │
│ ├ FileList        ─ FileRow[] (個別ステータス & 進捗バー)       │
│ ├ SettingsPanel   ─ 倍率 (2x|4x) / モデル (general|anime)     │
│ ├ ActionBar       ─ Start / Cancel All                        │
│ └ PreviewModal    ─ Before/After スライダー比較                │
│                                                               │
│ state/store.ts (Zustand): files[], settings, runningIds       │
│ lib/tauri.ts: 型付け invoke / listen ラッパー                  │
└──────────────────────┬────────────────────────────────────────┘
                       │  invoke / events
┌──────────────────────▼────────────────────────────────────────┐
│ Tauri (Rust)                                                  │
│ ├ lib.rs       ─ setup, command registry                      │
│ ├ upscale.rs   ─ upscale_image / cancel_upscale / progress    │
│ ├ sidecar.rs   ─ バイナリ + モデルパス解決                      │
│ └ state.rs     ─ HashMap<file_id, Child> guarded by Mutex     │
└──────────────────────┬────────────────────────────────────────┘
                       │  spawn / stdin / stderr
┌──────────────────────▼────────────────────────────────────────┐
│ realesrgan-ncnn-vulkan (sidecar)  +  models/                 │
└───────────────────────────────────────────────────────────────┘
```

## 4. Tauri コマンド契約

```rust
#[tauri::command]
async fn upscale_image(
    app: AppHandle,
    file_id: String,
    input_path: String,
    scale: u8,      // 2 または 4
    model: String,  // "realesrgan-x4plus" | "realesrgan-x4plus-anime"
) -> Result<String, String>; // 成功時: 絶対出力パス / 失敗時: 表示用エラー文字列

#[tauri::command]
async fn cancel_upscale(file_id: String) -> Result<(), String>;
```

イベント:

- `upscale://progress` payload `{ file_id: string, percent: number }`
  stderr 1 行ずつ正規表現 `(\d+\.?\d*)%` で抽出し emit

実装メモ:

- バイナリ実引数:
  `-i <input_path> -o <output_path> -s <scale> -n <model> -f png`
- `cancel_upscale` は `state.rs` の HashMap から `Child` を取り出し `kill()`
- `upscale_image` が完了/失敗/キル時に HashMap から自エントリを除去

## 5. UI / 状態モデル

```ts
type FileStatus = 'pending' | 'running' | 'done' | 'error' | 'cancelled';

interface FileEntry {
  id: string;              // crypto.randomUUID()
  inputPath: string;
  inputName: string;
  outputPath?: string;     // done 時のみ
  status: FileStatus;
  percent: number;         // 0-100
  errorMessage?: string;
}

interface Settings {
  scale: 2 | 4;
  model: 'realesrgan-x4plus' | 'realesrgan-x4plus-anime';
}
```

実行フロー:

1. ユーザーがファイルをドロップ → 全ファイルを `pending` で追加
2. ユーザーが Settings 選択
3. Start クリック → store の files を順に `for (const f of files.filter(pending)) await invoke('upscale_image', ...)`
4. 各実行中ファイルの進捗は `listen('upscale://progress')` で UI 更新
5. 完了で `status='done'`、`outputPath` 設定
6. 行クリックで `PreviewModal` を開く(`<img src={convertFileSrc(...)}>` で読み込み、スライダー JS で境界線移動)
7. Cancel All → store の runningIds を全 `invoke('cancel_upscale', ...)` し、残り pending を `cancelled`

## 6. sidecar / リソース配置

```
src-tauri/
├── binaries/
│   └── realesrgan-ncnn-vulkan-aarch64-apple-darwin   (実行可能 / chmod +x)
├── resources/
│   └── models/
│       ├── realesrgan-x4plus.bin
│       ├── realesrgan-x4plus.param
│       ├── realesrgan-x4plus-anime.bin
│       └── realesrgan-x4plus-anime.param
└── tauri.conf.json   (externalBin / resources を追加)
```

`tauri.conf.json` 追記(抜粋):

```json
{
  "bundle": {
    "externalBin": ["binaries/realesrgan-ncnn-vulkan"],
    "resources": ["resources/models/*"]
  }
}
```

ケイパビリティ(`src-tauri/capabilities/default.json`):

- `core:default`
- sidecar shell 実行(`shell:allow-execute` を `realesrgan-ncnn-vulkan` に限定)
- `dialog:allow-open`(ファイル選択用)
- `fs:scope-read-recursive` をユーザー指定ディレクトリ単位で

## 7. エラーハンドリング

| ケース | 振る舞い |
|---|---|
| 未対応拡張子 | D&D 時にフィルタで除外、トースト「PNG/JPG/WebP のみ」 |
| sidecar 起動失敗 | 該当ファイルを `error` に。`errorMessage` に stderr 末尾 |
| sidecar が非 0 終了 | 同上 |
| Vulkan/Metal 初期化失敗 | 同上(GPU フォールバックは持たない) |
| 出力ディレクトリ書込不可 | `error`、メッセージにパーミッション理由を載せる |
| キャンセル | `cancelled`、出力途中ファイルは削除 |

## 8. ファイル構成(追加・変更)

新規:

- `src/components/DropZone.tsx`
- `src/components/FileList.tsx`
- `src/components/FileRow.tsx`
- `src/components/SettingsPanel.tsx`
- `src/components/ActionBar.tsx`
- `src/components/PreviewModal.tsx`
- `src/state/store.ts`
- `src/lib/tauri.ts`
- `src-tauri/src/upscale.rs`
- `src-tauri/src/sidecar.rs`
- `src-tauri/src/state.rs`
- `src-tauri/binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin`
- `src-tauri/resources/models/*.bin`, `*.param`

変更:

- `src/App.tsx` — 全コンポーネントを組み立てる
- `src/main.tsx` — Zustand プロバイダ不要(hooks 直)、既存のまま
- `src-tauri/src/lib.rs` — モジュール宣言と Tauri builder へのコマンド登録
- `src-tauri/Cargo.toml` — `tokio`(プロセス管理)、`regex`(進捗パース)を追加
- `src-tauri/tauri.conf.json` — externalBin / resources
- `src-tauri/capabilities/default.json` — 上記権限
- `.gitignore` — `src-tauri/binaries/*` と `src-tauri/resources/models/*` の除外を解除(またはホワイトリスト)
- `package.json` — `zustand` を追加

## 9. テスト方針

**Rust(`cargo test`):**
- `upscale.rs::parse_progress(line: &str) -> Option<f32>` を pure 関数として切り出し、表記揺れ(`10.5%` / `10%` / 前後空白 / 進捗以外の行)をテーブルドリブンテスト
- `lib/path.rs` 相当の出力パス生成ロジックを Rust 側で持つなら、衝突時連番ロジックを単体テスト

**Frontend(Vitest + React Testing Library):**
- `state/store.ts` の状態遷移(addFiles / setStatus / setProgress / cancelAll)
- `FileRow` のステータス別表示分岐
- D&D は jsdom では再現困難。E2E は手動で。

**手動 e2e:**
1. 既知の写真 1 枚(JPEG)を D&D → 4x で実行 → 完了行をクリックし PreviewModal が開きスライダー動作
2. アニメ絵をモデル切替で実行 → 出力品質確認
3. 5 枚バッチ → 個別進捗が見える、順次処理される
4. 実行中に Cancel All → 全行が `cancelled` になり中間ファイルが残らない
5. 同名で 2 回実行 → `_x4_1.png` が生成される

## 10. スコープ外(後続フェーズ)

- アプリアイコン作成
- `tauri build` での `.dmg` / `.app` 生成
- コード署名 / 公証
- Windows / Linux 対応
- CI(自動テスト + `npm audit` / `cargo audit`)
- 自動アップデータ
- 詳細設定(タイル size、denoise 強度、出力形式切替)

## 11. リスクと前提

- **Apple Silicon 前提**: Intel Mac は未検証。MoltenVK 経由で動く可能性はあるが保証しない
- **バイナリサイズ**: `realesrgan-ncnn-vulkan` + 4 モデルファイルで 30〜70MB を git にコミット。将来のモデル更新ごとに履歴が肥大化する可能性は受容
- **進捗パース仕様変更**: realesrgan-ncnn-vulkan の stderr フォーマットが変わると進捗が壊れる。バージョンを `README` に固定明記し、入れ替え時に手動確認
- **メモリ**: 大きな画像(8K 以上)を 4x にすると VRAM 不足で失敗の可能性。MVP では入力サイズ制限は設けず、失敗をエラー表示で受け止める
