# El ScoutP — Android app

The El ScoutP scouting website rebuilt as a native Expo / React Native app.
There is no WebView and no HTML: every screen is React Native components, and
the design (colours, fonts, cards, the floating bottom bar) is redrawn from
`css/home.css`. QR codes use the same format as the website, so the app and the
website dashboard can read each other's codes.

## Screens

| Tab | What it does | Website page |
|---|---|---|
| Setup | Scout name, Pit / Match shortcuts, sheets queued on this phone | `index.html` |
| Pit | Pit scouting form with the same fields as the website; saves to the QR Queue | `pit.html` |
| Match | Match form built from `src/config/game.ts`, with live points; saves to the QR Queue | `match.html` (empty on the site) |
| Queue | Shows a QR code for each saved sheet. You can mark a sheet as scanned, delete it, or copy its text. Keeps the screen on | `queue.html` (empty on the site) |
| Dashboard | Locked with a PIN for scouting leads. Scan QR codes (camera, photo, or pasted text), then see rankings, partner picks and the pit directory, and export CSV or backups | `dashboard.html` |

Tap a tab, or drag the pill along the bottom bar (like the website). The sun/moon
button switches between dark and light themes.

## Run it on a phone (Expo Go)

1. Install **Expo Go** from the Play Store.
2. In this folder:

   ```
   npm install
   npx expo start
   ```

3. Scan the QR code in the terminal with Expo Go. The phone and the computer must
   be on the same Wi-Fi. On school or venue Wi-Fi that blocks this, use
   `npx expo start --tunnel`.

To try it in a browser: `npx expo start --web`. The camera scanner is meant for phones.

## Make an installable APK

Use [EAS Build](https://docs.expo.dev/build/setup/), which needs a free Expo account:

```
npx eas-cli@latest build:configure
npx eas-cli@latest build -p android --profile preview
```

For a plain `.apk` you can sideload, set `"android": { "buildType": "apk" }` on the
`preview` profile in the generated `eas.json`. The Android package name is
`com.team32205.elscoutp`, set in `app.json`. Change it before publishing to the Play Store.

## How a match sheet gets to the dashboard

1. **Scout's phone:** fill in Match (or Pit) and press **Save**. The sheet goes into the **QR Queue** on that phone.
2. **Scouting lead:** open **Dashboard** and press **Start camera**.
3. **Scout:** open **Queue** and hold up the code. Press **Mark as scanned** to move to the next code.

If a code won't scan, turn up the screen brightness. As a fallback, press the copy
button on the Queue and paste the text into the Dashboard's paste box.

## Getting the data onto a laptop

**Over Wi-Fi (all files at once).** On the laptop, in the El ScoutP folder (not `mobile/`):

```
python receive.py
```

It prints the laptop's address and a 4-digit PIN. On the phone, open
**Dashboard → Send to laptop**, tap **Find laptop** (or type the address), enter the
PIN and tap **Connect**. After that, **Send to laptop** sends the team, match and
pit CSVs plus a backup. They land in `received/<date>/` next to `receive.py`.

- The phone and laptop must be on the same network. Venue Wi-Fi often stops
  devices talking to each other. If so, turn on the phone's hotspot and join the
  laptop to it.
- The first time, Windows may ask whether to let Python through the firewall.
  Allow it on **Private** networks.
- It only needs Python 3, with nothing to install. It accepts only `.csv`, `.tsv` and `.json`
  files, and only from a phone with the PIN. A new PIN is made each time it starts.
  Use `--pin 1234` to keep one.

**Bluetooth or Quick Share (one file at a time).** Tap **CSV** next to a table
under Exports. In the share menu, pick **Bluetooth** or **Quick Share**. On Windows,
first open *Settings → Bluetooth & devices → Send or receive files via Bluetooth →
Receive files*. Quick Share needs Google's Quick Share app for Windows.

## Dashboard PIN lock

The Dashboard opens on **Who's logging in?**. Pick your profile, then type your
5-digit PIN. Setup, Pit, Match and Queue never need a PIN.

- You stay signed in while the app is open, even when switching tabs. The
  Dashboard locks again when you tap **Lock**, when the app is closed, or when
  it has been in the background for more than 5 minutes.
- After 5 wrong PINs, the keypad waits 30 seconds. Restarting the app doesn't
  skip the wait.
- The profiles live in **`src/config/admins.ts`**. PINs are stored as hashes, not as
  the digits. To change a PIN or add a lead, run this in `mobile/` and paste the
  printed hash into that file:

  ```
  npm run pin-hash -- <id> <pin>
  ```

- This keeps scouts out of the Dashboard. It isn't strong security: a 5-digit
  PIN that is checked inside the app can be cracked by someone who digs through
  the app's code.

## Camera permission

The app asks for the camera the first time a lead opens the Dashboard. Scouts
who never unlock it are never asked. If someone taps "Don't allow", the scanner
shows an **Open Settings** button.

## Change the game each season

Edit **`src/config/game.ts`**. It lists the match fields (with points and phase)
and the pit fields. The forms, scoring, rankings, CSV columns and QR codes all
follow it. Keep the match field `key`s the same as the website's
`js/game-config.js` so both dashboards agree.

## Project layout

```
src/app/             One file per tab (expo-router): index = Setup, pit, match, queue, dashboard, _layout
src/config/game.ts   ← EDIT EACH SEASON: fields, options, points
src/config/admins.ts Who can open the Dashboard, and their PIN hashes
src/lib/             QR format (records.ts), stats, CSV, sample data, storage, file sharing
src/state/           Theme and app data (saved on the phone with AsyncStorage)
src/ui/              Design system: tokens (colours from css/home.css), text, buttons,
                     inputs, choice chips, bottom bar, QR code drawing, toasts
src/features/        Bigger pieces: form controls and the dashboard sections
assets/images/       App icon and splash, drawn from the El ScoutP logo
```

## Checks before committing

```
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Notes

- Data stays on each phone. Use **Dashboard → Share backup** to keep a copy, and
  **Merge backup** to combine phones.
- The app uses the El ScoutP design everywhere, including the Dashboard. The
  website's `dashboard.html` still uses the older purple style.
- The phone buzzes on each scan result, where the website beeps.
