// Shared data + live sync for the BSL overlay (overlay.html) and phone control (control.html).
window.TEAMS = {
  BSR: { name: "BSRC FC",          main: "#2E7D32", accent: "#F2E14C", text: "#FFFFFF" },
  DPM: { name: "DPMM FC",          main: "#B8121B", accent: "#D4AF37", text: "#FFFFFF" },
  HAW: { name: "Hawa FC",          main: "#1F3A6B", accent: "#F5D90A", text: "#FFFFFF" },
  IND: { name: "Indera SC",        main: "#1B2A8A", accent: "#F2C200", text: "#FFFFFF" },
  JER: { name: "Jerudong FC",      main: "#C8102E", accent: "#FFFFFF", text: "#FFFFFF" },
  KBF: { name: "KB FC",            main: "#E0102F", accent: "#F2D600", text: "#FFFFFF" },
  KAS: { name: "Kasuka FC",        main: "#C8102E", accent: "#FFFFFF", text: "#FFFFFF" },
  LUN: { name: "Lun Bawang FC",    main: "#8E1B2E", accent: "#E8A33A", text: "#FFFFFF" },
  ABD: { name: "MS ABDB",          main: "#D4A017", accent: "#1A1A1A", text: "#111111" },
  PPD: { name: "MS PPDB",          main: "#12305A", accent: "#B5D334", text: "#FFFFFF" },
  PMF: { name: "Panchor Murai FC", main: "#2E8B3A", accent: "#F2D600", text: "#FFFFFF" },
  RIM: { name: "Rimba Star FC",    main: "#E0102F", accent: "#F2D600", text: "#FFFFFF" },
  WIJ: { name: "Wijaya FC",        main: "#E01010", accent: "#FFFFFF", text: "#FFFFFF" }
};

window.DEFAULT_STATE = {
  v: 1, home: "WIJ", away: "IND", hs: 0, as: 0,
  clock: { run: false, base: 0 },   // base = elapsed seconds at the moment this state was sent
  added: 0, show: true,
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
