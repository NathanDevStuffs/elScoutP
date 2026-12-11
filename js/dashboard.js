/*
 * Admin dashboard: scan scouts' QR codes, store records on this device,
 * and rank teams.
 */
(function () {
  "use strict";

  const S = window.Scout;
  const cfg = S.cfg;
  const esc = S.escapeHtml;
  const $ = (id) => document.getElementById(id);

  const STORE_KEY = `scout${cfg.teamNumber}.dashboard.v1`;
  const phases = cfg.match.phases;
  // Match fields that score no points but are still worth a column (driver skill, broke …)
  const extraCols = cfg.match.fields.filter((f) => !f.phase && (f.type === "bool" || f.type === "rating" || f.type === "count"));

  // ============================================================
  // State + storage
  // ============================================================

  let state = loadState();
  const view = { sortKey: "score", sortDir: -1, filter: "" };
  const scanLog = [];
  let openTeamNumber = null;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY));
      if (saved && Array.isArray(saved.records)) {
        return { records: saved.records, ourTeam: saved.ourTeam || "" };
      }
    } catch { /* fall through */ }
    return { records: [], ourTeam: String(cfg.teamNumber) };
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      S.toast("Couldn't save on this device — storage may be full. Download a backup!", "bad", 5000);
    }
  }

  // ============================================================
  // Importing
  // ============================================================

  function describe(r) {
    const who = r.scout ? ` · ${r.scout}` : "";
    return r.kind === "match" ? `Match ${r.match} · Team ${r.team}${who}` : `Pit · Team ${r.team}${who}`;
  }

  function addLog(status, text) {
    scanLog.unshift({ status, text, at: new Date() });
    if (scanLog.length > 50) scanLog.pop();
    renderLog();
  }

  /** Import text from any source. Returns counts. */
  function importText(text, { quiet = false } = {}) {
    const { records, errors } = S.parsePayload(text);
    const known = new Map(state.records.map((r, i) => [r.id, i]));
    let added = 0;
    let updated = 0;
    let dupes = 0;
    let lastAdded = null;
    let lastUpdated = null;

    for (const r of records) {
      if (known.has(r.id)) {
        const i = known.get(r.id);
        // Same sheet edited later in the app's QR Queue: swap in the new copy.
        if ((r.edited || 0) > (state.records[i].edited || 0)) {
          state.records[i] = r;
          lastUpdated = r;
          updated++;
          if (!quiet) addLog("ok", `Updated: ${describe(r)}`);
          continue;
        }
        dupes++;
        if (!quiet) addLog("dup", `Already have: ${describe(r)}`);
        continue;
      }
      known.set(r.id, state.records.length);
      state.records.push(r);
      lastAdded = r;
      added++;
      if (!quiet) addLog("ok", describe(r));
    }
    for (const e of errors) addLog("bad", e);

    if (added || updated) {
      saveState();
      render();
    }

    const outcome = added || updated ? "ok" : errors.length ? "bad" : "dup";
    if (!quiet) {
      if (added) S.toast(added === 1 ? `Added ${describe(lastAdded)}` : `Added ${added} records`, "ok");
      else if (updated) S.toast(updated === 1 ? `Updated ${describe(lastUpdated)}` : `Updated ${updated} records`, "ok");
      else if (dupes) S.toast("Already scanned — skipped", "warn");
      else S.toast(errors[0] || "Nothing to import", "bad");
    }
    return { added, updated, dupes, errors: errors.length, outcome };
  }

  // ============================================================
  // Stats
  // ============================================================

  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const stdev = (xs) => {
    if (xs.length < 2) return 0;
    const m = mean(xs);
    return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
  };
  const fmt = (n, d = 1) => (n === null || n === undefined || Number.isNaN(n) ? "—" : Number(n).toFixed(d).replace(/\.0+$/, ""));

  function computeTeams() {
    const map = new Map();
    const get = (team) => {
      if (!map.has(team)) map.set(team, { team, matches: [], pits: [] });
      return map.get(team);
    };

    for (const r of state.records) {
      const t = get(r.team);
      if (r.kind === "match") t.matches.push({ rec: r, pts: S.matchPoints(r) });
      else t.pits.push(r);
    }

    for (const t of map.values()) {
      t.matches.sort((a, b) => a.rec.match - b.rec.match || a.rec.ts - b.rec.ts);
      t.pits.sort((a, b) => b.ts - a.ts);
      t.n = t.matches.length;
      t.avg = {};
      for (const p of phases) t.avg[p.key] = t.n ? mean(t.matches.map((m) => m.pts[p.key])) : null;
      const totals = t.matches.map((m) => m.pts.total);
      t.avg.total = t.n ? mean(totals) : null;
      t.best = t.n ? Math.max(...totals) : null;
      t.sd = stdev(totals);
      t.score = t.n ? t.avg.total - 0.5 * t.sd : null;

      // Per-field averages: % for yes/no, mean for numbers, most common for choices
      t.field = {};
      for (const f of cfg.match.fields) {
        const vals = t.matches.map((m) => m.rec.data[f.key]).filter((v) => v !== undefined);
        if (!vals.length) continue;
        if (f.type === "bool") t.field[f.key] = vals.filter(Boolean).length / vals.length;
        else if (f.type === "choice") t.field[f.key] = mostCommon(vals);
        else t.field[f.key] = mean(vals.map(Number));
      }
    }
    return [...map.values()];
  }

  function mostCommon(vals) {
    const counts = {};
    for (const v of vals) counts[v] = (counts[v] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  }

  function fieldStat(f, v) {
    if (v === undefined) return "—";
    if (f.type === "bool") return `${Math.round(v * 100)}%`;
    if (f.type === "choice") return S.formatValue(f, v);
    return fmt(v);
  }

  function sortValue(t, key) {
    if (key === "team") return t.team;
    if (key === "n") return t.n;
    if (key === "total") return t.avg.total;
    if (key === "best") return t.best;
    if (key === "sd") return t.n > 1 ? t.sd : null;
    if (key === "score") return t.score;
    if (key.startsWith("p:")) return t.avg[key.slice(2)];
    if (key.startsWith("f:")) return t.field[key.slice(2)];
    return null;
  }

  function ourTeam() {
    const n = parseInt(state.ourTeam, 10);
    return Number.isFinite(n) ? n : null;
  }

  // ============================================================
  // Rendering
  // ============================================================

  function render() {
    const teams = computeTeams();
    renderTiles(teams);
    renderPartners(teams);
    renderRankings(teams);
    renderPits(teams);
    $("sampleBtn").textContent = state.records.some(isSample) ? "Remove sample data" : "Load sample data";
    if (openTeamNumber !== null && $("teamDialog").open) openTeam(openTeamNumber, teams);
  }

  function renderTiles(teams) {
    const matchRecs = state.records.filter((r) => r.kind === "match");
    const pitRecs = state.records.length - matchRecs.length;
    $("subtitle").textContent = state.records.length
      ? `${matchRecs.length} match · ${pitRecs} pit record${pitRecs === 1 ? "" : "s"} · ${cfg.season}`
      : `No records yet · ${cfg.season}`;
    $("tRecords").textContent = state.records.length;
    $("tTeams").textContent = teams.length;
    $("tMatches").textContent = new Set(matchRecs.map((r) => r.match)).size;

    const top = teams.filter((t) => t.n).sort((a, b) => b.avg.total - a.avg.total)[0];
    $("tTop").textContent = top ? fmt(top.avg.total) : "—";
    $("tTopTeam").textContent = top ? `Team ${top.team}` : "";
  }

  function renderPartners(teams) {
    const us = ourTeam();
    const ranked = teams.filter((t) => t.n && t.team !== us).sort((a, b) => b.score - a.score).slice(0, 3);
    const box = $("partners");

    if (!ranked.length) {
      box.className = "";
      box.innerHTML = `<p class="muted">Scan some match records to see partner recommendations.</p>`;
      return;
    }
    box.className = "partners";
    const ours = teams.find((t) => t.team === us && t.n);

    box.innerHTML = ranked.map((t, i) => `
      <button class="partner" type="button" data-team="${t.team}">
        <div class="partner-top">
          <span class="partner-team">${t.team}</span>
          <span class="partner-rank">#${i + 1} pick</span>
        </div>
        <span class="partner-avg">${fmt(t.avg.total)} avg pts · ${t.n} match${t.n === 1 ? "" : "es"}${t.n > 1 ? ` · ±${fmt(t.sd)}` : ""}</span>
        <div class="chips">
          ${phases.map((p) => `<span class="chip">${esc(p.label)} <b>${fmt(t.avg[p.key])}</b></span>`).join("")}
        </div>
        ${ours ? `<span class="projection">With us: <b>~${fmt(ours.avg.total + t.avg.total, 0)} pts</b></span>` : ""}
      </button>`).join("");
  }

  function renderRankings(teams) {
    const us = ourTeam();
    const box = $("rankings");
    if (!teams.length) {
      box.innerHTML = `
        <div class="empty">
          <strong>No scouting data yet</strong>
          Scan a QR code, import a photo, or paste code text.
        </div>`;
      return;
    }

    const filter = view.filter.trim();
    let rows = teams.filter((t) => !filter || String(t.team).includes(filter));
    const dir = view.sortDir;
    rows.sort((a, b) => {
      const va = sortValue(a, view.sortKey);
      const vb = sortValue(b, view.sortKey);
      if (va === vb) return a.team - b.team;
      if (va === null || va === undefined) return 1; // blanks always last
      if (vb === null || vb === undefined) return -1;
      return (va < vb ? -1 : 1) * dir;
    });

    const cols = [
      { key: "team", label: "Team", cls: "l" },
      { key: "n", label: "M", title: "Match records" },
      ...phases.map((p) => ({ key: `p:${p.key}`, label: p.label, title: `Average ${p.label} points` })),
      { key: "total", label: "Avg", title: "Average total points" },
      { key: "best", label: "Best" },
      { key: "sd", label: "±", title: "Spread between matches (standard deviation). Lower = more consistent." },
      { key: "score", label: "Score", title: "Avg points minus half the spread. Used to pick partners." },
      ...extraCols.map((f) => ({ key: `f:${f.key}`, label: f.label, title: f.type === "bool" ? `% of matches: ${f.label}` : `Average ${f.label}` })),
    ];

    const head = cols.map((c) => {
      const sorted = view.sortKey === c.key;
      const cls = [c.cls, sorted && "sorted", sorted && dir === 1 && "asc"].filter(Boolean).join(" ");
      return `<th class="${cls}" ${c.title ? `title="${esc(c.title)}"` : ""} aria-sort="${sorted ? (dir === 1 ? "ascending" : "descending") : "none"}"><button type="button" data-sort="${c.key}">${esc(c.label)}</button></th>`;
    }).join("");

    const body = rows.map((t, i) => {
      const isUs = t.team === us;
      const tags = (isUs ? `<span class="tag us">US</span>` : "") + (t.pits.length ? `<span class="tag" title="Has pit scouting">PIT</span>` : "");
      const cells = [
        `<td class="l team">${t.team}${tags}</td>`,
        `<td>${t.n}</td>`,
        ...phases.map((p) => `<td>${fmt(t.avg[p.key])}</td>`),
        `<td class="strong">${fmt(t.avg.total)}</td>`,
        `<td>${fmt(t.best, 0)}</td>`,
        `<td class="faint">${t.n > 1 ? fmt(t.sd) : "—"}</td>`,
        `<td class="strong">${fmt(t.score)}</td>`,
        ...extraCols.map((f) => {
          const v = t.field[f.key];
          const warn = f.key === "brk" && v > 0.2 ? "bad-text" : "";
          return `<td class="${warn}">${fieldStat(f, v)}</td>`;
        }),
      ];
      return `<tr class="clickable ${isUs ? "ours" : ""}" data-team="${t.team}" tabindex="0" aria-label="Team ${t.team}, rank ${i + 1}">${cells.join("")}</tr>`;
    }).join("");

    box.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr>${head}</tr></thead>
          <tbody>${body || `<tr><td class="l muted" colspan="${cols.length}">No teams match “${esc(filter)}”.</td></tr>`}</tbody>
        </table>
      </div>`;
  }

  function renderPits(teams) {
    const withPit = teams.filter((t) => t.pits.length).sort((a, b) => a.team - b.team);
    $("pitCount").textContent = `${withPit.length} team${withPit.length === 1 ? "" : "s"}`;
    const box = $("pitDir");
    if (!withPit.length) {
      box.innerHTML = `<div class="empty">No pit scouting records imported yet.</div>`;
      return;
    }
    const shown = cfg.pit.fields.slice(0, 3);
    box.innerHTML = `<div class="pit-grid">${withPit.map((t) => {
      const p = t.pits[0];
      return `
        <button class="pit-card" type="button" data-team="${t.team}">
          <span class="pit-team">${t.team}</span>
          <dl>${shown.map((f) => `<dt>${esc(f.label)}</dt><dd>${esc(S.formatValue(f, p.data[f.key]))}</dd>`).join("")}</dl>
          ${p.scout ? `<span class="faint small">by ${esc(p.scout)}</span>` : ""}
        </button>`;
    }).join("")}</div>`;
  }

  function renderLog() {
    const ul = $("scanLog");
    if (!scanLog.length) {
      ul.innerHTML = `<li class="log-empty">Nothing scanned yet.</li>`;
      return;
    }
    ul.innerHTML = scanLog.map((e) => `
      <li><span class="dot ${e.status}" aria-label="${e.status === "ok" ? "added" : e.status === "dup" ? "duplicate" : "error"}"></span>
      <span>${esc(e.text)}</span>
      <time>${e.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></li>`).join("");
  }

  // ---------- team detail dialog ----------

  function openTeam(team, teams = computeTeams()) {
    const t = teams.find((x) => x.team === team);
    const dlg = $("teamDialog");
    if (!t) {
      if (dlg.open) dlg.close();
      return;
    }
    openTeamNumber = team;

    const pit = t.pits[0];
    const notes = [
      ...t.matches.filter((m) => m.rec.notes).map((m) => ({ who: `Match ${m.rec.match}${m.rec.scout ? ` · ${m.rec.scout}` : ""}`, text: m.rec.notes })),
      ...t.pits.filter((p) => p.notes).map((p) => ({ who: `Pit${p.scout ? ` · ${p.scout}` : ""}`, text: p.notes })),
    ];

    $("dlgBody").innerHTML = `
      <div class="dlg-head">
        <h2 id="dlgTitle">Team ${t.team}${t.team === ourTeam() ? ` <span class="tag us">US</span>` : ""}</h2>
        <button class="btn sm" type="button" data-close>Close</button>
      </div>
      <div class="dlg-content">
        ${t.n ? `
        <div class="mini-tiles">
          <div class="mini-tile"><span>Matches</span><b>${t.n}</b></div>
          ${phases.map((p) => `<div class="mini-tile"><span>Avg ${esc(p.label)}</span><b>${fmt(t.avg[p.key])}</b></div>`).join("")}
          <div class="mini-tile"><span>Avg total</span><b>${fmt(t.avg.total)}</b></div>
          <div class="mini-tile"><span>Best</span><b>${fmt(t.best, 0)}</b></div>
          <div class="mini-tile"><span>Spread ±</span><b>${t.n > 1 ? fmt(t.sd) : "—"}</b></div>
        </div>

        <div>
          <h3>Matches</h3>
          <div class="table-wrap">
            <table>
              <thead><tr>
                <th class="l">Match</th><th class="l">Alliance</th>
                ${phases.map((p) => `<th>${esc(p.label)}</th>`).join("")}
                <th>Total</th><th class="l">Scout</th><th><span class="faint">Delete</span></th>
              </tr></thead>
              <tbody>${t.matches.map((m) => `
                <tr>
                  <td class="l strong">${m.rec.match}</td>
                  <td class="l">${m.rec.alliance === "R" ? `<span style="color:#f87171">Red</span>` : m.rec.alliance === "B" ? `<span style="color:#60a5fa">Blue</span>` : "—"}</td>
                  ${phases.map((p) => `<td>${m.pts[p.key]}</td>`).join("")}
                  <td class="strong">${m.pts.total}</td>
                  <td class="l muted">${esc(m.rec.scout || "—")}</td>
                  <td><button class="icon-btn" type="button" data-del="${esc(m.rec.id)}" title="Delete this record" aria-label="Delete match ${m.rec.match} record">✕</button></td>
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3>Per-action averages</h3>
          <div class="kv">${cfg.match.fields.map((f) => `
            <div><span>${f.phase ? esc(phases.find((p) => p.key === f.phase)?.label || "") + " · " : ""}${esc(f.label)}</span><b>${fieldStat(f, t.field[f.key])}</b></div>`).join("")}
          </div>
        </div>` : `<p class="muted">No match records for this team yet.</p>`}

        <div>
          <h3>Pit scouting</h3>
          ${pit ? `
            <div class="kv">${cfg.pit.fields.map((f) => `<div><span>${esc(f.label)}</span><b>${esc(S.formatValue(f, pit.data[f.key]))}</b></div>`).join("")}</div>
            <p class="faint small" style="margin-top:6px">${t.pits.length > 1 ? `Latest of ${t.pits.length} pit records · ` : ""}${pit.scout ? `by ${esc(pit.scout)}` : ""}
              <button class="icon-btn" type="button" data-del="${esc(pit.id)}" title="Delete this pit record">Delete</button></p>`
            : `<p class="muted">Not pit scouted yet.</p>`}
        </div>

        ${notes.length ? `
        <div>
          <h3>Scout comments</h3>
          <ul class="notes-list">${notes.map((n) => `<li><div class="who">${esc(n.who)}</div>${esc(n.text)}</li>`).join("")}</ul>
        </div>` : ""}
      </div>`;

    if (!dlg.open) dlg.showModal();
  }

  function deleteRecord(id) {
    const rec = state.records.find((r) => r.id === id);
    if (!rec) return;
    if (!confirm(`Delete this record?\n\n${describe(rec)}`)) return;
    state.records = state.records.filter((r) => r.id !== id);
    saveState();
    render();
    S.toast("Record deleted", "warn");
  }

  // ============================================================
  // Camera scanning
  // ============================================================

  const cam = { stream: null, raf: 0, detector: null, busy: false, lastText: "", lastAt: 0, lastTick: 0 };
  const video = $("video");
  const canvas = $("scanCanvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  async function getDetector() {
    if (cam.detector !== null) return cam.detector;
    cam.detector = false;
    if ("BarcodeDetector" in window) {
      try {
        const formats = await window.BarcodeDetector.getSupportedFormats();
        if (formats.includes("qr_code")) cam.detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      } catch { /* use jsQR */ }
    }
    return cam.detector;
  }

  /** Find a QR code in a video frame or image. Returns its text or null. */
  async function decode(source, w, h, { maxSide = 800, thorough = false } = {}) {
    const detector = await getDetector();
    if (detector) {
      try {
        const codes = await detector.detect(source);
        if (codes.length) return codes[0].rawValue;
        if (!thorough) return null;
      } catch { /* fall back to jsQR */ }
    }
    if (!window.jsQR) return null;
    const sizes = thorough ? [maxSide, 1600, 600, 1100] : [maxSide];
    for (const size of sizes) {
      const scale = Math.min(1, size / Math.max(w, h));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: thorough ? "attemptBoth" : "dontInvert" });
      if (code && code.data) return code.data;
    }
    return null;
  }

  function showCamHint(text, warn = false) {
    const el = $("camHint");
    el.hidden = !text;
    el.textContent = text || "";
    el.classList.toggle("warn", warn);
  }

  async function startCamera(deviceId) {
    if (!navigator.mediaDevices?.getUserMedia) {
      showCamHint(
        window.isSecureContext
          ? "This browser can't use the camera. Use “Import QR from photo” instead."
          : "The camera only works over https:// or on localhost. On this address, use “Import QR from photo” — on a phone it opens the camera app.",
        true,
      );
      return;
    }
    stopCamera(false);
    $("camBtn").disabled = true;
    try {
      const video_ = deviceId
        ? { deviceId: { exact: deviceId } }
        : { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } };
      cam.stream = await navigator.mediaDevices.getUserMedia({ video: video_, audio: false });
      video.srcObject = cam.stream;
      await video.play();
      $("viewfinder").classList.add("live");
      $("camBtnText").textContent = "Stop camera";
      showCamHint((await getDetector()) || window.jsQR ? "" : "QR reader didn't load (no internet?). Photo import won't work either until it does.", true);
      await listCameras();
      cam.raf = requestAnimationFrame(scanLoop);
    } catch (err) {
      stopCamera();
      const msg = err && err.name === "NotAllowedError"
        ? "Camera permission was blocked. Allow it in the browser's site settings, then try again."
        : err && err.name === "NotFoundError"
          ? "No camera found on this device."
          : `Couldn't start the camera (${err && err.message ? err.message : err}).`;
      showCamHint(msg, true);
    } finally {
      $("camBtn").disabled = false;
    }
  }

  function stopCamera(resetUi = true) {
    cancelAnimationFrame(cam.raf);
    if (cam.stream) cam.stream.getTracks().forEach((t) => t.stop());
    cam.stream = null;
    video.srcObject = null;
    if (resetUi) {
      $("viewfinder").classList.remove("live");
      $("camBtnText").textContent = "Start camera";
    }
  }

  async function listCameras() {
    const sel = $("camSelect");
    try {
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
      const current = cam.stream?.getVideoTracks()[0]?.getSettings().deviceId;
      sel.innerHTML = devices.map((d, i) =>
        `<option value="${esc(d.deviceId)}" ${d.deviceId === current ? "selected" : ""}>${esc(d.label || `Camera ${i + 1}`)}</option>`).join("");
      sel.hidden = devices.length < 2;
    } catch {
      sel.hidden = true;
    }
  }

  async function scanLoop(now) {
    if (!cam.stream) return;
    // ~8 scans per second is plenty and keeps phones cool
    if (!cam.busy && now - cam.lastTick > 125 && video.readyState >= 2 && video.videoWidth) {
      cam.busy = true;
      cam.lastTick = now;
      try {
        const text = await decode(video, video.videoWidth, video.videoHeight);
        if (text) onCameraText(text);
      } finally {
        cam.busy = false;
      }
    }
    cam.raf = requestAnimationFrame(scanLoop);
  }

  function onCameraText(text) {
    const now = Date.now();
    // The same code stays in view for a while; only handle it once every few seconds.
    if (text === cam.lastText && now - cam.lastAt < 4000) return;
    cam.lastText = text;
    cam.lastAt = now;
    const res = importText(text);
    feedback(res.outcome);
  }

  let audioCtx;
  function feedback(outcome) {
    const vf = $("viewfinder");
    vf.classList.remove("flash-ok", "flash-dup", "flash-bad");
    void vf.offsetWidth; // restart the animation
    vf.classList.add(`flash-${outcome}`);
    setTimeout(() => vf.classList.remove(`flash-${outcome}`), 700);
    if (navigator.vibrate) navigator.vibrate(outcome === "ok" ? 60 : [40, 60, 40]);
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = outcome === "ok" ? 1046 : outcome === "dup" ? 660 : 220;
      gain.gain.value = 0.06;
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch { /* no sound, no problem */ }
  }

  async function importPhoto(file) {
    if (!file) return;
    if (!window.jsQR && !(await getDetector())) {
      S.toast("QR reader didn't load — check the internet connection and reload.", "bad", 4000);
      return;
    }
    let img;
    try {
      img = await loadImage(file);
    } catch {
      S.toast("Couldn't open that image", "bad");
      return;
    }
    const text = await decode(img, img.width, img.height, { maxSide: 1000, thorough: true });
    if (img.close) img.close();
    if (!text) {
      addLog("bad", `No QR code found in ${file.name || "photo"}`);
      S.toast("No QR code found in that photo. Try closer, flatter, and in focus.", "bad", 4000);
      feedback("bad");
      return;
    }
    feedback(importText(text).outcome);
  }

  function loadImage(file) {
    if (window.createImageBitmap) return createImageBitmap(file);
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
      img.src = url;
    });
  }

  // ============================================================
  // Exports
  // ============================================================

  function csvCell(v) {
    if (v === null || v === undefined) return "";
    let s = typeof v === "number" ? String(Math.round(v * 100) / 100) : String(v);
    if (typeof v === "string" && /^[=+@\t\r]/.test(s)) s = "'" + s; // stop spreadsheets running it as a formula
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  // Tab-separated: pastes into Google Sheets / Excel as columns
  const toTsv = (rows) => rows.map((r) => r.map((v) => csvCell(v).replace(/^"|"$/g, "").replace(/""/g, '"').replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");
  const rawCell = (f, v) => (v === undefined ? "" : f.type === "bool" ? (v ? 1 : 0) : v);
  const iso = (ts) => new Date(ts * 1000).toISOString();

  function buildRows(kind) {
    if (kind === "teams") {
      const teams = computeTeams().sort((a, b) => (b.score ?? -1e9) - (a.score ?? -1e9));
      const header = ["Team", "Matches", ...phases.map((p) => `Avg ${p.label}`), "Avg total", "Best", "Std dev", "Score",
        ...cfg.match.fields.map((f) => `${f.phase ? phases.find((p) => p.key === f.phase).label + " " : ""}${f.label}${f.type === "bool" ? " %" : ""}`),
        ...cfg.pit.fields.map((f) => `Pit: ${f.label}`)];
      const rows = teams.map((t) => [
        t.team, t.n, ...phases.map((p) => t.avg[p.key]), t.avg.total, t.best, t.n > 1 ? t.sd : null, t.score,
        ...cfg.match.fields.map((f) => {
          const v = t.field[f.key];
          if (v === undefined) return null;
          return f.type === "bool" ? Math.round(v * 100) : f.type === "choice" ? S.formatValue(f, v) : v;
        }),
        ...cfg.pit.fields.map((f) => (t.pits[0] ? rawCell(f, t.pits[0].data[f.key]) : null)),
      ]);
      return [header, ...rows];
    }
    if (kind === "matches") {
      const recs = state.records.filter((r) => r.kind === "match").sort((a, b) => a.match - b.match || a.team - b.team);
      const header = ["Match", "Team", "Alliance", "Scout", "Event", "Time",
        ...cfg.match.fields.map((f) => f.key), ...phases.map((p) => `${p.label} pts`), "Total pts", "Notes", "Record id"];
      const rows = recs.map((r) => {
        const pts = S.matchPoints(r);
        return [r.match, r.team, r.alliance, r.scout, r.event, iso(r.ts),
          ...cfg.match.fields.map((f) => rawCell(f, r.data[f.key])), ...phases.map((p) => pts[p.key]), pts.total, r.notes, r.id];
      });
      return [header, ...rows];
    }
    const recs = state.records.filter((r) => r.kind === "pit").sort((a, b) => a.team - b.team);
    const header = ["Team", "Scout", "Event", "Time", ...cfg.pit.fields.map((f) => f.label), "Notes", "Record id"];
    const rows = recs.map((r) => [r.team, r.scout, r.event, iso(r.ts), ...cfg.pit.fields.map((f) => rawCell(f, r.data[f.key])), r.notes, r.id]);
    return [header, ...rows];
  }

  function download(filename, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function copyText(text) {
    // Spreadsheets paste tab-separated text into columns
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    }
  }

  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");

  // ============================================================
  // Sample data (so the team can see the dashboard before the forms exist)
  // ============================================================

  const isSample = (r) => String(r.id).startsWith("sample-");

  function makeSampleRecords() {
    const teams = [cfg.teamNumber, 4042, 7236, 8565, 11115, 12345, 14270, 16236, 18172, 19234, 21229, 23511];
    const skill = Object.fromEntries(teams.map((t) => [t, 0.35 + Math.random() * 0.75]));
    const scouts = ["Ava", "Ben", "Chloe", "Dev", "Eli", "Fatima"];
    const notesPool = ["Fast cycles", "Struggled with intake", "Great driver", "Tipped over once", "Solid auto", "", "", ""];
    const out = [];
    const rand = (n) => Math.floor(Math.random() * n);
    let ts = Math.floor(Date.now() / 1000) - 6 * 3600;

    for (let match = 1; match <= 16; match++) {
      const playing = [...teams].sort(() => Math.random() - 0.5).slice(0, 4);
      playing.forEach((team, i) => {
        const k = skill[team] * (0.75 + Math.random() * 0.5);
        const d = {};
        for (const f of cfg.match.fields) {
          if (f.type === "bool") d[f.key] = f.phase ? Math.random() < 0.3 + k * 0.6 : f.key === "brk" ? Math.random() < 0.08 : Math.random() < 0.2;
          else if (f.type === "count") d[f.key] = Math.max(0, Math.round(k * (f.phase === "auto" ? 3 : 10) + (Math.random() - 0.5) * 3));
          else if (f.type === "rating") d[f.key] = Math.min(f.max || 5, Math.max(1, Math.round(1 + k * 3.2 + (Math.random() - 0.5))));
          else if (f.type === "choice") {
            const opts = S.optionsOf(f);
            d[f.key] = opts[Math.min(opts.length - 1, Math.floor(k * opts.length * (0.6 + Math.random() * 0.6)))].value;
          }
        }
        out.push(S.normalizeRecord({
          id: `sample-m${match}-${team}`, kind: "match", team, match, alliance: i < 2 ? "R" : "B",
          scout: scouts[rand(scouts.length)], ts: ts + match * 420, data: d, notes: notesPool[rand(notesPool.length)],
        }));
      });
    }
    for (const team of teams.filter(() => Math.random() < 0.7)) {
      const d = {};
      for (const f of cfg.pit.fields) {
        if (f.type === "choice") d[f.key] = S.optionsOf(f)[rand(2)].value;
        else if (f.type === "rating") d[f.key] = 2 + rand(4);
        else d[f.key] = ["2 specimen + park", "Cycles fast", "Low climb", "Left side only", "Strong defense"][rand(5)];
      }
      out.push(S.normalizeRecord({ id: `sample-p-${team}`, kind: "pit", team, scout: scouts[rand(scouts.length)], ts, data: d }));
    }
    return out;
  }

  // ============================================================
  // Wiring
  // ============================================================

  function on(id, ev, fn) { $(id).addEventListener(ev, fn); }

  on("camBtn", "click", () => (cam.stream ? stopCamera() : startCamera()));
  on("camSelect", "change", (e) => startCamera(e.target.value));
  document.addEventListener("visibilitychange", () => { if (document.hidden && cam.stream) stopCamera(); });

  on("photoInput", "change", async (e) => {
    const files = [...e.target.files];
    for (const f of files) await importPhoto(f);
    e.target.value = "";
  });

  on("pasteBtn", "click", () => {
    const box = $("pasteBox");
    if (!box.value.trim()) return S.toast("Paste the QR code text first", "warn");
    const res = importText(box.value);
    if (res.added || res.dupes) box.value = "";
  });

  on("ourTeam", "input", (e) => {
    state.ourTeam = e.target.value.replace(/\D/g, "").slice(0, 5);
    e.target.value = state.ourTeam;
    saveState();
    render();
  });

  on("filter", "input", (e) => {
    view.filter = e.target.value.replace(/\D/g, "");
    renderRankings(computeTeams());
  });

  // Sort by clicking a column header
  on("rankings", "click", (e) => {
    const sortBtn = e.target.closest("[data-sort]");
    if (sortBtn) {
      const key = sortBtn.dataset.sort;
      if (view.sortKey === key) view.sortDir *= -1;
      else {
        view.sortKey = key;
        view.sortDir = key === "team" || key === "sd" ? 1 : -1;
      }
      renderRankings(computeTeams());
      return;
    }
    const row = e.target.closest("tr[data-team]");
    if (row) openTeam(Number(row.dataset.team));
  });
  on("rankings", "keydown", (e) => {
    const row = e.target.closest("tr[data-team]");
    if (row && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      openTeam(Number(row.dataset.team));
    }
  });

  for (const id of ["partners", "pitDir"]) {
    on(id, "click", (e) => {
      const el = e.target.closest("[data-team]");
      if (el) openTeam(Number(el.dataset.team));
    });
  }

  const dlg = $("teamDialog");
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg || e.target.closest("[data-close]")) dlg.close();
    const del = e.target.closest("[data-del]");
    if (del) deleteRecord(del.dataset.del);
  });
  dlg.addEventListener("close", () => { openTeamNumber = null; });

  document.querySelectorAll("[data-csv]").forEach((b) => b.addEventListener("click", () => {
    const kind = b.dataset.csv;
    download(`scouting-${kind}-${stamp()}.csv`, toCsv(buildRows(kind)), "text/csv");
  }));
  document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const tsv = toTsv(buildRows(b.dataset.copy));
    S.toast((await copyText(tsv)) ? "Copied — paste into a spreadsheet" : "Copy failed", "ok");
  }));

  on("backupBtn", "click", () => {
    const data = { app: `scout${cfg.teamNumber}`, season: cfg.season, exported: new Date().toISOString(), records: state.records };
    download(`scouting-backup-${stamp()}.json`, JSON.stringify(data, null, 1), "application/json");
  });

  on("restoreInput", "change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const res = importText(await file.text(), { quiet: true });
    addLog(res.added ? "ok" : "dup", `Backup: ${res.added} added, ${res.dupes} already here${res.errors ? `, ${res.errors} unreadable` : ""}`);
    S.toast(`Merged backup: ${res.added} new record${res.added === 1 ? "" : "s"}`, res.added ? "ok" : "warn");
  });

  on("sampleBtn", "click", () => {
    if (state.records.some(isSample)) {
      state.records = state.records.filter((r) => !isSample(r));
      saveState();
      render();
      S.toast("Sample data removed");
    } else {
      const res = importText(JSON.stringify(makeSampleRecords()), { quiet: true });
      S.toast(`Loaded ${res.added} sample records`, "ok");
    }
  });

  on("clearBtn", "click", () => {
    if (!state.records.length) return S.toast("Nothing to clear");
    if (!confirm(`Delete all ${state.records.length} records from this device?\n\nDownload a backup first if you might need them.`)) return;
    state.records = [];
    saveState();
    render();
    S.toast("All data cleared", "warn");
  });

  // ---------- go ----------

  $("ourTeam").value = state.ourTeam;
  if (!window.isSecureContext) {
    showCamHint("Live camera needs https:// or localhost. “Import QR from photo” works anywhere.", true);
  }
  render();
  renderLog();

  // Handy for the forms team when testing: Scout.dashboardImport('{"k":"m",…}')
  window.Scout.dashboardImport = importText;
})();
