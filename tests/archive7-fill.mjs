import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
let pass=0,fail=0; const ok=(c,n)=>{if(c)pass++;else{fail++;console.log("FAIL:",n);}};
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
const block=html.slice(html.indexOf("// ARCHIVE_FILL_START"),html.indexOf("// ARCHIVE_FILL_END"));
const {mergeArchiveFill,archiveFillCounts,archiveFillCanon,archiveFillCore}=new Function(block+";return{mergeArchiveFill,archiveFillCounts,archiveFillCanon,archiveFillCore};")();
const hash=(e,s)=>createHash("sha256").update(archiveFillCanon(archiveFillCore(e,s))).digest("hex").slice(0,12);
const sup=(id,filled)=>({id,name:"S"+id,rank:"R",team:"FBI",periods:Array(12).fill(filled?"✓":""),dailyReports:filled?6:0,taskPerf:filled?5:0,weeklyReport:"منجز"});
const box=(v)=>({discipline:v,interaction:v,tasks:v,opinion1:"",opinion2:""});
const teams=(col2)=>Object.fromEntries(["FBI","SOF","SWAT","FTO","PPU","MEDIA"].map(t=>[t,{col:box(80),col2:box(col2),advisors:{CMA1:{discipline:70,interaction:70,tasks:70,opinion:""},CMA2:{discipline:70,interaction:70,tasks:70,opinion:""}},generalNote:""}]));
const officers=(n)=>({FBI:Array.from({length:n},(_,i)=>({id:"o"+i,name:"O"+i,attendance:{sat:{a:"✓"}},meeting:"✓"}))});
const arch={id:"week_7",weekNumber:7,savedAtIso:"2026-12-11T00:04:00Z",schedule:[{id:"keep"}],officerMeetingDays:{FBI:"sat"},
 supervisors:Array.from({length:27},(_,i)=>sup(i+1,false)),officers:{},teamEvaluations:teams(90),incompleteNotice:{by:"COL1",missing:"COL2_TEAM_EVAL"}};
const pub={id:"week_7",weekNumber:7,schedule:[],officerMeetingDays:{},
 supervisors:Array.from({length:28},(_,i)=>sup(i+1,true)),officers:officers(10),teamEvaluations:teams(0),incompleteNotice:{by:"COL1",missing:"COL2_TEAM_EVAL"}};
const r=mergeArchiveFill(arch,pub);
ok(r.conflicts.length===0,"case7 no conflicts");
const bc=archiveFillCounts(arch),ac=archiveFillCounts(r.merged);
ok(bc.supRows===27&&ac.supRows===28,"sup rows 27->28");
ok(bc.supCells===0&&ac.supCells>0,"sup cells filled");
ok(bc.offRows===0&&ac.offRows===10&&ac.offCells===20,"officers filled");
ok(hash(arch,"teams")===hash(r.merged,"teams"),"archive fuller teams (COL2) untouched fingerprint");
ok(r.merged.schedule.length===1&&r.merged.officerMeetingDays.FBI==="sat","schedule/meetingDays preserved");
ok(r.merged.incompleteNotice&&r.merged.savedAtIso===arch.savedAtIso,"notice+savedAt preserved");
ok(hash(arch)!==hash(r.merged),"core fingerprint changes");
const r2=mergeArchiveFill(r.merged,pub);
ok(r2.changes===0&&r2.conflicts.length===0,"idempotent");
// conflicts: filled vs filled different
const archC=JSON.parse(JSON.stringify(arch)); archC.supervisors[0]=sup(1,true); archC.supervisors[0].periods[0]="×";
ok(mergeArchiveFill(archC,pub).conflicts.length>0,"sup cell conflict stops");
const archN=JSON.parse(JSON.stringify(arch)); archN.supervisors[0].name="Other";
ok(mergeArchiveFill(archN,pub).conflicts.length>0,"identity conflict stops");
const pubT=JSON.parse(JSON.stringify(pub)); pubT.teamEvaluations.FBI.col=box(60);
ok(mergeArchiveFill(arch,pubT).conflicts.length>0,"team box conflict stops");
// archive-only rows survive; empty published never wipes
const archX=JSON.parse(JSON.stringify(arch)); archX.supervisors.push(sup(99,true)); archX.officers=officers(3);
const rX=mergeArchiveFill(archX,{supervisors:[],officers:{},teamEvaluations:{}});
ok(rX.merged.supervisors.some(s=>s.id===99)&&archiveFillCounts(rX.merged).offRows===3,"archive-only kept, empty pub no wipe");
// wiring / guards
const f=html.slice(html.indexOf("function archivePublishedWeekInner(attempt)"),html.indexOf("function zeroCockpitNoArchive()"));
ok(f.includes("mergeArchiveFill(same, entry,"),"button uses section merge");
ok(!f.includes("archiveEntryScore89(same)"),"scalar score no longer decides fill");
ok(f.includes("publishedOfficers(pub)"),"officers source accessor used");
ok(f.includes("مصدر ضباط المنشور غير مؤكد"),"unconfirmed officers source stops");
ok(f.includes("archive_fill_refused_conflict"),"conflict audit counts only");
ok(f.includes("autoBackup(`قبل ملء أرشيف المنشور"),"backup before fill");
ok(f.includes("بصمة قبل"),"counts+fingerprint preview");
ok(f.includes("saveWeeklyArchiveList(before)"),"rollback local on unconfirmed");
ok(html.includes('authRole !== "COL1" || !readyOnce.has("pubOfficers")'),"accessor COL1+listener gate");
ok(html.includes("Number(store.pubMeta.weekNumber) !== Number(week)"),"accessor same-week gate");
ok(html.includes('readyOnce.has("archOfficers:" + weekId)'),"archive officers completeness required");
ok(html.includes("ما زال أنقص من المنشور"),"zero cockpit blocked until archive filled");
ok(sw.includes("archivefill4-20261220"),"sw cache bumped");
console.log(`archive7-fill: ${pass} passed, ${fail} failed`); process.exit(fail?1:0);
