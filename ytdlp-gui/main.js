const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

const YTDLP_CANDIDATES = ['/opt/homebrew/bin/yt-dlp', '/usr/local/bin/yt-dlp', 'yt-dlp'];
const FFMPEG_CANDIDATES = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'ffmpeg'];

let win;
let current = null;

function findBinary(candidates) {
  for (const c of candidates) {
    if (path.isAbsolute(c)) {
      if (fs.existsSync(c)) return c;
    } else {
      return c;
    }
  }
  return null;
}

function createWindow() {
  win = new BrowserWindow({
    width: 760,
    height: 640,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (current) current.kill();
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('check-tools', () => {
  return new Promise((resolve) => {
    const ytdlp = findBinary(YTDLP_CANDIDATES);
    const ffmpeg = findBinary(FFMPEG_CANDIDATES);
    execFile(ytdlp, ['--version'], (err, stdout) => {
      resolve({
        ytdlp: err ? null : stdout.trim(),
        ffmpeg: ffmpeg !== null && fs.existsSync(ffmpeg) ? ffmpeg : null,
      });
    });
  });
});

ipcMain.handle('choose-folder', async () => {
  const result = await dialog.showOpenDialog(win, {
    properties: ['openDirectory', 'createDirectory'],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('open-folder', (_event, folder) => {
  shell.openPath(folder);
});

ipcMain.handle('download', (_event, { url, folder, mode, ffmpegPath }) => {
  if (current) return { error: 'A download is already running.' };
  if (!/^https?:\/\//.test(url)) return { error: 'Enter a valid URL starting with http:// or https://.' };

  const ytdlp = findBinary(YTDLP_CANDIDATES);
  const args = ['--newline', '--no-playlist', '-P', folder, '-o', '%(title)s [%(id)s].%(ext)s'];

  if (ffmpegPath) args.push('--ffmpeg-location', ffmpegPath);

  if (mode === 'audio') {
    args.push('-x', '--audio-format', 'mp3', '--audio-quality', '0');
  } else {
    args.push('-f', 'bv*+ba/b', '--merge-output-format', 'mp4');
  }

  args.push(url);

  current = spawn(ytdlp, args);
  const proc = current;

  const send = (channel, data) => {
    if (win && !win.isDestroyed()) win.webContents.send(channel, data);
  };

  const handleLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const m = trimmed.match(/\[download\]\s+([\d.]+)%/);
    if (m) send('download-progress', parseFloat(m[1]));
    send('download-log', trimmed);
  };

  let buffer = '';
  const onData = (chunk) => {
    buffer += chunk.toString();
    const parts = buffer.split(/\r?\n/);
    buffer = parts.pop();
    parts.forEach(handleLine);
  };
  proc.stdout.on('data', onData);
  proc.stderr.on('data', onData);

  proc.on('error', (err) => {
    send('download-done', { ok: false, message: `Failed to start yt-dlp: ${err.message}` });
    current = null;
  });

  proc.on('close', (code, signal) => {
    if (buffer) handleLine(buffer);
    current = null;
    if (signal === 'SIGTERM') {
      send('download-done', { ok: false, message: 'Download cancelled.' });
    } else if (code === 0) {
      send('download-done', { ok: true, message: 'Download finished.' });
    } else {
      send('download-done', { ok: false, message: `yt-dlp exited with code ${code}.` });
    }
  });

  return { started: true };
});

ipcMain.handle('cancel', () => {
  if (current) {
    current.kill('SIGTERM');
    return true;
  }
  return false;
});
