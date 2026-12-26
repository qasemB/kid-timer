# KidTimer

A small Windows app that helps parents manage a child's screen time. It enforces regular breaks and a daily limit. Built with Electron.

## Features

- **Break cycles:** after a set play time (default 45 min), all windows are minimized and a full-screen countdown appears for the break (default 15 min).
- **Warning alarm:** a sound and a popup appear a few minutes before each break, so the game can be saved.
- **Daily limit:** when today's limit (default 180 min) is used up, the screen stays locked until the next day.
- **Time widget:** a small window at the bottom right shows time played today, time left today and time until the next break.
- **Hidden parent access:** type the secret code anywhere to open Settings or to end a lock.
- **Daily history:** saved in a local JSON file, with no database.

## Usage

The default secret code is `baba1234`. **Change it on first run.**

Typing the code:

- opens Settings (the timer pauses while Settings is open);
- ends the current break if the screen is locked;
- adds 30 extra minutes if the daily limit has been reached.

"Play time" means any time the app is running and the screen is not locked by it, not only time spent in games.

## Development

Requires Node.js (LTS).

```bash
npm install
npm start
```

## Build

```bash
npm run build
```

The portable `.exe` is created in `dist/`. Put it in a permanent folder, run it, then enable "Start with Windows" in Settings.

### Build troubleshooting

- `Cannot create symbolic link`: run the terminal as administrator, or turn on Windows Developer Mode.
- `zip: not a valid zip file`: add `"electronDist": "node_modules/electron/dist"` to the `build` section of `package.json`.

## Customization

- **Alarm sound:** add `alarm.mp3` to the project folder, replace the `beep` handler in `widget.html` with `ipcRenderer.on('beep', () => new Audio('alarm.mp3').play());`, and add `"*.mp3"` to `build.files`.
- **Lock screen transparency:** in `main.js`, add `w.setOpacity(0.85);` after `w.setAlwaysOnTop(...)`.

## Data

Settings (`config.json`) and daily history (`usage.json`) are stored in the app's folder under `%APPDATA%`.

## Limitations

- This is a helper, not a security tool.
- The Windows key, Alt+Tab and Ctrl+Alt+Del are not blocked. A child can end the app from Task Manager.
- A child using the same Windows account can edit the settings files.
- Some full-screen games may not minimize correctly. Test with the games you use.
