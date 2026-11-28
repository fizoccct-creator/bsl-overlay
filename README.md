# BSL Scorebug — live web overlay

Live scorebug + goal animation for Brunei Super League streams on YoloBox (Sports Connect BN).

- `control.html` — phone control page (score, GOAL, match clock, added time, show/hide). Opens a private channel automatically (`?ch=...`).
- `overlay.html?ch=...` — add as a **Web URL overlay** on YoloBox (full screen, 1920x1080, transparent).
- `shared.js` — default club codes, colours, jersey stripes and goal styles, plus the live sync (ntfy.sh relay).
- Control page **Teams** tab — edit any club's jersey stripes, colours and goal style live; edits are saved on the phone and sent to the overlay.
- Test without internet: `overlay.html?demo=1&preview=1`.

## Starting lineups (`lineups/`)

- `lineups/` — setup page: upload the BSL pre-match report PDF (scanned or digital); the starting XI, substitutes, GK/captain and coaches are read automatically (OCR in the browser). Check the highlighted rows, **Send**, then **Show on air / Hide**.
- `lineups/lineup.html?ch=...` — add as a full-screen **Web URL overlay** on YoloBox (1920x1080, transparent). Separate channel from the scorebug.
- `lineups/players.json` — saved broadcast names and shirt numbers. Keys are a one-way hash of the league registration ID; the IDs are never stored.
- Preview without internet: `lineups/lineup.html?demo=1&loop=1&preview=1`.
