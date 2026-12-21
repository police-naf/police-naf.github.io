/* Cleanup + root-fix regression (committee 2026-12-20).
   Local synthetic fixtures only: no network, no production, no real
   data, no codes. Run: node tests/cleanup-rootfix.mjs */
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; } else { fail++; console.log("FAIL:", name); } };
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

/* ---- zero remnants of the removed incident buttons/panel/strip ---- */
const gone = [
  "drawer" + "WeekPermitBtn", "drawer" + "IncompleteBtn",
  "drawer" + "ZeroCockpitBtn", "drawer" + "ArchivePublishedBtn",
  "drawer" + "IncompleteLabel", "wcp" + "Panel", "wcp" + "Overlay",
  "__naf" + "WeekPermit", "archive" + "Diag", "archive" + "fill",
  "zeroCockpit" + "NoArchive", "toggle" + "IncompleteNotice",
  "archive" + "PublishedWeek", "week-" + "permit", "week" + "permit",
  "weekCorrection" + "Permit", "week_correction" + "_permits",
  "mergeArchive" + "Fill", "ARCHIVE_" + "FILL",
];
const testFiles = readdirSync(new URL(".", import.meta.url))
  .filter((f) => f.endsWith(".mjs") && f !== "cleanup-rootfix.mjs")
  .map((f) => readFileSync(new URL("./" + f, import.meta.url), "utf8")).join("\n");
for (const id of gone) {
  ok(!html.includes(id) && !sw.includes(id) && !testFiles.includes(id), "zero remnant: " + id);
}
ok(sw.includes('const CACHE = "glendale-naf-official-iphone-static-v3-20261221"'), "sw cache bumped, no incident tag");
ok(html.includes("sw.js?v=20261221-iphone-static-v3"), "sw registration tag bumped");

/* ---- kept: server-side protection + notice as displayed data ---- */
ok(html.includes('id="incompleteNoticeBanner"'), "incomplete notice banner kept (display)");
ok(html.includes("function normalizeIncompleteNotice"), "notice normalizer kept");
ok(html.includes("incompleteNoticeNow() ? \" — ناقص — بلا تقييم فرق COL2\""), "publish badge notice suffix kept");
ok(html.includes("officers: groupOfficers(store.pubOfficers)"), "assemble carries published officers");
ok(html.includes("publishedOfficers(week)"), "publishedOfficers accessor kept");
ok(html.includes("nextWeek < prevWeek"), "client week monotonic guard kept");

/* ---- pure core extraction ---- */
const start = html.indexOf("// ROOTFIX_PURE_START");
const end = html.indexOf("// ROOTFIX_PURE_END");
ok(start > 0 && end > start, "pure block markers present");
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(html.slice(start, end) +
  "\nthis.__m = mergeArchiveSections; this.__g = zeroOverwriteGuard;" +
  " this.__a = assertCompleteForWrite; this.__c = archiveSectionCounts;", ctx);
const merge = ctx.__m, guard = ctx.__g, gate = ctx.__a, counts = ctx.__c;
ok([merge, guard, gate, counts].every((f) => typeof f === "function"), "pure functions extracted");

const sup = (id, filled) => ({ id, name: "S" + id, rank: "", team: "[FBI]",
  periods: filled ? ["✓", "✓"] : ["", ""], dailyReports: filled ? 3 : 0,
  taskPerf: filled ? 4 : 0, weeklyReport: "منجز" });
const box = (v) => ({ discipline: v, interaction: v, tasks: v, opinion1: "", opinion2: "", included: true });
const team = (col, col2) => ({ col: box(col), col2: box(col2),
  advisors: { CMA1: box(0), CMA2: box(0) }, generalNote: "" });
const officer = (id, filled) => ({ id, name: "O" + id,
  attendance: { sat: { a: filled ? "✓" : "" } }, meeting: filled ? "✓" : "" });

/* merge: empty archive sections fill, filled archive values stay */
const arch = { id: "week_9", weekNumber: 9,
  supervisors: [sup(1, false), sup(2, false)], officers: {},
  teamEvaluations: { "[FBI]": team(50, 60) },
  incompleteNotice: { by: "COL1", missing: "COL2_TEAM_EVAL" }, schedule: [{ id: "x" }] };
