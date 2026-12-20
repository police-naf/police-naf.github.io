import { readFileSync } from "node:fs";
import vm from "node:vm";
let pass=0,fail=0; const ok=(c,n)=>{if(c)pass++;else{fail++;console.log("FAIL:",n);}};
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");

// --- static wiring: drawer button is the new flow, not an old function
ok(html.includes('id="drawerArchivePublishedBtn"'),"drawer button exists");
ok(html.includes('archiveDiag("ضُغط زر أرشفة الأسبوع المنشور")'),"click leaves visible diagnostic");
ok(html.includes('requireReAuth("أرشفة الأسبوع المنشور", () => archivePublishedWeek(), { fresh: true })'),"button calls archivePublishedWeek via fresh reauth");
ok((html.match(/drawerArchivePublishedBtn/g)||[]).length===3,"one button, one listener, one drawer-sync ref + one listener (no duplicate old handler)");
// same-uid reauth must not reset readiness/listeners
ok(html.includes("user.uid === lastAuthUid && signedIn"),"same-uid reauth guard present");
ok(html.includes("let lastAuthUid"),"lastAuthUid tracked");
ok(sw.includes("archivefill6-20261220"),"sw cache bumped (stale tab gets new code)");

// --- DOM simulation of the whole button flow with a fake DOM
function fakeEl(){return{children:[],style:{},id:"",textContent:"",classList:{add(){},remove(){}},setAttribute(){},appendChild(c){this.children.push(c);return c;},addEventListener(t,f){(this._l??={})[t]=f;},remove(){this.removed=true;}};}
const registry={};
const document={body:fakeEl(),getElementById(id){return registry[id]||null;},createElement(){return fakeEl();}};
document.body.appendChild=(el)=>{registry[el.id]=el;el.children.forEach(c=>{if(c.id)registry[c.id]=c;});return el;};
// extract diag + alert + week wrapper/inner segment
const seg=html.slice(html.indexOf("let archivePublishedWaitUntil"),html.indexOf("function zeroCockpitNoArchive()"));
let confirmShown=null, toastShown=[];
const ctx={
  document, console, setTimeout:(f)=>0, Date, JSON, Number, Object, Array, Promise,
  logAudit(){}, showToast(m){toastShown.push(m);},
  openConfirm(t,txt,cb){confirmShown={t,txt,cb};},
  currentRole:"COL1", isFrozen:()=>false,
  window:{__nafCloudReady:false,__nafSyncAlert:null,__nafCloud:{publishedOfficers:()=>({FBI:[{id:1}]}),pushDiff:async()=>true}},
  hasPublishedResults:()=>true,
  publishedSnapshot:{weekNumber:7,supervisors:[{id:1,periods:["x"]}],teamEvaluations:{FBI:{COL1:{a:1}}},officers:{FBI:[{id:1}]},incompleteNotice:null},
  appState:{currentWeek:8,deletedArchiveIds:[]},
  getUserLocalTimeMeta:()=>({iso:"2026-12-20",formatted:"x",timezone:"Africa/Algiers"}),
  algiersParts:()=>({year:2026,month:12,day:20,weekday:0}), getSyncedTimeMs:()=>Date.now(),
  loadWeeklyArchive:()=>[{id:"week_7",weekNumber:7,supervisors:[],teamEvaluations:{},officers:{},schedule:[],incompleteNotice:{code:"x"}}],
  normalizeIncompleteNotice:(x)=>x||null,
  teamEvaluationsHaveData:()=>true,
  mergeArchiveFill:(same,entry)=>({merged:{...same,supervisors:entry.supervisors,officers:entry.officers},conflicts:[],changes:2,keptConflicts:[],unmergedFilled:[],filledBoxes:[]}),
  archiveFillCounts:(e)=>({supRows:(e.supervisors||[]).length,supCells:1,offRows:Object.keys(e.officers||{}).length,offCells:1,teamBoxes:1,teamTotal:6}),
  archiveFillCanon:(x)=>JSON.stringify(x), archiveFillCore:(x)=>x,
  archiveTeamBoxBreakdown:()=>({col:0,col2:0,CMA1:0,CMA2:0,filled:0,empty:0,total:0}),
  archiveTeamConflicts:()=>({keptConflicts:[],unmergedFilled:[],filledBoxes:[]}),
  sha256Hex:async()=>"abcdef0123456789",
  saveWeeklyArchiveList:()=>true, autoBackup:()=>true, renderAll(){},
};
vm.createContext(ctx);
vm.runInContext(seg+";this.__run=archivePublishedWeek;this.__diag=archiveDiag;this.__steps=archiveDiagSteps;",ctx);
// step 1: click diagnostic visible
ctx.__diag("ضُغط زر أرشفة الأسبوع المنشور");
ok(!!registry.archiveDiagBar,"diagnostic banner created in DOM");
ok(registry.archiveDiagText.textContent.includes("ضُغط زر"),"banner shows click step");
// step 2: sync not ready -> waiting diagnostic, no silent death, no confirm yet
ctx.__run(0);
ok(ctx.__steps.some(s=>s.includes("بانتظار اكتمال المزامنة")),"waiting-for-sync step visible");
ok(!confirmShown,"no preview before sync (correct)");
// step 3: sync completes -> preview confirm with counts
ctx.window.__nafCloudReady=true;
ctx.__run(0);
await new Promise(r=>setTimeout(r,10));
ok(ctx.__steps.some(s=>s.includes("المزامنة مكتملة")),"sync-complete step visible");
ok(ctx.__steps.some(s=>s.includes("تجهيز معاينة")),"preview-prep step visible");
ok(!!confirmShown&&confirmShown.txt.includes("سيُملأ الناقص"),"preview modal shown with fill counts");
// step 4: refusal path is visible too
confirmShown=null; ctx.currentRole="COL2"; ctx.__run(0);
ok(!!confirmShown&&confirmShown.t.includes("توقف"),"role refusal is persistent modal");
ok(ctx.__steps.some(s=>s.includes("توقف")),"refusal recorded in diagnostic");
ok(html.includes("if (reauthOk) reauthPendingFresh = false;"),"failed reauth keeps fresh path for retry");
ok(html.includes("تشخيص أرشفة المنشور [archivefill6]"),"diag carries build marker (stale tab exposed)");
console.log(`archive7-still-silent: ${pass} passed, ${fail} failed`); process.exit(fail?1:0);
