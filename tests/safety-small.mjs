/* Safety-small regression (P50/P51/P53, committee 2026-12-20).
   Local synthetic fixtures only: no network, no production, no real
   data, no codes. Run: node tests/safety-small.mjs */
import { readFileSync } from "node:fs";
import vm from "node:vm";

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; } else { fail++; console.log("FAIL:", name); } };
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

/* ---- P53: SW cache bumped away from the studio-leak build ---- */
ok(sw.includes('const CACHE = "glendale-naf-official-iphone-static-v3-20261221"'), "sw cache bumped");
ok(!sw.includes("weekguard-20261219"), "old sw cache name gone");

/* ---- P51: clearSensitiveLocal sweep, extracted and executed ---- */
const overlay = html.match(/<script id="naf-audit92-stages2-6">([\s\S]*?)<\/script>/)[1];
const sandbox = { window: {}, console };
sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(overlay, sandbox);
const clear = sandbox.__audit92.clearSensitiveLocal;
ok(typeof clear === "function", "clearSensitiveLocal exported");

function fakeStorage(keys) {
  const o = {};
  keys.forEach((k) => { o[k] = "x"; });
  Object.defineProperty(o, "removeItem", { value: (k) => { delete o[k]; } });
  Object.defineProperty(o, "_keys", { value: () => Object.keys(o) });
  return o;
}
const local = fakeStorage([
  "one_state_naf_week_results_v3_data", "one_state_naf_week_results_v3_data__viewer_state",
  "one_state_naf_week_results_v3_data__leader_draft_backup",
  "one_state_naf_weekly_archive_v2", "one_state_naf_weekly_archive_v2__overflow_backup",
  "one_state_naf_audit_v1", "one_state_naf_backups_v1", "one_state_naf_corrupt_state_v1",
  "one_state_naf_frozen_v1", "glendale_remembered_session_v1",
  "naf_commit_journal", "naf_appended_audit_keys", "naf_sup_id_counter",
  // allowlist: must survive
  "glendale_theme_pref_v1", "naf_page_v21", "naf_perf_choice", "naf_complaint_times",
  "one_state_naf_officer_names_pinned_v1", "one_state_naf_login_lock_v1",
  "one_state_naf_login_attempts_v1", "one_state_naf_week_results_published_v1",
  "one_state_naf_week_results_published_schedule_v1",
  "unrelated_key",
]);
const removedLocal = clear(local);
const leftLocal = local._keys().sort();
ok(removedLocal === 13, "local sweep removes 13 sensitive keys, got " + removedLocal);
ok(leftLocal.length === 10 && leftLocal.includes("unrelated_key"), "local allowlist + unrelated survive");
ok(!leftLocal.some((k) => /archive|audit_v1|backups|frozen|remembered|v3_data/.test(k)),
   "no state/archive/audit/backup/frozen/remembered key survives");

const session = fakeStorage([
  "glendale_active_role", "glendale_active_uid", "glendale_active_token",
  "glendale_active_salt", "glendale_active_since", "glendale_active_tab",
  "glendale_active_remembered", "naf_studio_allowed", "naf_scroll_v21",
]);
clear(session);
ok(session._keys().join() === "naf_scroll_v21", "session sweep keeps only scroll pref");

/* ---- P51: logout wiring (static, handler scope) ---- */
const logoutAt = html.indexOf('getElementById("logoutBtn")?.addEventListener');
const logout = html.slice(logoutAt, html.indexOf('getElementById("headerLogoutBtn")', logoutAt));
ok(logout.includes("await window.__nafAuth.signOut()"), "logout awaits signOut");
ok(logout.includes("window.confirm(") && logout.includes("hasUnsyncedChanges"),
   "unsynced draft confirm guard before sweep");
ok(logout.includes("clearSensitiveLocal(localStorage)") &&
   logout.includes("clearSensitiveLocal(sessionStorage)"), "logout sweeps both storages");
ok(logout.includes("location.reload()"), "logout reloads into clean viewer session");
ok(logout.includes("naf_logout_unconfirmed"), "unconfirmed signOut announced, not faked");

/* ---- P50: complaints card built from textContent only ---- */
const start = html.indexOf("const safeStatus =");
const end = html.indexOf("async function renderInbox()");
ok(start > 0 && end > start, "complaintCard block present");
const cardSrc = html.slice(start, end);
ok(!/innerHTML/.test(cardSrc), "complaintCard uses no innerHTML");
const inboxSrc = html.slice(end, html.indexOf("inboxFab.addEventListener"));
ok(!/innerHTML/.test(inboxSrc), "renderInbox uses no innerHTML");

class El {
  constructor(tag) {
    this.tagName = tag; this.children = []; this.dataset = {};
    this.style = {}; this.className = ""; this._text = "";
  }
  set innerHTML(v) { throw new Error("innerHTML forbidden in complaint card"); }
  get innerHTML() { return ""; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); }
  append(...kids) { this.children.push(...kids); }
  appendChild(k) { this.children.push(k); return k; }
  replaceChildren(...kids) { this.children = kids; }
  setAttribute(k, v) { this[k] = v; }
  addEventListener() {}
}
const payload = '<img src=x onerror="alert(1)">';
const evil = {
  id: 'x" onmouseover="alert(2)', status: 'new st-resolved" onclick="alert(3)',
  category: payload, name: payload, role: "<script>alert(4)</script>",
  createdAtIso: payload, text: payload + " https://example.invalid/x",
};
const ctx = {
  document: { createElement: (t) => new El(t) },
  role: () => "COL1",
  statusLbl: (s) => s === "resolved" ? "تم الحل" : (s === "read" ? "مقروءة" : "جديدة"),
  cloud: async () => { throw new Error("no network in tests"); },
  renderInbox: async () => {}, refreshBadge: () => {}, $: () => new El("div"),
  console,
};
vm.createContext(ctx);
vm.runInContext(cardSrc + "\nthis.__card = complaintCard;", ctx);
const card = ctx.__card(evil);
ok(card.dataset.id === evil.id, "id kept as literal dataset value, never parsed");
const meta = card.children[0], body = card.children[1], row = card.children[2];
ok(meta.children[0].className === "naf-chip st-new", "status whitelisted to st-new");
ok(meta.children[1].textContent === payload, "category is literal text");
ok(meta.children[2].textContent.includes(payload), "name/role literal text");
ok(body.textContent === evil.text, "text literal, link never activated");
ok(row.children.map((b) => b.dataset.act).join() === "read,resolved,delete",
   "COL1 actions unchanged for new complaint");
const done = ctx.__card({ id: "1", status: "resolved", text: "ok" });
ok(done.children[0].children[0].className === "naf-chip st-resolved", "resolved status kept");
ok(done.children[2].children.map((b) => b.dataset.act).join() === "delete",
   "resolved complaint: delete only (COL1)");
const weird = ctx.__card(null);
ok(weird.children[1].textContent === "" && weird.dataset.id === "", "null row renders empty, no crash");

console.log(`safety-small: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
