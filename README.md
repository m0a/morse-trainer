# Morse Trainer

スマホ向けモールス信号送信練習PWA。物理キーホルダー型ガジェット
（モールスツリー）を画面上に再現し、キー入力に応じて到達ノードまでの
ルートが LED 状にハイライトされる。

🌐 https://morse-trainer.abe00makoto.workers.dev/

## 機能

- ニ分木ガジェットの忠実なレイアウト再現
  - 左軸 (T-M-O) と右軸 (E-I-S-H) が水平に伸びるアシンメトリック配置
  - L字直角折れの接続線
  - dash 子は外、dot 子は親の列に寄る
- 大きな打鍵ボタン（短いタップ=`・` / 長押し=`−`）
- ルートからのパスが順番に LED 風に発光
  - cyan: 入力中、green: 正解、red: 不正解、yellow: ヒント再生
- 3D チルト（ドラッグで回転、ダブルタップでリセット）
- ガジェット風物理感（金属ベゼル、内側スクリーン、スペキュラ反射、白熱コア + ハロー）
- ケーラー法スタイルの段階的解禁（5問正解で次の文字）
- localStorage で進捗・設定永続化
- PWA（オフライン動作、ホーム画面追加可）

## 技術スタック

- Vite 8 + React 19 + TypeScript
- Tailwind CSS v4 (`@tailwindcss/vite`)
- `vite-plugin-pwa` (manifest + service worker)
- Web Audio API (oscillator + envelope)
- Hono on Cloudflare Workers Static Assets
- Wrangler

## 開発

```bash
npm install --legacy-peer-deps
npm run dev          # Vite dev server
npm run build        # tsc -b + vite build
npm run wrangler:dev # Cloudflare Workers ローカル
npm run deploy       # Cloudflare へデプロイ
```

## 構成

```
src/
  morse/
    codes.ts        # A-Z 0-9 モールス符号テーブル
    curriculum.ts   # 段階的文字解禁順
    engine.ts       # tap/hold判定、文字確定、正誤判定
    tree.ts         # ツリーレイアウトとノード/エッジ計算
  audio/
    tone.ts         # Web Audio (持続トーン + コード再生)
  state/
    storage.ts      # localStorage 設定永続化
    useTrainer.ts   # トレーナー状態 hook
  components/
    MorseGadget.tsx # メイン画面 (3Dチルトカード + ツリー描画)
    KeyButton.tsx   # 打鍵ボタン (pointerdown/up + spacebar fallback)
    SettingsSheet.tsx # 設定ボトムシート
worker/
  index.ts          # Hono ルーター + Static Assets フォールバック
wrangler.toml       # Workers config (assets binding)
```
