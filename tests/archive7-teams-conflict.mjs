import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
let pass=0,fail=0; const ok=(c,n)=>{if(c)pass++;else{fail++;console.log("FAIL:",n);}};
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
const block=html.slice(html.indexOf("// ARCHIVE_FILL_START"),html.indexOf("// ARCHIVE_FILL_END"));
const {mergeArchiveFill,archiveFillCounts,archiveFillCanon,archiveFillCore,archiveTeamConflicts}=new Function(block+";return{mergeArchiveFill,archiveFillCounts,archiveFillCanon,archiveFillCore,archiveTeamConflicts};")();
const hash=(e,s)=>createHash("sha256").update(archiveFillCanon(archiveFillCore(e,s))).digest("hex").slice(0,12);
const sup=(id,filled)=>({id,name:"S"+id,rank:"R",team:"FBI",periods:Array(12).fill(filled?"✓":""),dailyReports:filled?6:0,taskPerf:filled?5:0,weeklyReport:"منجز"});
const box=(v)=>({discipline:v,interaction:v,tasks:v,opinion1:"",opinion2:""});
const T=["FBI","SOF","SWAT","FTO","PPU","MEDIA"];
// archive teams fuller (col2 present) but 11 filled-vs-filled diffs vs published:
// col differs in 6, CMA1 differs in 5; published col2 empty.
const archTeams=Object.fromEntries(T.map(t=>[t,{col:box(80),col2:box(90),advisors:{CMA1:box(70),CMA2:box(70)},generalNote:"",__publicAgg:{x:1}}]));
const pubTeams=Object.fromEntries(T.map((t,i)=>[t,{col:box(60),col2:box(0),advisors:{CMA1:box(i<5?50:70),CMA2:box(70)},generalNote:""}]));
const officers=(n)=>({FBI:Array.from({length:n},(_,i)=>({id:"o"+i,name:"O"+i,attendance:{sat:{a:"✓"}},meeting:"✓"}))});
const arch={id:"week_7",weekNumber:7,savedAtIso:"2026-12-11T00:04:00Z",schedule:[{id:"keep"}],officerMeetingDays:{FBI:"sat"},
 supervisors:Array.from({length:27},(_,i)=>sup(i+1,false)),officers:{},teamEvaluations:archTeams,incompleteNotice:{by:"COL1",missing:"COL2_TEAM_EVAL"}};
const pub={id:"week_7",weekNumber:7,schedule:[],officerMeetingDays:{},
 supervisors:Array.from({length:28},(_,i)=>sup(i+1,true)),officers:officers(10),teamEvaluations:pubTeams,incompleteNotice:{by:"COL1",missing:"COL2_TEAM_EVAL"}};
ok(archiveFillCounts(arch).teamBoxes===24&&archiveFillCounts(pub).teamBoxes===18,"archive teams fuller 24>18");
const cmp=archiveTeamConflicts(arch,pub);
ok(cmp.keptConflicts.length===11,"exactly 11 kept team conflicts");
ok(cmp.unmergedFilled.length===0,"no unmerged filled boxes");
ok(cmp.keptConflicts.every(k=>/^teams:[A-Z]+\.(col|col2|CMA1|CMA2|generalNote)$/.test(k)),"conflict keys carry no values");
// unscoped = old behaviour: blocking
ok(mergeArchiveFill(arch,pub).conflicts.length===11,"unscoped still blocks on 11");
// scoped fill
const r=mergeArchiveFill(arch,pub,{sections:["supervisors","officers"],keepSections:["teams"]});
ok(r.conflicts.length===0,"scoped: no blocking conflicts");
ok(r.keptConflicts.length===11,"scoped: 11 recorded");
const bc=archiveFillCounts(arch),ac=archiveFillCounts(r.merged);
ok(bc.supRows===27&&ac.supRows===28&&ac.supCells>0,"supervision filled 27->28");
ok(bc.offRows===0&&ac.offRows===10,"officers filled 0->10");
ok(hash(arch,"teams")===hash(r.merged,"teams"),"teams fingerprint identical");
ok(JSON.stringify(r.merged.teamEvaluations)===JSON.stringify(arch.teamEvaluations),"teams byte-identical incl __publicAgg");
ok(r.merged.schedule.length===1&&r.merged.savedAtIso===arch.savedAtIso,"schedule/savedAt preserved");
// idempotent, conflicts still recorded, no changes
const r2=mergeArchiveFill(r.merged,pub,{sections:["supervisors","officers"],keepSections:["teams"]});
ok(r2.changes===0&&r2.conflicts.length===0&&r2.keptConflicts.length===11,"idempotent with kept conflicts");
// sup/officer conflicts still block in scoped mode
const archC=JSON.parse(JSON.stringify(arch)); archC.supervisors[0]=sup(1,true); archC.supervisors[0].periods[0]="×";
ok(mergeArchiveFill(archC,pub,{keepSections:["teams"]}).conflicts.length>0,"sup conflict still blocks scoped");
const archO=JSON.parse(JSON.stringify(arch)); archO.officers=officers(1); archO.officers.FBI[0].attendance.sat.a="×";
ok(mergeArchiveFill(archO,pub,{keepSections:["teams"]}).conflicts.length>0,"officer conflict still blocks scoped");
// generalNote conflict recorded, archive note kept
const archG=JSON.parse(JSON.stringify(arch)); archG.teamEvaluations.FBI.generalNote="A";
const pubG=JSON.parse(JSON.stringify(pub)); pubG.teamEvaluations.FBI.generalNote="B";
const rG=mergeArchiveFill(archG,pubG,{keepSections:["teams"]});
ok(rG.keptConflicts.includes("teams:FBI.generalNote")&&rG.merged.teamEvaluations.FBI.generalNote==="A","generalNote kept+recorded");
// wiring
const f=html.slice(html.indexOf("function archivePublishedWeekInner(attempt)"),html.indexOf("function zeroCockpitNoArchive()"));
ok(f.includes("_teamCmp.keptConflicts.length > 0"),"scoped enters on team conflicts, not assumed fullness");
ok(f.includes('keepSections: ["teams"]'),"scoped opts passed");
ok(f.includes("لن يُدمج"),"preview declares unmerged conflicts");
ok(f.includes("teamsKeptConflicts="),"audit count only");
ok(f.includes("الممتلئ محفوظ"),"filled-boxes-preserved guard in preview");
ok(f.includes("تغيّر المنشور أثناء التأكيد"),"published fingerprint rechecked at confirm");
ok(html.includes("[archivefill6]"),"diag build marker bumped");
ok(sw.includes("archivefill6-20261220"),"sw cache bumped");
console.log(`archive7-teams-conflict: ${pass} passed, ${fail} failed`); process.exit(fail?1:0);