const cand = { id: "week_9", weekNumber: 9,
  supervisors: [sup(1, true), sup(2, true)],
  officers: { FBI: [officer("o1", true), officer("o2", true)] },
  teamEvaluations: { "[FBI]": team(50, 0) },
  incompleteNotice: null, schedule: [] };
const r1 = merge(arch, cand);
ok(counts(r1.merged).supCells > 0, "merge fills empty supervision");
ok(counts(r1.merged).offRows === 2 && counts(r1.merged).offCells > 0, "merge fills officers from candidate");
ok(r1.merged.teamEvaluations["[FBI]"].col2.discipline === 60, "filled archive team box never overwritten by empty candidate");
ok(!!r1.merged.incompleteNotice, "notice preserved through merge");
ok(r1.merged.schedule.length === 1, "schedule untouched by merge");

/* merge: filled-vs-filled conflict keeps archive, counted, no values */
const cand2 = JSON.parse(JSON.stringify(cand));
cand2.teamEvaluations["[FBI]"].col2 = box(61);
const r2 = merge(arch, cand2);
ok(r2.merged.teamEvaluations["[FBI]"].col2.discipline === 60, "conflict keeps archive value");
ok(r2.conflicts.length + r2.keptConflicts.length >= 1, "conflict counted");
ok(!JSON.stringify(r2.conflicts).includes("61"), "conflict keys carry no values");

/* merge: empty archive box fills from candidate */
const arch3 = JSON.parse(JSON.stringify(arch));
arch3.teamEvaluations["[FBI]"].col = box(0);
const r3 = merge(arch3, cand);
ok(r3.merged.teamEvaluations["[FBI]"].col.discipline === 50, "empty archive box fills");

/* ---- zero-overwrite guard ---- */
const state = (week, col2v) => ({ state: { currentWeek: week,
  supervisors: [sup(1, true)], officers: { FBI: [officer("o1", true)] },
  teamEvaluations: { "[FBI]": team(50, col2v) } } });
ok(guard(state(9, 60), state(9, 60), {}).ok, "guard: unchanged passes");
const wiped = state(9, 0);
ok(!guard(state(9, 60), wiped, {}).ok, "guard: mass zero of a box refused");
const cleared = state(9, 60);
cleared.state.teamEvaluations["[FBI]"].col2.discipline = 0;
ok(!guard(state(9, 60), cleared, {}).ok, "guard: unmarked single clear refused");
ok(guard(state(9, 60), cleared,
  { explicitClears: ["teams:[FBI].col2.discipline"] }).ok,
  "guard: explicit single-cell clear passes");
ok(guard(state(9, 60), wiped, { bulkIntent: true }).ok, "guard: confirmed bulk passes");
ok(!guard(state(9, 60), state(10, 60), {}).ok, "guard: routine week +1 refused");
ok(!guard(state(9, 60), state(12, 60), {}).ok, "guard: week jump refused");
ok(!guard(state(9, 60), state(8, 60), {}).ok, "guard: week regression refused");
const manyDeleted = state(9, 60);
manyDeleted.state.supervisors = [];
manyDeleted.state.officers = { FBI: [] };
const prevMany = state(9, 60);
prevMany.state.supervisors = [sup(1, true), sup(2, true), sup(3, true)];
prevMany.state.officers = { FBI: [officer("o1", true), officer("o2", true)] };
ok(!guard(prevMany, manyDeleted, {}).ok, "guard: mass deletions refused");
const pubPrev = { ...state(9, 60), published: { weekNumber: 9, supervisors: [sup(1, true)],
  officers: { FBI: [officer("o1", true)] }, teamEvaluations: { "[FBI]": team(50, 60) } }, archive: [] };
const pubNext = JSON.parse(JSON.stringify(pubPrev));
pubNext.published.teamEvaluations["[FBI]"].col2 = box(0);
ok(!guard(pubPrev, pubNext, { comparePublishedArchive: true }).ok,
  "guard: same-week published zero refused for COL1");
