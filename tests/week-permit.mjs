/* Week-correction permit client (COL1 cockpit) — local synthetic tests.
   No network, no production, no real codes/values.
   Run: node tests/week-permit.mjs */
import { readFileSync } from "node:fs";
import vm from "node:vm";

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log("FAIL:", n); } };
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
let rules = "";
try { rules = readFileSync(new URL("../../rules/firestore.rules", import.meta.url), "utf8"); }
catch (e) { /* merged into the site repo: no sibling rules patch to cross-check */ }

/* ---- pure logic, extracted between markers and executed ---- */
const m = html.match(/\/\*WPL-BEGIN\*\/([\s\S]*?)\/\*WPL-END\*\//);
ok(!!m, "WPL logic block present");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(m[1] + "\nthis.L = __nafWeekPermitLogic;", ctx);
const L = ctx.L;

ok(Object.keys(L.SCOPES).sort().join() ===
   "meta_config_currentWeek,published_meta_current_weekNumber",
   "exactly the two task scopes");
ok(L.SCOPES.meta_config_currentWeek.coll === "meta" &&
   L.SCOPES.meta_config_currentWeek.id === "config" &&
   L.SCOPES.meta_config_currentWeek.field === "currentWeek", "meta scope target");
ok(L.SCOPES.published_meta_current_weekNumber.coll === "published_meta" &&
   L.SCOPES.published_meta_current_weekNumber.id === "current" &&
   L.SCOPES.published_meta_current_weekNumber.field === "weekNumber", "published scope target");
for (const scope of Object.keys(L.SCOPES)) {
  ok(!rules || rules.includes("'" + scope + "'"), "scope exists in rules patch: " + scope);
}
ok(L.REASONS.join() === "incident_correction,data_repair,owner_decision",
   "closed reason list exact");
for (const r of L.REASONS) ok(!rules || rules.includes("'" + r + "'"), "reason in rules: " + r);
ok(L.FRESH_AUTH_MS === 300000, "fresh auth window = 5 min (rules)");
ok(L.PERMIT_TTL_MS > 0 && L.PERMIT_TTL_MS <= 3600000, "permit TTL within rules 1h cap");

const good = { scope: "meta_config_currentWeek", fromWeek: 8, toWeek: 7, reasonCode: "incident_correction" };
ok(L.validate(good).ok, "regression 8->7 valid");
ok(L.validate({ ...good, toWeek: 11 }).ok, "jump 8->11 valid");
ok(L.validate({ ...good, toWeek: 8 }).code === "naf/not-a-correction", "same week rejected");
ok(L.validate({ ...good, toWeek: 9 }).code === "naf/not-a-correction", "+1 rejected (normal path)");
ok(L.validate({ ...good, scope: "published_meta_current_publishedWeek" }).code === "naf/bad-scope",
   "third rules scope NOT exposed in client");
ok(L.validate({ ...good, scope: "__proto__" }).code === "naf/bad-scope", "proto scope rejected");
ok(L.validate({ ...good, reasonCode: "because" }).code === "naf/bad-reason", "free reason rejected");
ok(L.validate({ ...good, fromWeek: 0 }).code === "naf/bad-from", "from 0 rejected");
ok(L.validate({ ...good, toWeek: 7.5 }).code === "naf/bad-to", "fractional to rejected");
ok(L.validate({ ...good, toWeek: "7" }).code === "naf/bad-to", "string to rejected");
ok(L.validate(null).ok === false, "null input rejected");

const permit = L.buildPermit(L.validate(good).value, "SERVER_TS", "EXP_TS");
ok(Object.keys(permit).sort().join() ===
   "actor,createdAt,expiresAt,fromWeek,reasonCode,scope,status,toWeek",
   "permit fields exactly the rules hasOnly set");
ok(permit.status === "unused" && permit.actor === "COL1" &&
   permit.createdAt === "SERVER_TS" && permit.expiresAt === "EXP_TS",
   "permit status/actor/timestamps");

const plan = L.planExecution(L.validate(good).value, "PID123", "CONSUMED_TS");
ok(plan.length === 2, "execution plan = 2 batch ops");
ok(plan[0].path === "meta/config" && plan[0].fields.currentWeek === 7 &&
   plan[0].fields.weekCorrectionPermit === "PID123" &&
   Object.keys(plan[0].fields).length === 2, "target op: week + link only");
ok(plan[1].path === "week_correction_permits/PID123" &&
   plan[1].fields.status === "used" && plan[1].fields.consumedAt === "CONSUMED_TS" &&
   Object.keys(plan[1].fields).length === 2, "permit op: used + consumedAt only");
const plan2 = L.planExecution(
  L.validate({ scope: "published_meta_current_weekNumber", fromWeek: 8, toWeek: 7, reasonCode: "owner_decision" }).value,
  "PID9", "TS");
ok(plan2[0].path === "published_meta/current" && plan2[0].fields.weekNumber === 7,
   "published target op");

const now = 1_700_000_000_000;
ok(L.isFreshAuth(now - 299999, now), "auth 4:59.999 fresh");
ok(L.isFreshAuth(now - 300000, now), "auth exactly 5:00 fresh (rules <=)");
ok(!L.isFreshAuth(now - 300001, now), "auth 5:00.001 stale");
ok(!L.isFreshAuth(now + 120000, now), "auth far future rejected");
ok(!L.isFreshAuth(NaN, now), "auth NaN rejected");

/* ---- static wiring ---- */
const btn = html.match(/<button[^>]*id="drawerWeekPermitBtn"[^>]*>/);
ok(!!btn, "drawer button present");
ok(btn && btn[0].includes('data-col-only="1"') && btn[0].includes('data-group="danger"') &&
   btn[0].includes("hidden"), "button danger + data-col-only + hidden initially");
ok(html.includes('weekPermitBtn.classList.toggle("hidden", !isCol1)'),
   "renderRoleUI gates button to COL1");
ok(html.includes('document.querySelectorAll("#drawer [data-col-only]")'),
   "syncDrawerItems gates data-col-only (existing)");
ok(html.includes('if (role() !== "COL1") return;'), "panel open COL1-gated");
ok(html.includes("reauthenticateWithCredential") && html.includes("EmailAuthProvider.credential"),
   "real reauthentication (fresh auth_time)");
ok(html.includes('EMAIL_TO_ROLE[user.email || ""] !== "COL1"'), "reauthFresh COL1 only");
ok((html.match(/type="password" autocomplete="off"/g) || []).length >= 2,
   "masked code fields, autocomplete off");
const panel = html.slice(html.indexOf('<script id="week-permit-js">'),
                         html.indexOf("</script>", html.indexOf('<script id="week-permit-js">')));
ok(!/localStorage|sessionStorage|console\./.test(panel),
   "panel never stores/logs (code included)");
ok(panel.includes('inp.value = ""'), "code field cleared on take/close");
ok(panel.includes("wcpConfirm1") && panel.includes("wcpConfirm2"), "double confirmation");
ok(panel.includes("__nafAppDirty"), "dirty-save guard before correction");
ok(panel.includes("location.reload()"), "reload after correction (stale session cannot rewrite)");

const bridge = html.slice(html.indexOf("window.__nafWeekPermit ="),
                          html.indexOf("window.__lastPushWroteChanges = false;", html.indexOf("window.__nafWeekPermit =")));
ok(bridge.includes('doc(collection(db, "week_correction_permits"))'), "permit created separately first");
ok(bridge.includes("serverTimestamp()") && bridge.includes("Timestamp.fromMillis"),
   "createdAt server time + bounded expiry");
ok(bridge.includes("writeBatch(db)") && bridge.includes("await batch.commit()"),
   "single batch commit awaited");
ok(bridge.includes("getDocFromServer"), "server reads (never cache) for verify");
ok(bridge.includes("naf/current-mismatch") && bridge.includes("naf/permit-used") &&
   bridge.includes("naf/permit-expired") && bridge.includes("naf/committed-unverified"),
   "explicit coded refusals");
ok(bridge.includes("deleteField()") && bridge.includes("clearLink"),
   "link field cleared in later separate update");
ok(!/console\./.test(bridge), "bridge logs nothing");
ok(bridge.indexOf("createPermit") < bridge.indexOf("executePermit"),
   "create precedes execute in bridge");
ok(sw.includes('const CACHE = "glendale-naf-official-week7incomplete-20261220"'), "SW cache bumped");
ok((html.match(/sw\.js\?v=20261220-weekpermit/g) || []).length === 2,
   "both SW registrations bumped");

console.log(`week-permit: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
