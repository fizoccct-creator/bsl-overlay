window.APP_VER = "2026.12.02-1";   // bump on every update: open overlays reload themselves when the control page is newer
// Shared data + live sync for the BSL overlay (overlay.html) and phone control (control.html).
// fx = goal style per club. wipe: slash|split|drop|stripes|iris  tiles: flip|drop|spin|pop  crest: pop|spin|drop|flip  extra: sheen|pulse
window.TEAMS = {
  BSR: { name: "BSRC FC",          main: "#2E7D32", accent: "#F2E14C", text: "#FFFFFF", fx: { wipe: "iris", tiles: "pop", crest: "spin", extra: "sheen" } },
  DPM: { name: "DPMM FC",          main: "#B8121B", accent: "#D4AF37", text: "#FFFFFF", fx: { wipe: "slash", tiles: "spin", crest: "flip", extra: "pulse" } },
  HAW: { name: "Hawa FC",          main: "#1F3A6B", accent: "#F5D90A", text: "#FFFFFF", fx: { wipe: "split", tiles: "drop", crest: "drop", extra: "sheen" } },
  IND: { name: "Indera SC",        main: "#1B2A8A", accent: "#F2C200", text: "#FFFFFF", fx: { wipe: "stripes", tiles: "flip", crest: "pop", extra: "sheen" } },
  JER: { name: "Jerudong FC",      main: "#C8102E", accent: "#FFFFFF", text: "#FFFFFF", fx: { wipe: "drop", tiles: "pop", crest: "flip", extra: "pulse" } },
  KBF: { name: "KB FC",            main: "#E0102F", accent: "#F2D600", text: "#FFFFFF", fx: { wipe: "slash", tiles: "drop", crest: "spin", extra: "pulse" } },
  KAS: { name: "Kasuka FC",        main: "#C8102E", accent: "#FFFFFF", text: "#FFFFFF", fx: { wipe: "split", tiles: "flip", crest: "pop", extra: "pulse" } },
  LUN: { name: "Lun Bawang FC",    main: "#8E1B2E", accent: "#E8A33A", text: "#FFFFFF", fx: { wipe: "iris", tiles: "spin", crest: "drop", extra: "sheen" } },
  ABD: { name: "MS ABDB",          main: "#D4A017", accent: "#1A1A1A", text: "#111111", fx: { wipe: "stripes", tiles: "pop", crest: "drop", extra: "pulse" } },
  PPD: { name: "MS PPDB",          main: "#12305A", accent: "#B5D334", text: "#FFFFFF", fx: { wipe: "drop", tiles: "spin", crest: "pop", extra: "sheen" } },
  PMF: { name: "Panchor Murai FC", main: "#2E8B3A", accent: "#F2D600", text: "#FFFFFF", fx: { wipe: "slash", tiles: "pop", crest: "drop", extra: "sheen" } },
  RIM: { name: "Rimba Star FC",    main: "#E0102F", accent: "#F2D600", text: "#FFFFFF", fx: { wipe: "stripes", tiles: "drop", crest: "spin", extra: "sheen" } },
  WIJ: { name: "Wijaya FC",        main: "#E01010", accent: "#FFFFFF", text: "#FFFFFF", fx: { wipe: "iris", tiles: "flip", crest: "flip", extra: "pulse" } }
};

// Club colours with any edits from the control page's Teams tab merged on top.
// stripes = jersey colours used by the striped goal wipe (top, middle, bottom).
window.teamOf = (code, overrides) => {
  const base = TEAMS[code] || TEAMS.KAS, o = (overrides && overrides[code]) || {};
  const t = Object.assign({}, base, o);
  t.fx = Object.assign({}, base.fx, o.fx || {});
  t.stripes = (o.stripes && o.stripes.length === 3) ? o.stripes : (base.stripes || [base.main, base.accent, base.main]);
  return t;
};

window.DEFAULT_STATE = {
  v: 1, home: "WIJ", away: "IND", hs: 0, as: 0,
  clock: { run: false, base: 0 },   // base = elapsed seconds at the moment this state was sent
  added: 0, show: true,
  teams: {},                        // per-club colour/style edits from the Teams tab
  goal: { side: "home", n: 0 }      // n increases by 1 for every goal animation
};

window.Sync = (() => {
  const RELAY = "https://ntfy.sh/";
  const channel = () => (new URLSearchParams(location.search).get("ch") || "").replace(/[^A-Za-z0-9_-]/g, "");
  async function latest(ch) {
    try {
      const r = await fetch(RELAY + ch + "/json?poll=1&since=latest", { cache: "no-store" });
      const lines = (await r.text()).trim().split("\n").filter(Boolean);
      if (!lines.length) return null;
      const m = JSON.parse(lines[lines.length - 1]);
      return { state: JSON.parse(m.message), time: m.time };
    } catch (e) { return null; }
  }
  function subscribe(ch, onState, onStatus) {
    let es, retry;
    const open = () => {
      es = new EventSource(RELAY + ch + "/sse");
      es.onopen = () => onStatus && onStatus(true);
      es.onmessage = (e) => {
        try { const m = JSON.parse(e.data); if (m.event && m.event !== "message") return; onState(JSON.parse(m.message), m.time); } catch (_) {}
      };
      es.onerror = () => { onStatus && onStatus(false); es.close(); clearTimeout(retry); retry = setTimeout(open, 3000); };
    };
    open();
  }
  async function publish(ch, state) {
    try { const r = await fetch(RELAY + ch, { method: "POST", body: JSON.stringify(state) }); return r.ok; }
    catch (e) { return false; }
  }
  return { channel, latest, subscribe, publish };
})();

window.fmtClock = (s) => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
