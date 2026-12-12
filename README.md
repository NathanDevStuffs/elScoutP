# Team 32205 Scouting

Scouting website for FTC Team 32205. Scouts fill in a Pit or Match form on their
phone, the form shows a QR code, and the admin scans it into the dashboard.

The Android app (Expo, fully native, no HTML) is in [`mobile/`](mobile/README.md).
To copy the app's CSV exports to a laptop over Wi-Fi, run `python receive.py` here
(see the app README).

## Pages

| Page | File | Status |
|---|---|---|
| User (scout hub) | `index.html` | to do |
| Pit form | `pit.html` | to do |
| Match form | `match.html` | to do |
| Admin dashboard | `dashboard.html` | **done** |

## Files

```
dashboard.html       Admin dashboard (scan QR codes, rankings, exports)
css/style.css        Shared theme: colours, top bar, buttons, inputs
css/dashboard.css    Dashboard-only layout
js/game-config.js    ← EDIT EACH SEASON: the fields scouts fill in and their point values
js/common.js         Shared helpers, including the QR data format (toWire / parsePayload)
js/dashboard.js      Dashboard logic
```

## Running it

The live camera only works on `https://` or `http://localhost`. Run a local server
from this folder:

```
python -m http.server 8080
```

Then open <http://localhost:8080/dashboard.html>.

On a phone over the school/venue Wi-Fi (`http://192.168.x.x:8080`) the live
camera is blocked because it isn't https — use **Import QR from photo** instead,
which opens the phone's camera app. For live scanning on phones, host the
site somewhere with https (GitHub Pages works and is free).

The QR reader (`jsQR`) loads from the internet. Android Chrome and Safari 17+
have a built-in QR reader and don't need it. If the venue has no internet, save
`https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js` into `js/` and change
the `<script>` tag in `dashboard.html` to point at it.

## QR code format (for whoever builds the forms)

Each QR code holds one JSON record. Use `Scout.toWire(record)` from
`js/common.js` to make the text — don't build it by hand.

Match record:

```json
{"v":1,"k":"m","id":"lq2x9a4f3k","t":12345,"m":7,"al":"R","s":"Ava","ts":1765390000,
 "d":{"aMove":1,"aHi":2,"tHi":8,"tLo":3,"end":"park","drv":4,"brk":0},
 "c":"Fast cycles"}
```

Pit record:

```json
{"v":1,"k":"p","id":"lq2xa01b7z","t":12345,"s":"Ben","ts":1765390000,
 "d":{"drive":"Mecanum","auto":"2 samples + park","conf":4},"c":"Nice team"}
```

| Key | Meaning |
|---|---|
| `v` | Format version (1) |
| `k` | `m` = match, `p` = pit |
| `id` | Unique id for this submission. Rescanning the same code is ignored. |
| `t` | Team number being scouted |
| `m` | Match number (match records only) |
| `al` | Alliance, `R` or `B` (optional) |
| `s` | Scout's name (optional) |
| `ev` | Event code (optional) |
| `ts` | Unix time in seconds |
| `e` | Unix time of the last edit in the app's QR Queue (optional). A scan with the same `id` and a newer `e` replaces the old record. |
| `d` | Field values, keyed by the `key`s in `js/game-config.js` |
| `c` | Comments (optional) |

The dashboard also accepts a JSON array of records in one code, and its own
backup files.

## Dashboard features

- Scan with the laptop webcam or a phone camera, switch cameras, beep + vibrate on each scan
- Import a QR code from a photo, or paste the code's text
- Duplicate scans are skipped; bad codes are reported in the scan log
- Team rankings (click a column to sort), team detail with every match, pit info and comments
- Best alliance partners (excludes your own team) with a projected alliance score
- CSV export or copy-to-spreadsheet for teams, matches and pit records
- Backup / merge between devices, sample data for practice, delete single bad records
- Data is saved in the browser on this device (localStorage) — download a backup at events
