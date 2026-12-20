import { readFileSync } from "node:fs";
let pass=0,fail=0; const ok=(c,n)=>{if(c)pass++;else{fail++;console.log("FAIL:",n);}};
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
const block=html.slice(html.indexOf("// ARCHIVE_FILL_START"),html.indexOf("// ARCHIVE_FILL_END"));
const {mergeArchiveFill,archiveFillCounts,archiveTeamConflicts,archiveTeamBoxBreakdown,archiveFilledBoxesPreserved}=new Function(block+";return{mergeArchiveFill,archiveFillCounts,archiveTeamConflicts,archiveTeamBoxBreakdown,archiveFilledBoxesPreserved};")();
const sup=(id)=>({id,name:"S"+id,rank:"R",team:"FBI",periods:Array(12).fill("✓"),dailyReports:6,taskPerf:5,weeklyReport:"منجز"});
const box=(v,op)=>({discipline:v,interaction:v,tasks:v,opinion1:op||"",opinion2:""});
const T=["FBI","SOF","SWAT","FTO","PPU","MEDIA"];
const officers={FBI:Array.from({length:10},(_,i)=>({id:"o"+i,name:"O"+i,attendance:{sat:{a:"✓"}},meeting:"✓"}))};
// Live composition after PR #15: supervision+officers already filled in
// archive; archive COL1 boxes empty (owner video: COL1 zero/gone), COL2+CMA
// filled; published COL1 filled, COL2 zeroed, CMA differs -> 11 conflicts
// (CMA1 x5 + CMA2 x6). Scoped mode must fill ONLY the 6 empty COL1 boxes.
const archTeams=Object.fromEntries(T.map(t=>[t,{col:box(0),col2:box(90),advisors:{CMA1:box(70),CMA2:box(70)},generalNote:"",__publicAgg:{overallScore:1}}]));
const pubTeams=Object.fromEntries(T.map((t,i)=>[t,{col:box(60),col2:box(0),advisors:{CMA1:box(i<5?50:70),CMA2:box(50)},generalNote:""}]));
const base=(teams)=>({id:"week_7",weekNumber:7,schedule:[{id:"keep"}],officerMeetingDays:{},
 supervisors:Array.from({length:28},(_,i)=>sup(i+1)),officers:JSON.parse(JSON.stringify(officers)),teamEvaluations:teams,
 incompleteNotice:{by:"COL1",missing:"COL2_TEAM_EVAL"}});
const arch=base(archTeams), pub=base(pubTeams);
const scoped={sections:["supervisors","officers"],keepSections:["teams"]};
ok(archiveTeamConflicts(arch,pub).keptConflicts.length===11,"exactly 11 kept conflicts like live");
ok(archiveTeamBoxBreakdown(arch).col===0&&archiveTeamBoxBreakdown(pub).col===6,"archive COL1 0/6, published 6/6");
const r=mergeArchiveFill(arch,pub,scoped);
ok(r.conflicts.length===0&&r.keptConflicts.length===11,"scoped: no blocking, 11 kept");
ok(r.filledBoxes.length===6&&r.filledBoxes.every(k=>k.endsWith(".col")),"only 6 empty COL1 boxes filled");
const bdB=archiveTeamBoxBreakdown(arch),bdA=archiveTeamBoxBreakdown(r.merged);
ok(bdB.col===0&&bdA.col===6&&bdA.col2===bdB.col2&&bdA.CMA1===bdB.CMA1&&bdA.CMA2===bdB.CMA2,"per-evaluator counts: COL1 0->6, others unchanged");
ok(r.changes===6,"changes = 6 filled boxes (sup/off already full)");
ok(archiveFilledBoxesPreserved(arch,r.merged),"every filled archive box preserved");
ok(r.merged.teamEvaluations.FBI.col2.discipline===90&&r.merged.teamEvaluations.FBI.advisors.CMA2.discipline===70,"conflicting filled boxes keep archive values");
ok(!("__publicAgg" in r.merged.teamEvaluations.FBI),"stale __publicAgg dropped on touched team");
ok(r.merged.incompleteNotice&&r.merged.schedule.length===1,"notice + schedule preserved");
// idempotent: second press fills nothing, conflicts still recorded
const r2=mergeArchiveFill(r.merged,pub,scoped);
ok(r2.changes===0&&r2.filledBoxes.length===0&&r2.keptConflicts.length===11,"idempotent with kept conflicts");
// partial box: numeric zero but opinion remains -> NOT empty, never filled over
const archP=base(JSON.parse(JSON.stringify(archTeams))); archP.teamEvaluations.FBI.col=box(0,"رأي باقٍ");
const rP=mergeArchiveFill(archP,pub,scoped);
ok(rP.filledBoxes.length===5&&rP.merged.teamEvaluations.FBI.col.opinion1==="رأي باقٍ","zero+opinion box not filled over");
// untouched team keeps __publicAgg byte-identical
const archU=base(JSON.parse(JSON.stringify(archTeams))); archU.teamEvaluations.MEDIA.col=box(60);
const rU=mergeArchiveFill(archU,pub,scoped);
ok(rU.merged.teamEvaluations.MEDIA.__publicAgg&&rU.filledBoxes.length===5,"untouched team keeps __publicAgg");
// empty generalNote fills; filled note conflict kept
const pubN=base(JSON.parse(JSON.stringify(pubTeams))); pubN.teamEvaluations.FBI.generalNote="ملاحظة";
const rN=mergeArchiveFill(arch,pubN,scoped);
ok(rN.merged.teamEvaluations.FBI.generalNote==="ملاحظة"&&rN.filledBoxes.includes("teams:FBI.generalNote"),"empty generalNote filled");
// team absent from archive fills whole, agg stripped
const archM=base(JSON.parse(JSON.stringify(archTeams))); delete archM.teamEvaluations.MEDIA;
const rM=mergeArchiveFill(archM,pub,scoped);
ok(!!rM.merged.teamEvaluations.MEDIA&&rM.filledBoxes.filter(k=>k.startsWith("teams:MEDIA.")).length===3,"absent team filled (col+CMA1+CMA2)");
// empty vs empty: nothing fills, no crash
const archE=base(Object.fromEntries(T.map(t=>[t,{col:box(0),col2:box(0),advisors:{CMA1:box(0),CMA2:box(0)},generalNote:""}])));
const rE=mergeArchiveFill(archE,archE,scoped);
ok(rE.changes===0&&rE.filledBoxes.length===0,"empty/empty no fill");
// guard catches a tampered filled box
const tampered=JSON.parse(JSON.stringify(r.merged)); tampered.teamEvaluations.FBI.col2.discipline=1;
ok(!archiveFilledBoxesPreserved(arch,tampered),"preserved-guard catches tampered filled box");
// wiring
const f=html.slice(html.indexOf("function archivePublishedWeekInner(attempt)"),html.indexOf("function zeroCockpitNoArchive()"));
ok(f.includes("صناديق ممتلئة لكل مقيّم قبل←بعد"),"preview per-evaluator before/after counts");
ok(f.includes("وستُملأ صناديق فارغة فقط من المنشور"),"preview declares empty-only fill keys");
ok(f.includes("archiveFilledBoxesPreserved(same, fill.merged)"),"filled-preserved guard before preview");
ok(f.includes("teamsFilledEmpty="),"audit filled count only");
ok(html.includes("[archivefill6]"),"diag marker bumped (stale tab exposed)");
ok(sw.includes("archivefill6-20261220"),"sw cache bumped");
console.log(`archive7-col1-empty: ${pass} passed, ${fail} failed`); process.exit(fail?1:0);
