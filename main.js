const { app, BrowserWindow, ipcMain, screen } = require('electron');
const { uIOhook, UiohookKey } = require('uiohook-napi');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

let cfg = { play: 45, rest: 15, alarm: 2, daily: 180, code: 'baba1234', autostart: false };
let usage = {}, locks = [], widget, panel, typed = '', warned = false, last = Date.now();
let cfgFile, useFile;
let paused = false, pausedAt = 0;
// ادامه با اولین کلیک یا کلید (نیم ثانیه اول نادیده گرفته می‌شود تا خود کلیک Pause حساب نشود)
const resume = () => { if (paused && Date.now() - pausedAt > 500) paused = false; };

const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const write = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2));
function today() {
  const n = new Date();
  const k = [n.getFullYear(), n.getMonth() + 1, n.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  return usage[k] ||= { played: 0, cycle: 0, rest: 0, extra: 0 };
}
const dailyLeft = () => cfg.daily * 60 + today().extra - today().played;

function win(file, opts) {
  const w = new BrowserWindow({ ...opts, webPreferences: { nodeIntegration: true, contextIsolation: false } });
  w.setMenu(null);
  w.loadFile(file);
  return w;
}

// مینیمایز و برگرداندن همه پنجره‌ها
function shell(method, done) {
  execFile('powershell', ['-NoProfile', '-Command', `(New-Object -ComObject Shell.Application).${method}()`],
    { windowsHide: true }, () => done && done());
}

let locked = false, lockInfo = {};
function lock(title, left) {
  lockInfo = { title, left };
  if (!locked) {
    locked = true;
    shell('MinimizeAll', () => {
      if (!locked) return;
      locks = screen.getAllDisplays().map(d => {
        const w = win('lock.html', { ...d.bounds, frame: false, skipTaskbar: true, resizable: false,
          movable: false, minimizable: false, closable: false, backgroundColor: '#101830' });
        w.setKiosk(true);
        w.setAlwaysOnTop(true, 'screen-saver');
        w.setOpacity(0.6);
        return w;
      });
      beep();
    });
  }baba1234
  locks.forEach(w => w.webContents.send('lock', lockInfo));
}
function unlock() {
  if (!locked) return;
  locked = false;
  locks.forEach(w => w.destroy());
  locks = [];
  shell('UndoMinimizeAll');
}

const beep = () => widget.webContents.send('beep');

function warn(left) {
  beep();
  const w = win('widget.html', { x: 40, y: 40, width: 420, height: 130, frame: false,
    alwaysOnTop: true, focusable: false, skipTaskbar: true, show: false });
  w.webContents.once('did-finish-load', () => {
    w.webContents.send('info', `حدود ${Math.max(1, Math.round(left / 60))} دقیقه تا استراحت!\nبازی را ذخیره کن`);
    w.showInactive();
    setTimeout(() => w.destroy(), 10000);
  });
}

const fmt = s => {
  s = Math.max(0, Math.floor(s));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function tick() {
  const dt = Math.min((Date.now() - last) / 1000, 5);
  last = Date.now();
  const d = today();
  if (!panel && !paused) {
    if (dailyLeft() <= 0) lock('زمان بازی امروز تمام شد', null);
    else if (d.rest > 0) {
      d.rest -= dt;
      lock('وقت استراحت', d.rest);
      if (d.rest <= 0) d.rest = d.cycle = 0;
    } else {
      unlock();
      d.played += dt;
      d.cycle += dt;
      const left = Math.min(cfg.play * 60 - d.cycle, dailyLeft());
      if (left > cfg.alarm * 60) warned = false;
      else if (left > 0 && !warned) { warned = true; warn(left); }
      if (d.cycle >= cfg.play * 60) d.rest = cfg.rest * 60;
    }
    write(useFile, usage);
  }
  widget.webContents.send('info',
    `بازی امروز: ${fmt(d.played)}\nمانده از امروز: ${fmt(dailyLeft())}\nتا استراحت بعدی: ${fmt(Math.min(cfg.play * 60 - d.cycle, dailyLeft()))}`, paused);
}

function settings() {
  if (panel) return panel.focus();
  panel = win('settings.html', { width: 440, height: 620, alwaysOnTop: true });
  panel.on('closed', () => { panel = null; last = Date.now(); });
}

function parent() {
  const d = today();
  if (locked) {
    d.rest = d.cycle = 0;
    if (dailyLeft() <= 0) d.extra += 1800 - dailyLeft(); // ۳۰ دقیقه اضافه
    unlock();
  }
  settings();
}

ipcMain.on('pause', () => { if (!locked) { paused = true; pausedAt = Date.now(); } });
ipcMain.handle('get', () => ({ cfg, usage }));
ipcMain.on('save', (e, v) => {
  cfg = v;
  write(cfgFile, cfg);
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: cfg.autostart,
    path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath });
  panel.close();
});
ipcMain.on('reset', () => Object.assign(today(), { played: 0, cycle: 0, rest: 0, extra: 0 }));
ipcMain.on('quit', () => { write(useFile, usage); uIOhook.stop(); app.exit(0); });

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  cfgFile = path.join(app.getPath('userData'), 'config.json');
  useFile = path.join(app.getPath('userData'), 'usage.json');
  const first = !fs.existsSync(cfgFile);
  cfg = { ...cfg, ...read(cfgFile, {}) };
  usage = read(useFile, {});

  const a = screen.getPrimaryDisplay().workArea;
  widget = win('widget.html', { x: a.x + a.width - 290, y: a.y + a.height - 160, width: 280, height: 150,
    frame: false, focusable: false, skipTaskbar: true, resizable: false, show: false });
  widget.webContents.once('did-finish-load', () => {
    widget.showInactive();
    setInterval(tick, 1000);
    if (first) settings();
  });

  // رمز مخفی
  const chars = {};
  for (const [name, c] of Object.entries(UiohookKey)) {
    const m = name.match(/^(?:Numpad)?([A-Z0-9])$/);
    if (m) chars[c] = m[1].toLowerCase();
  }
  uIOhook.on('mousedown', resume);
  uIOhook.on('keydown', e => {
    resume();
    if (!chars[e.keycode]) return;
    typed = (typed + chars[e.keycode]).slice(-cfg.code.length);
    if (typed === cfg.code) { typed = ''; parent(); }
  });
  uIOhook.start();

  setInterval(() => locks.forEach(w => { w.moveTop(); w.focus(); }), 300);
});
app.on('window-all-closed', () => {});
