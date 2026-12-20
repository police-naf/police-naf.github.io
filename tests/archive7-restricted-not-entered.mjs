import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
let pass=0,fail=0; const ok=(c,n)=>{if(c)pass++;else{fail++;console.log("FAIL:",n);}};
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
const block=html.slice(html.indexOf("// ARCHIVE_FILL_START"),html.indexOf("// ARCHIVE_FILL_END"));
const {mergeArchiveFill,archiveFillCounts,archiveFillCanon,archiveFillCore,archiveTeamConflicts,archiveTeamBoxBreakdown}=new Function(block+";return{mergeArchiveFill,archiveFillCounts,archiveFillCanon,archiveFillCore,archiveTeamConflicts,archiveTeamBoxBreakdown};")();
const hash=(e,s)=>createHash("sha256").update(archiveFillCanon(archiveFillCore(e,s))).digest("hex").slice(0,12);
const sup=(id,filled)=>({id,name:"S"+id,rank:"R",team:"FBI",periods:Array(12).fill(filled?"✓":""),dailyReports:filled?6:0,taskPerf:filled?5:0,weeklyReport:"منجز"});
const box=(v,op)=>({discipline:v,interaction:v,tasks:v,opinion1:op||"",opinion2:""});
const T=["FBI","SOF","SWAT","FTO","PPU","MEDIA"];
const officers=(n)=>({FBI:Array.from({length:n},(_,i)=>({id:"o"+i,name:"O"+i,attendance:{sat:{a:"✓"}},meeting:"✓"}))});
const base=(teams,filledSup,off)=>({id:"week_7",weekNumber:7,schedule:[],officerMeetingDays:{},
 supervisors:Array.from({length:filledSup?28:27},(_,i)=>sup(i+1,filledSup)),officers:off?officers(10):{},teamEvaluations:teams,
 incompleteNotice:{by:"COL1",missing:"COL2_TEAM_EVAL"}});
const scopedOpts={sections:["supervisors","officers"],keepSections:["teams"]};
// Live-plausible A: archive NOT fuller. Archive col+col2 filled (12), CMA empty;
// published col+CMA1+CMA2 filled (18), col2 zeroed. Conflicts: col x6 differ.
// Old gate 12>18 false -> blocked. New gate: conflicts>0 -> scoped preview.
const archA=base(Object.fromEntries(T.map(t=>[t,{col:box(80),col2:box(90),advisors:{CMA1:box(0),CMA2:box(0)},generalNote:""}])),false,false);
const pubA=base(Object.fromEntries(T.map(t=>[t,{col:box(60),col2:box(0),advisors:{CMA1:box(50),CMA2:box(50)},generalNote:""}])),true,true);
const bdA=archiveTeamBoxBreakdown(archA), bdP=archiveTeamBoxBreakdown(pubA);
ok(bdA.filled===12&&bdA.col===6&&bdA.col2===6&&bdA.CMA1===0&&bdA.empty===12&&bdA.total===24,"A breakdown archive 12 (col6 col2 6)");
ok(bdP.filled===18&&bdP.col2===0&&bdP.CMA1===6,"A breakdown published 18 (col2 0)");
ok(!(bdA.filled>bdP.filled),"A old fuller-gate would block (reproduces live stop)");
ok(archiveTeamConflicts(archA,pubA).keptConflicts.length===6,"A 6 team conflicts");
ok(archiveTeamConflicts(archA,pubA).unmergedFilled.length===12,"A 12 published CMA boxes unmerged, declared");
const rA=mergeArchiveFill(archA,pubA,scopedOpts);
ok(rA.conflicts.length===0&&rA.keptConflicts.length===6,"A scoped enters, no blocking conflicts");
ok(archiveFillCounts(rA.merged).supRows===28&&archiveFillCounts(rA.merged).offRows===10,"A sup/off filled");
ok(rA.filledBoxes.length===12&&archiveTeamBoxBreakdown(rA.merged).CMA1===6,"A empty CMA boxes filled from published");
ok(rA.merged.teamEvaluations.FBI.col.discipline===80&&rA.merged.teamEvaluations.FBI.col2.discipline===90,"A filled archive boxes preserved");
// Live-plausible B: equal boxes 18=18 with 11 conflicts (col x6 + CMA1 x5 differ,
// archive col2 filled but CMA2 empty; published col2 zeroed, CMA2 filled).
const archB=base(Object.fromEntries(T.map(t=>[t,{col:box(80),col2:box(90),advisors:{CMA1:box(70),CMA2:box(0)},generalNote:""}])),false,false);
const pubB=base(Object.fromEntries(T.map((t,i)=>[t,{col:box(60),col2:box(0),advisors:{CMA1:box(i<5?50:70),CMA2:box(50)},generalNote:""}])),true,true);
ok(archiveTeamBoxBreakdown(archB).filled===18&&archiveTeamBoxBreakdown(pubB).filled===18,"B equal 18=18, old gate blocks");
ok(archiveTeamConflicts(archB,pubB).keptConflicts.length===11,"B exactly 11 conflicts like live");
const rB=mergeArchiveFill(archB,pubB,scopedOpts);
ok(rB.conflicts.length===0&&rB.keptConflicts.length===11&&archiveFillCounts(rB.merged).offRows===10,"B scoped fills sup/off, 11 kept");
// Live-plausible C: published COL2 numeric-zeroed but opinion text remains ->
// counted filled, published 24 > archive 18; conflicts include col2 x6.
const archC=base(Object.fromEntries(T.map(t=>[t,{col:box(80),col2:box(90),advisors:{CMA1:box(70),CMA2:box(0)},generalNote:""}])),false,false);
const pubC=base(Object.fromEntries(T.map(t=>[t,{col:box(80),col2:box(0,"رأي"),advisors:{CMA1:box(70),CMA2:box(50)},generalNote:""}])),true,true);
ok(archiveTeamBoxBreakdown(pubC).col2===6&&archiveTeamBoxBreakdown(pubC).filled===24,"C zeroed-with-opinion counts filled (24)");
ok(archiveTeamConflicts(archC,pubC).keptConflicts.length===6,"C col2 conflicts x6");
ok(mergeArchiveFill(archC,pubC,scopedOpts).conflicts.length===0,"C scoped enters");
// Breakdown totals agree with archiveFillCounts
ok(archiveFillCounts(pubC).teamBoxes===archiveTeamBoxBreakdown(pubC).filled,"breakdown agrees with counts");
// Wiring: diagnostic strip shows counts + condition, no fuller assumption
const f=html.slice(html.indexOf("function archivePublishedWeekInner(attempt)"),html.indexOf("function zeroCockpitNoArchive()"));
ok(f.includes("صناديق فرق ممتلئة: أرشيف"),"diag strip shows archive/published box counts");
ok(f.includes("وضع مقيّد ملء فارغ فقط:"),"diag strip shows scoped condition result");
ok(f.includes("_teamCmp.keptConflicts.length > 0"),"scoped gate = team conflicts exist");
ok(!f.includes("const _scoped = _archTeamBoxes > _pubTeamBoxes"),"old fuller gate removed");
ok(f.includes("الأرشيف ليس أكمل عددياً"),"preview warns when archive not fuller");
ok(f.indexOf("صناديق فرق ممتلئة")<f.indexOf("if (fill.conflicts.length)"),"counts diag emitted before any conflict stop");
ok(html.includes("[archivefill6]"),"diag marker bumped (stale tab exposed)");
ok(sw.includes("archivefill6-20261220"),"sw cache bumped");
console.log(`archive7-restricted-not-entered: ${pass} passed, ${fail} failed`); process.exit(fail?1:0);
