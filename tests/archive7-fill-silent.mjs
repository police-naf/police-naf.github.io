import { readFileSync } from "node:fs";
let pass=0,fail=0; const ok=(c,n)=>{if(c)pass++;else{fail++;console.log("FAIL:",n);}};
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
const f=html.slice(html.indexOf("function archivePublishedAlert(msg)"),html.indexOf("function zeroCockpitNoArchive()"));
// no silent path in the flow: every return is preceded by alert/toast/preview/retry
ok(f.includes("function archivePublishedAlert(msg)"),"persistent alert helper");
ok(f.includes('openConfirm("أرشفة الأسبوع المنشور — توقف"'),"refusals are persistent modal not toast");
ok(!/if \(currentRole !== "COL1"\) return;/.test(f),"role refusal not silent");
ok(f.includes("catch (e) {")&&f.includes("خطأ غير متوقع أثناء تجهيز أرشفة المنشور"),"wrapper catches throws explicitly");
ok(f.includes("attempt < 40")&&f.includes("setTimeout(() => archivePublishedWeek(attempt + 1), 500)"),"waits for cloud readiness after reauth churn");
ok(f.includes("لم تكتمل المزامنة خلال 20 ثانية"),"readiness timeout explicit");
ok(f.includes("بانتظار اكتمال المزامنة لعرض معاينة ملء الأرشيف"),"waiting message shown");
ok(f.includes("})().catch((e) => { archivePublishedAlert(\"توقف: تعذّر تجهيز معاينة ملء الأرشيف"),"preview async errors explicit");
ok(f.includes("بصمة قبل")&&f.includes("سيُملأ الناقص فقط"),"counts+fingerprint preview before write");
ok((f.match(/archivePublishedAlert\(/g)||[]).length>=15,"all refusal branches alert");
ok(!f.includes('showToast("لا أرشفة — المزامنة غير مكتملة.")'),"old transient sync toast gone");
// reauth + confirm handlers no longer swallow pending-action errors
ok(html.includes("توقف الإجراء بعد تأكيد الهوية"),"reauth pending fn errors explicit");
ok(html.includes("لا إجراء معلّقاً"),"missing pending fn explicit");
ok(html.includes("تعذّر فتح تأكيد الهوية"),"requireReAuth errors explicit");
ok(html.includes("توقف الإجراء المؤكد"),"confirm callback errors explicit");
ok(html.includes('showToast("أرشفة المنشور لCOL1 فقط.")'),"drawer click role refusal explicit");
ok(sw.includes("archivefill2-20261220"),"sw cache bumped");
ok(html.includes("reauthPendingFresh")&&html.includes("reauthFresh(codeVal)"),"fresh reauth avoids sign-in churn");
ok(html.includes("{ fresh: true }"),"archive button uses fresh reauth");
ok(html.includes("توقف قبل طلب الرمز: المزامنة غير مكتملة"),"preflight before code entry");
ok(f.includes("window.__nafCloudReady !== true"),"readiness gate fail-closed when absent");
console.log(`archive7-fill-silent: ${pass} passed, ${fail} failed`); process.exit(fail?1:0);
