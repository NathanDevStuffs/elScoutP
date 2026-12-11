/*
 * Shared helpers for every page (hub, pit, match, dashboard).
 *
 * The QR code format lives here so the forms (which make QR codes) and the
 * dashboard (which reads them) always agree. See README.md for the format.
 */
(function () {
  "use strict";

  const cfg = window.SCOUT_CONFIG;
  const phaseKeys = cfg.match.phases.map((p) => p.key);

  // ---------- small utils ----------

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[c]);
  }

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function toInt(v) {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : null;
  }

  function clip(v, max) {
    return v == null ? "" : String(v).trim().slice(0, max);
  }

  /** Options can be written as plain strings or as {value, label, points}. */
  function optionsOf(field) {
    return (field.options || []).map((o) =>
      typeof o === "object" ? o : { value: String(o), label: String(o) });
  }

  function fieldsFor(kind) {
    return kind === "match" ? cfg.match.fields : cfg.pit.fields;
  }

  // ---------- record normalising ----------

  /** Turn a raw value from a QR code into the right type for its field. */
  function coerce(field, raw) {
    if (raw === undefined || raw === null || raw === "") return undefined;
    switch (field.type) {
      case "bool":
        return raw === true || raw === 1 || raw === "1" || raw === "true" || raw === "y";
      case "count": {
        const n = Math.round(Number(raw));
        return Number.isFinite(n) && n >= 0 && n < 1000 ? n : undefined;
      }
      case "number": {
        const n = Number(raw);
        return Number.isFinite(n) ? n : undefined;
      }
      case "rating": {
        const n = Number(raw);
        const max = field.max || 5;
        return Number.isFinite(n) && n >= 1 && n <= max ? n : undefined;
      }
      case "choice":
        return clip(raw, 40);
      default:
        return clip(raw, 500);
    }
  }

  /**
   * Accepts a record in either the short QR form ({k:"m", t:12345, …})
   * or the long stored form ({kind:"match", team:12345, …}) and returns the
   * long form. Throws an Error with a readable message if it is unusable.
   */
  function normalizeRecord(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Not a scouting record");

    const k = raw.k ?? raw.kind;
    const kind = k === "m" || k === "match" ? "match" : k === "p" || k === "pit" ? "pit" : null;
    if (!kind) throw new Error("Unknown record type");

    const team = toInt(raw.t ?? raw.team);
    if (!team || team < 1 || team > 99999) throw new Error("Missing or bad team number");

    const rec = {
      id: clip(raw.id, 48),
      kind,
      team,
      scout: clip(raw.s ?? raw.scout, 40),
      event: clip(raw.ev ?? raw.event, 24),
      ts: toInt(raw.ts) || Math.floor(Date.now() / 1000),
      notes: clip(raw.c ?? raw.notes, 1000),
      data: {},
    };
    // "e": when the sheet was last edited in the app's QR Queue (a newer edit replaces the old copy)
    const edited = toInt(raw.e ?? raw.edited);
    if (edited && edited > 0) rec.edited = edited;

    if (kind === "match") {
      rec.match = toInt(raw.m ?? raw.match);
      if (!rec.match || rec.match < 1) throw new Error(`Team ${team}: missing match number`);
      const al = String(raw.al ?? raw.alliance ?? "").toUpperCase().charAt(0);
      rec.alliance = al === "R" || al === "B" ? al : "";
    }

    const d = raw.d ?? raw.data ?? {};
    for (const f of fieldsFor(kind)) {
      const v = coerce(f, d[f.key]);
      if (v !== undefined) rec.data[f.key] = v;
    }

    if (!rec.id) rec.id = [kind, team, rec.match || 0, rec.scout, rec.ts].join("-");
    return rec;
  }

  /** Long form → short QR form. The forms call this before making a QR code. */
  function toWire(rec) {
    const out = { v: cfg.formatVersion, k: rec.kind === "match" ? "m" : "p", id: rec.id || makeId(), t: rec.team };
    if (rec.kind === "match") {
      out.m = rec.match;
      if (rec.alliance) out.al = rec.alliance;
    }
    if (rec.scout) out.s = rec.scout;
    if (rec.event) out.ev = rec.event;
    out.ts = rec.ts || Math.floor(Date.now() / 1000);
    if (rec.edited) out.e = rec.edited;
    const d = {};
    for (const f of fieldsFor(rec.kind)) {
      let v = rec.data?.[f.key];
      if (v === undefined || v === "") continue;
      if (f.type === "bool") v = v ? 1 : 0;
      d[f.key] = v;
    }
    out.d = d;
    if (rec.notes) out.c = rec.notes;
    return JSON.stringify(out);
  }

  /**
   * Read whatever came out of a QR code / paste box / backup file.
   * Accepts one record, an array of records, or a backup {records:[…]}.
   */
  function parsePayload(text) {
    const records = [];
    const errors = [];
    let json;
    try {
      json = JSON.parse(String(text).trim());
    } catch {
      return { records, errors: ["Not a scouting QR code (couldn't read it as data)"] };
    }
    const list = Array.isArray(json) ? json : Array.isArray(json?.records) ? json.records : [json];
    for (const raw of list) {
      try {
        records.push(normalizeRecord(raw));
      } catch (e) {
        errors.push(e.message);
      }
    }
    return { records, errors };
  }

  // ---------- scoring ----------

  function fieldPoints(field, v) {
    if (v === undefined) return 0;
    switch (field.type) {
      case "bool": return v ? field.points || 0 : 0;
      case "count":
      case "number": return (field.points || 0) * v;
      case "choice": return optionsOf(field).find((o) => o.value === v)?.points || 0;
      default: return 0;
    }
  }

  /** Points a match record is worth, split by phase, plus a total. */
  function matchPoints(rec) {
    const out = { total: 0 };
    for (const p of phaseKeys) out[p] = 0;
    for (const f of cfg.match.fields) {
      if (!f.phase) continue;
      const pts = fieldPoints(f, rec.data[f.key]);
      out[f.phase] = (out[f.phase] || 0) + pts;
      out.total += pts;
    }
    return out;
  }

  function formatValue(field, v) {
    if (v === undefined || v === null || v === "") return "—";
    if (field.type === "bool") return v ? "Yes" : "No";
    if (field.type === "choice") return optionsOf(field).find((o) => o.value === v)?.label || v;
    if (field.type === "rating") return `${v}/${field.max || 5}`;
    return String(v);
  }

  // ---------- toasts ----------

  function toast(message, kind = "info", ms = 2600) {
    let box = document.getElementById("toasts");
    if (!box) {
      box = document.createElement("div");
      box.id = "toasts";
      document.body.appendChild(box);
    }
    const el = document.createElement("div");
    el.className = `toast toast-${kind}`;
    el.setAttribute("role", "status");
    el.textContent = message;
    box.appendChild(el);
    setTimeout(() => {
      el.classList.add("out");
      setTimeout(() => el.remove(), 300);
    }, ms);
  }

  window.Scout = {
    cfg,
    phaseKeys,
    escapeHtml,
    makeId,
    optionsOf,
    fieldsFor,
    normalizeRecord,
    toWire,
    parsePayload,
    fieldPoints,
    matchPoints,
    formatValue,
    toast,
  };
})();
