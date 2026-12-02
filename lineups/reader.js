// Reads a BSL lineup PDF and returns both lineups. Two formats:
//  - digital "Pre-Match Preview" (real text): parsed directly, players matched by club + name
//  - scanned/printed pre-match report: OCR, players matched by league registration ID, e.g. 000078M93
window.Reader = (() => {
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const NM = "/lineups-dev/node_modules/";
  const P = LOCAL ? {
    tess: NM + "tesseract.js/dist/tesseract.min.js", worker: NM + "tesseract.js/dist/worker.min.js",
    core: NM + "tesseract.js-core", lang: NM + "@tesseract.js-data/eng/4.0.0_best_int",
    pdf: NM + "pdfjs-dist/build/pdf.min.mjs", pdfWorker: NM + "pdfjs-dist/build/pdf.worker.min.mjs"
  } : {
    tess: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",
    worker: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js",
    core: "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1",
    lang: "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int",
    pdf: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs",
    pdfWorker: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs"
  };
  // Club keywords as printed in the report header
  const KEYS = { BSR: "BSRC", DPM: "DPMM", HAW: "HAWA", IND: "INDERA", JER: "JERUDONG", KBF: "KB", KAS: "KASUKA", LUN: "BAWANG", ABD: "ABDB", PPD: "PPDB", PMF: "PANCHOR", RIM: "RIMBA", WIJ: "WIJAYA" };
  // Report layout, in points of an A4 page drawn 827 wide x 1169 tall
  const COLS = { home: [40, 290, 312, 1120], away: [323, 290, 594, 1120] };
  const HEADER = [30, 125, 600, 190];
  const ID_RE = /\(?\s*([0-9OoQDIl]{6})\s*[MN]\s*([0-9OoQDIl]{2})\s*\)?/;

  function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(n).fill(0)));
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n]; }
  // registration IDs are personal: only a one-way hash is stored or looked up
  async function hid(id) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("bsl:" + id)); return Array.from(new Uint8Array(b)).slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join(""); }
  const fixDigits = (s) => s.replace(/[OoQD]/g, "0").replace(/[Il]/g, "1");
  const loadScript = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("Could not load " + src)); document.head.appendChild(s); });

  async function renderPdf(file, pageNo) {
    const pdfjs = await import(P.pdf);
    pdfjs.GlobalWorkerOptions.workerSrc = P.pdfWorker;
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    if (pageNo > doc.numPages) return null;
    const page = await doc.getPage(pageNo);
    const v1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 2480 / v1.width });
    const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    return c;
  }
  // crop in page points -> canvas (optionally upscaled and turned black/white)
  function crop(src, box, up, bw) {
    const sx = src.width / 827, sy = src.height / 1169;
    const [x0, y0, x1, y1] = [box[0] * sx, box[1] * sy, box[2] * sx, box[3] * sy];
    const c = document.createElement("canvas"); c.width = Math.round((x1 - x0) * up); c.height = Math.round((y1 - y0) * up);
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
    if (bw) { const d = g.getImageData(0, 0, c.width, c.height); const a = d.data;
      for (let i = 0; i < a.length; i += 4) { const v = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) > 150 ? 255 : 0; a[i] = a[i + 1] = a[i + 2] = v; }
      g.putImageData(d, 0, 0); }
    return c;
  }
  // remove table rules (long straight black runs) and pad, so only the digits/letters remain
  function deline(c) {
    const g = c.getContext("2d", { willReadFrequently: true }), d = g.getImageData(0, 0, c.width, c.height), a = d.data, W = c.width, H = c.height;
    const blk = (x, y) => a[(y * W + x) * 4] < 128;
    for (let x = 0; x < W; x++) { let n = 0; for (let y = 0; y < H; y++) if (blk(x, y)) n++; if (n > H * 0.5) for (let y = 0; y < H; y++) { const i = (y * W + x) * 4; a[i] = a[i + 1] = a[i + 2] = 255; } }
    for (let y = 0; y < H; y++) { let n = 0; for (let x = 0; x < W; x++) if (blk(x, y)) n++; if (n > W * 0.5) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; a[i] = a[i + 1] = a[i + 2] = 255; } }
    g.putImageData(d, 0, 0);
    const o = document.createElement("canvas"); o.width = W + 60; o.height = H + 60; const og = o.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, o.width, o.height); og.drawImage(c, 30, 30);
    return o;
  }
  function linesOf(data) {
    const out = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) out.push({ text: l.text.trim(), y0: l.bbox.y0, y1: l.bbox.y1 });
    return out.sort((a, b) => a.y0 - b.y0);
  }
  // Pull players out of one team column: rows end on the line that carries the registration ID
  function parseColumn(lines) {
    const rows = { xi: [], subs: [] }; let section = null, acc = [];
    for (const ln of lines) {
      if (/STARTING/i.test(ln.text)) { section = "xi"; acc = []; continue; }
      if (/SUBSTITUT/i.test(ln.text)) { section = "subs"; acc = []; continue; }
      if (!section) continue;
      if (/^[#\s|\[\]]*P[l1]a?y/i.test(ln.text) && !ID_RE.test(ln.text)) { acc = []; continue; }   // table heading "# Player"
      acc.push(ln);
      const m = ln.text.match(ID_RE);
      if (m) {
        const id = fixDigits(m[1]) + "M" + fixDigits(m[2]);
        const raw = acc.map((a) => a.text).join(" ");
        rows[section].push({ id, raw, y0: acc[0].y0, y1: ln.y1 });
        acc = [];
      }
    }
    return rows;
  }
  function cleanName(raw) {
    let s = raw.replace(ID_RE, " ").replace(/^[\s|\[\]]*[0-9OoIlPg]{1,3}\s*[|\]]?\s*/, " ");
    s = s.replace(/[^A-Za-z@'.\- ]/g, " ").split(/\s+/).filter((w) => w && !/^(GK|CC|PLAYER|PAYER|x|c|C|e|S)$/i.test(w) && !(w.length === 1 && w !== "@")).join(" ");
    return s.replace(/\s+@\s+/g, " @ ").trim().toUpperCase();
  }
  // Broadcast name from a full registered name: drop titles and the father's name
  function autoShort(full) {
    const T = new Set(["AK", "AWG", "AWANGKU", "DK", "PG", "PG.", "PENGIRAN", "HJ", "HJ.", "HAJI", "HAJAH", "MD", "MOHD", "MUHD", "MOHAMAD", "MOHAMMAD", "MOHAMMADD", "MUHAMMAD", "MOHAMED", "MUHAMAD"]);
    const FATHER = new Set(["BIN", "BINTI", "B.", "BT", "PENGIRAN", "AWANGKU", "DAYANGKU", "ABD", "ABDUL", "HJ", "HJ.", "HAJI", "PG", "PG.", "MOHD", "MUHD", "MOHAMAD", "MOHAMMAD", "MUHAMMAD", "AWG", "AK", "MD"]);
    const w = full.toUpperCase().replace(/@.*$/, "").split(/\s+/).filter(Boolean);
    let i = 0; while (i < w.length - 1 && T.has(w[i])) i++;
    const rest = []; for (let j = i; j < w.length; j++) { if (j > i && FATHER.has(w[j])) break; rest.push(w[j]); }
    const malay = w.some((x) => T.has(x) || FATHER.has(x));
    if (!malay && rest.length > 2) { const n = rest.length, pre = /^(DE|DA|DO|DOS|DAS|DI|VAN|VON|LE|LA|EL|AL)$/.test(rest[n - 2]) ? rest[n - 2] + " " : "";
      return rest[0] + " " + pre + rest[n - 1]; }
    return rest.slice(0, 2).join(" ");
  }

  // ---- Format B: digital "Pre-Match Preview" (real text, no registration IDs) ----
  async function pdfLines(file) {
    const pdfjs = await import(P.pdf);
    pdfjs.GlobalWorkerOptions.workerSrc = P.pdfWorker;
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let p = 1; p <= Math.min(doc.numPages, 4); p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      const rows = [];
      for (const it of tc.items) { if (!it.str || !it.str.trim()) continue;
        const x = it.transform[4], y = it.transform[5];
        let r = rows.find((q) => Math.abs(q.y - y) < 3); if (!r) rows.push(r = { y, items: [] });
        r.items.push({ x, s: it.str }); }
      rows.sort((a, b) => b.y - a.y);
      pages.push(rows.map((r) => r.items.sort((a, b) => a.x - b.x).map((i) => i.s.trim()).join("  ")));
    }
    return pages;
  }
  const norm = (s) => s.toUpperCase().replace(/[‘’`]/g, "'").replace(/[^A-Z@' ]/g, " ").replace(/'(?![A-Z])/g, "").replace(/\s+/g, " ").trim();
  function clubOf(text) {
    let best = ["", 99];
    for (const w of norm(text).split(" ").filter((x) => x.length > 1)) for (const [c, k] of Object.entries(KEYS)) {
      const d = lev(w, k), lim = k.length <= 3 ? 0 : Math.floor(k.length / 3);
      if (d <= lim && d < best[1]) best = [c, d]; }
    return best[0];
  }
  async function readText(lines, db) {
    const all = lines.flat(), txt = all.join("\n");
    const result = { home: { xi: [], subs: [] }, away: { xi: [], subs: [] }, matchday: null, matchNo: null, warnings: [], format: "preview" };
    const mn = txt.match(/Match\s*(?:No\.?\s*)?(\d{1,3})\b/i); if (mn) result.matchNo = +mn[1];
    const md = txt.match(/Match\s*day\s*(\d{1,2})/i); if (md) result.matchday = +md[1];
    let side = null, sec = null, subBuf = "";
    const flushSubs = () => { if (side && subBuf) for (const m of subBuf.matchAll(/([^,()]+?)\s*\((\d{1,3})\)/g)) result[side].subs.push({ no: +m[2], name: m[1], tag: "" }); subBuf = ""; };
    for (const ln of all) {
      const h = ln.match(/^(.*?)\((home|away)\)\s*starting\s*XI/i);
      if (h) { flushSubs(); side = h[2].toLowerCase(); sec = "xi"; result[side].code = clubOf(h[1]); result[side].club = h[1].trim(); continue; }
      if (!side) continue;
      if (/^Substitutes\s*:/i.test(ln)) { sec = "subs"; subBuf = ln.replace(/^Substitutes\s*:/i, ""); continue; }
      if (sec === "subs") { if (/^(Source:|Match officials|Head coach|Coach|Officials|Referee)/i.test(ln)) { flushSubs(); sec = null; } else { subBuf += " " + ln; continue; } }
      const c = ln.match(/^(?:Head\s*)?Coach\s*[:\-]\s*(.+)$/i); if (c) { result[side].coach = norm(c[1]); continue; }
      if (sec === "xi") { const r = ln.match(/^(\d{1,3})\s+(.+?)(?:\s{2,}((?:Goalkeeper|Captain|GK|C)(?:\s*[,/&]\s*(?:Goalkeeper|Captain|GK|C))?))?$/i);
        if (r) result[side].xi.push({ no: +r[1], name: r[2], tag: !r[3] ? "" : (/goal|gk/i.test(r[3]) ? "GK" : "C") }); }
    }
    flushSubs();
    // match against the saved list by club + name (this format has no registration IDs)
    for (const s of ["home", "away"]) {
      const code = result[s].code, pool = Object.entries(db.players).filter(([, p]) => !code || p.team === code);
      const toPlayer = async (r) => {
        const name = norm(r.name.replace(/^[A-Z]{1,3}\s?\d{3,6}\s+/, ""));   // drop stray ID codes such as "SG 0495"
        let hit = null, bd = 99;
        for (const [k, p] of pool) { const d = lev(norm(p.name), name); if (d < bd && d <= Math.max(2, Math.floor(name.length / 10))) { bd = d; hit = [k, p]; } }
        const known = hit && hit[1];
        return { id: hit ? hit[0] : await hid("name:" + (code || "?") + ":" + name), no: r.no, name: known ? known.name.toUpperCase() : name, short: known ? known.short : autoShort(name), tag: r.tag, known: !!known,
                 check: !known || known.no !== r.no, why: !known ? "new player — check short name" : (known.no !== r.no ? "number changed since last match" : "") };
      };
      result[s].xi = await Promise.all(result[s].xi.map(toPlayer)); result[s].subs = await Promise.all(result[s].subs.map(toPlayer));
      result[s].coach = result[s].coach || (db.coaches && db.coaches[code]) || "";
      if (result[s].xi.length !== 11) result.warnings.push("Found " + result[s].xi.length + " starters for the " + s + " team instead of 11.");
    }
    if (!result.home.code || !result.away.code) result.warnings.push("Couldn't tell which clubs are playing. Pick them below.");
    return result;
  }

  async function read(file, db, onStep, debug) {
    const step = (t) => onStep && onStep(t);
    step("Opening the PDF…");
    try {   // digital report with real text: read it directly, no OCR needed
      const lines = await pdfLines(file);
      if (/\((home|away)\)\s*starting\s*XI/i.test(lines.flat().join("\n"))) { step("Reading the lineups…"); const r = await readText(lines, db); step("Done"); return r; }
    } catch (e) { if (debug) console.warn(e); }
    step("Loading the reader…");
    if (!window.Tesseract) await loadScript(P.tess);
    const worker = await Tesseract.createWorker("eng", 1, { workerPath: P.worker, corePath: P.core, langPath: P.lang });
    try {
      step("Opening page 1…");
      const page = await renderPdf(file, 1);
      if (!page) throw new Error("The PDF has no pages.");
      const result = { home: {}, away: {}, matchday: null, matchNo: null, warnings: [] };

      step("Reading the match header…");
      await worker.setParameters({ tessedit_pageseg_mode: "6", tessedit_char_whitelist: "" });
      const hdr = (await worker.recognize(crop(page, HEADER, 1.5, true))).data.text;
      const md = hdr.match(/MATCH\s*DAY\s*([0-9OoIl]{1,2})/i); if (md) result.matchday = +fixDigits(md[1]);
      const full = (await worker.recognize(crop(page, [600, 60, 827, 110], 2, true))).data.text;
      const mn = full.match(/Match\s*No[:.]?\s*([0-9OoIl]{1,3})/i); if (mn) result.matchNo = +fixDigits(mn[1]);

      for (const side of ["home", "away"]) {
        step("Reading the " + side + " team…");
        const box = COLS[side], UP = 2;
        await worker.setParameters({ tessedit_pageseg_mode: "6", tessedit_char_whitelist: "" });
        const data = (await worker.recognize(crop(page, box, UP, true), {}, { blocks: true })).data;
        const rows = parseColumn(linesOf(data));
        const sy = 1169 / page.height, k = 1 / (UP * (page.height / 1169));      // upscaled px -> page points
        // shirt numbers: read the whole number column (two ways), then each cell on its own as a fallback
        const strip = deline(crop(page, [box[0] + 2, box[1], box[0] + 34, box[3]], 3, true)), ks = 1 / (3 * (page.height / 1169));
        const cands = [];
        for (const psm of ["6", "11"]) {
          await worker.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: "0123456789" });
          const d = (await worker.recognize(strip, {}, { blocks: true })).data;
          for (const b of d.blocks || []) for (const pa of b.paragraphs || []) for (const l of pa.lines || []) for (const w of l.words || []) {
            const t = w.text.replace(/\D/g, ""); if (t) cands.push({ t, y: box[1] + ((w.bbox.y0 + w.bbox.y1) / 2 - 30) * ks });
          }
        }
        for (const sec of ["xi", "subs"]) for (const r of rows[sec]) {
          const top = box[1] + r.y0 * k - 2, bot = box[1] + r.y1 * k + 2;
          const here = cands.filter((c) => c.y >= top && c.y <= bot).map((c) => c.t);
          if (!here.length) {
            await worker.setParameters({ tessedit_pageseg_mode: "8", tessedit_char_whitelist: "0123456789" });
            const t = (await worker.recognize(deline(crop(page, [box[0] + 2, top, box[0] + 34, bot], 3, true)))).data.text.replace(/\D/g, "");
            if (t) here.push(t);
          }
          const known = db.players[await hid(r.id)];
          r.nos = here;
          r.no = known && here.includes(String(known.no)) ? known.no : (here.sort((a, b) => b.length - a.length)[0] ? +here[0].slice(0, 2) : null);
          // GK / captain: yellow circle near the right edge; "GK" has about twice the dark ink of "C"
          const mk = crop(page, [box[2] - 70, top, box[2] - 2, bot], 1, false), W = mk.width, H = mk.height;
          const g = mk.getContext("2d").getImageData(0, 0, W, H).data;
          let x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4;
            if (g[i] > 170 && g[i + 1] > 140 && g[i + 2] < 120 && g[i] - g[i + 2] > 80) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
          r.tag = "";
          if (n > 20) { let dark = 0;
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * W + x) * 4; if (g[i] * 0.3 + g[i + 1] * 0.59 + g[i + 2] * 0.11 < 110) dark++; }
            r.ink = dark / ((x1 - x0 + 1) * (y1 - y0 + 1)); r.tag = r.ink > 0.14 ? "GK" : "C"; }
          r.name = cleanName(r.raw);
        }
        for (const sec of ["xi", "subs"]) for (const r of rows[sec]) r.key = await hid(r.id);
        const toPlayer = (r) => { const known = db.players[r.key];
          return { id: r.key, no: r.no ?? (known ? known.no : null), name: known ? known.name.toUpperCase() : r.name, short: known ? known.short : autoShort(r.name), tag: r.tag, known: !!known,
                   check: !known || r.no == null || (known && known.no !== r.no), why: !known ? "new player — check name and number" : (r.no == null ? "number unclear — using saved number" : (known.no !== r.no ? "number changed since last match" : "")) }; };
        result[side].xi = rows.xi.map(toPlayer); result[side].subs = rows.subs.map(toPlayer);
        if (result[side].xi.length !== 11) result.warnings.push("Found " + result[side].xi.length + " starters for the " + side + " team instead of 11.");
      }
      // Club: the saved players' clubs first, then the team names printed under HOME TEAM / AWAY TEAM
      const vote = (side) => { const n = {}; for (const p of [...result[side].xi, ...result[side].subs]) { const t = db.players[p.id] && db.players[p.id].team; if (t) n[t] = (n[t] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0]; };
      const nameAt = async (bx) => { await worker.setParameters({ tessedit_pageseg_mode: "7", tessedit_char_whitelist: "" });
        const t = (await worker.recognize(crop(page, bx, 3, true))).data.text.toUpperCase().replace(/[^A-Z ]/g, " ");
        let best = ["", 99];
        for (const w of t.split(/\s+/).filter((x) => x.length > 1)) for (const [c, k] of Object.entries(KEYS)) {
          const d = lev(w, k), lim = k.length <= 3 ? 0 : Math.floor(k.length / 3);
          if (d <= lim && d < best[1]) best = [c, d]; }
        return best[0]; };
      result.home.code = vote("home") || await nameAt([55, 155, 300, 182]);
      result.away.code = vote("away") || await nameAt([380, 155, 600, 182]);
      if (!result.home.code || !result.away.code) result.warnings.push("Couldn't tell which clubs are playing. Pick them below.");

      step("Reading staff (page 2)…");
      const p2 = await renderPdf(file, 2);
      for (const [side, box] of [["home", [30, 120, 330, 400]], ["away", [330, 120, 620, 400]]]) {
        result[side].coach = (db.coaches && db.coaches[result[side].code]) || "";
        if (!p2) continue;
        await worker.setParameters({ tessedit_pageseg_mode: "6", tessedit_char_whitelist: "" });
        const t = (await worker.recognize(crop(p2, box, 2, true))).data.text.replace(/\n/g, " ");
        const c = t.match(/Head\s*Coach[:;]?\s*([A-Za-z@'.\- ]+?)\s*\(/i);
        if (c && !result[side].coach) result[side].coach = c[1].trim().toUpperCase();
      }
      step("Done");
      return result;
    } finally { await worker.terminate(); }
  }
  return { read, autoShort };
})();
