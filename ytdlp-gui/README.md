# yt-dlp GUI メモ

## 前提

- Node.js (npm を含む)
- yt-dlp: `brew install yt-dlp`
- ffmpeg: `brew install ffmpeg` (MP4 の映像と音声の結合、MP3 変換に必要)

## 起動方法

```bash
cd /Users/my/Desktop/TextAd/ytdlp-gui
npm install
npm start
```

初回のみ `npm install` が必要です。2回目以降は `npm start` だけで起動します。

## 使い方

1. URL を入力します。
2. Video (MP4) または Audio only (MP3) を選びます。
3. Choose... で保存先フォルダを選びます。
4. Download を押します。進捗はバーとログに表示されます。
5. 途中で止める場合は Cancel を押します。
6. 完了後、Open folder で保存先を開けます。

## 注意点

- yt-dlp は `/opt/homebrew/bin/yt-dlp`、`/usr/local/bin/yt-dlp`、PATH の順に探します。
- ffmpeg が見つからない場合は画面上部に警告が出ます。
- 保存ファイル名は `タイトル [動画ID].拡張子` です。
- プレイリスト URL の場合は単体動画のみ取得します (`--no-playlist`)。
- `node_modules/` は Git 管理から除外してください。
- ダウンロードする動画の権利と利用規約は、利用者の責任で確認してください。

## ファイル構成

- `main.js`: Electron のメインプロセス。yt-dlp の起動と進捗の取得
- `preload.js`: UI と main.js の橋渡し
- `index.html`, `renderer.js`: 画面と操作
- `package.json`: 依存関係と起動スクリプト
