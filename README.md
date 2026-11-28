# BSL Scorebug — live web overlay

Live scorebug + goal animation for Brunei Super League streams on YoloBox (Sports Connect BN).

- `control.html` — phone control page (score, GOAL, match clock, added time, show/hide). Opens a private channel automatically (`?ch=...`).
- `overlay.html?ch=...` — add as a **Web URL overlay** on YoloBox (full screen, 1920x1080, transparent).
- `shared.js` — club codes/colours (edit here) and the live sync (ntfy.sh relay).
- Test without internet: `overlay.html?demo=1&preview=1`.
