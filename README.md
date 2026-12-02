# BSL Scorebug — live web overlay

Live scorebug + goal animation for Brunei Super League streams on YoloBox (Sports Connect BN).

- `control.html` — phone control page (score, GOAL, match clock, added time, show/hide). Opens a private channel automatically (`?ch=...`).
- `overlay.html?ch=...` — add as a **Web URL overlay** on YoloBox (full screen, 1920x1080, transparent).
- `shared.js` — default club codes, colours, jersey stripes and goal styles, plus the live sync (ntfy.sh relay).
- Control page **Teams** tab — edit any club's jersey stripes, colours and goal style live; edits are saved on the phone and sent to the overlay.
- Test without internet: `overlay.html?demo=1&preview=1`.

## Starting lineups (`lineups/`)

- `lineups/` — setup page: upload a BSL lineup PDF; the starting XI, substitutes, GK/captain and coaches are read automatically. Two formats are supported:
  - **Pre-match Report** (the official sheet, scanned or printed): read with OCR in the browser, players matched by registration ID.
  - **Pre-Match Preview** (digital, e.g. `BSL_M24_Kasuka_vs_Jerudong_Pre-Match_Preview.pdf`): text read directly — instant and exact; players matched by club + name. This format has no coach, so type it once and it's remembered.
  Check the highlighted rows, **Send**, then **Show on air / Hide**.
- `lineups/lineup.html?ch=...` — add as a full-screen **Web URL overlay** on YoloBox (1920x1080, transparent). Separate channel from the scorebug.
- `lineups/players.json` — saved broadcast names and shirt numbers. Keys are a one-way hash of the league registration ID (or of club + name for Preview-format players); the IDs are never stored.
- Preview without internet: `lineups/lineup.html?demo=1&loop=1&preview=1`.
