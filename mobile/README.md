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
| Dashboard | Scan QR codes (camera, photo, or pasted text), then see rankings, partner picks and the pit directory, and export CSV or backups | `dashboard.html` |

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

## Change the game each season

Edit **`src/config/game.ts`**. It lists the match fields (with points and phase)
and the pit fields. The forms, scoring, rankings, CSV columns and QR codes all
follow it. Keep the match field `key`s the same as the website's
`js/game-config.js` so both dashboards agree.

## Project layout

```
src/app/             One file per tab (expo-router): index = Setup, pit, match, queue, dashboard, _layout
src/config/game.ts   ← EDIT EACH SEASON: fields, options, points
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