const pubNextWeek = JSON.parse(JSON.stringify(pubNext));
pubNextWeek.published.weekNumber = 10;
ok(guard(pubPrev, pubNextWeek, { comparePublishedArchive: true }).ok,
  "guard: new published week may start emptier");

/* ---- completeness gate ---- */
const sec = (over) => ({ serverConfirmed: true, fromCache: false, hasPendingWrites: false, soft: false, ...over });
ok(gate({ cloudReady: true, syncAlertActive: false,
  sectionState: { complete: true, sections: { config: sec(), officers: sec() } } }).ok,
  "gate: server-confirmed passes");
ok(!gate({ cloudReady: undefined, syncAlertActive: false,
  sectionState: { complete: true, sections: { config: sec() } } }).ok,
  "gate: undefined readiness refused");
ok(!gate({ cloudReady: true, syncAlertActive: false,
  sectionState: { complete: true, sections: { config: sec({ serverConfirmed: false, fromCache: true }) } } }).ok,
  "gate: cache-only section refused");
ok(!gate({ cloudReady: true, syncAlertActive: false,
  sectionState: { complete: true, sections: { config: sec({ hasPendingWrites: true }) } } }).ok,
  "gate: pending writes refused");
ok(!gate({ cloudReady: true, syncAlertActive: true,
  sectionState: { complete: true, sections: { config: sec() } } }).ok,
  "gate: sync alert refused");
ok(!gate({ cloudReady: true, syncAlertActive: false, sectionState: null }).ok,
  "gate: missing section state refused");
ok(gate({ cloudReady: true, syncAlertActive: false,
  sectionState: { complete: true, sections: { config: sec(),
    pubTeamsPublic: sec({ serverConfirmed: false, fromCache: true, soft: true }) } } }).ok,
  "gate: soft mirror sections do not block");

/* ---- wiring in the natural paths ---- */
const seg = (from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)));
ok(seg("async function savePublishedSnapshot", "function hidePublishedResults")
  .includes("waitCompleteForWrite"), "publish gated");
ok(seg("async function savePublishedSchedule", "async function savePublishedSnapshot")
  .includes("waitCompleteForWrite"), "schedule publish gated");
const roll = seg("async function manualWeeklyRollover", "function renderWeekSelector");
ok(roll.includes("waitCompleteForWrite"), "rollover gated");
ok(roll.includes('requireReAuth("تصفير وبدء أسبوع جديد"'), "rollover re-auth");
ok(roll.includes("archiveSectionCounts"), "rollover confirm shows counts");
ok(roll.includes("archiveCurrentResults(true)"), "rollover archives first");
ok(roll.includes("_preRolloverState"), "rollover restores local state on unconfirmed push");
ok(!roll.includes("maxW"), "rollover is exactly +1, no max jump");
const addBtn = seg('getElementById("addNextWeekBtn")', 'getElementById("addSupervisorBtn")');
ok(addBtn.includes("manualWeeklyRollover()"), "add-next-week routes to confirmed rollover");
ok(!addBtn.includes("currentWeek ="), "add-next-week never moves week directly");
const archFn = seg("function archiveCurrentResults", "function deleteArchiveEntry");
ok(archFn.includes("mergeArchiveSections(sameWeek, candidate)"), "archive path merge-fills");
ok(archFn.includes("publishedOfficers(weekNum)"), "archive officers from published source");
ok(!archFn.includes("keepMoreComplete"), "archive path has no scalar-score discard");
ok((html.match(/waitCompleteForWrite\(8000\)/g) || []).length >= 5,
  "gate wired: publish, schedule, rollover x2, manual archive x2");
ok(html.includes("sectionState() {"), "cloud exposes sectionState");
ok(html.includes("noteSectionMeta(name, snap, false)"), "listener metadata tracked");
ok(html.includes("zero-overwrite: refused"), "push layer refuses zero-overwrite loudly");
ok(html.includes("__explicitClears: freshExplicitClears()"), "explicit clears travel with payload");
ok((html.match(/markExplicitClear\(/g) || []).length >= 5, "editor clear paths mark explicit clears");

console.log(`cleanup-rootfix: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
