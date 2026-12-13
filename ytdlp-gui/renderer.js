const $ = (id) => document.getElementById(id);
const state = { ffmpeg: null, folder: null, running: false };

function setStatus(text, cls = '') {
  const el = $('status');
  el.textContent = text;
  el.className = cls;
}

function appendLog(line) {
  const log = $('log');
  log.textContent += line + '\n';
  log.scrollTop = log.scrollHeight;
}

function setRunning(running) {
  state.running = running;
  $('download').disabled = running;
  $('cancel').disabled = !running;
  $('choose').disabled = running;
}

async function init() {
  const tools = await window.api.checkTools();
  if (!tools.ytdlp) {
    setStatus('yt-dlp was not found. Install it with: brew install yt-dlp', 'err');
    $('download').disabled = true;
    return;
  }
  state.ffmpeg = tools.ffmpeg;
  if (!tools.ffmpeg) {
    setStatus(`yt-dlp ${tools.ytdlp} found. ffmpeg is missing: install with brew install ffmpeg for merged video and MP3 conversion.`, 'warn');
  } else {
    setStatus(`yt-dlp ${tools.ytdlp} ready.`, 'ok');
  }
}

$('choose').addEventListener('click', async () => {
  const folder = await window.api.chooseFolder();
  if (folder) {
    state.folder = folder;
    $('folder').value = folder;
  }
});

$('download').addEventListener('click', async () => {
  const url = $('url').value.trim();
  if (!state.folder) {
    setStatus('Choose a folder to save to first.', 'err');
    return;
  }
  const mode = document.querySelector('input[name="mode"]:checked').value;
  $('log').textContent = '';
  $('progress').value = 0;
  setStatus('Downloading...');
  setRunning(true);

  const res = await window.api.download({
    url,
    folder: state.folder,
    mode,
    ffmpegPath: state.ffmpeg,
  });
  if (res.error) {
    setRunning(false);
    setStatus(res.error, 'err');
  }
});

$('cancel').addEventListener('click', () => window.api.cancel());

$('open').addEventListener('click', () => {
  if (state.folder) window.api.openFolder(state.folder);
});

window.api.onProgress((value) => {
  $('progress').value = value;
});

window.api.onLog((line) => appendLog(line));

window.api.onDone((result) => {
  setRunning(false);
  $('open').disabled = !state.folder;
  setStatus(result.message, result.ok ? 'ok' : 'err');
});

init();
