// Drawer order + visits detail: static/local tests, synthetic only.
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : fail++; console.log(ok ? 'PASS' : 'FAIL', name); };

// inventory: every static drawer item has group+order, none lost
const drawer = html.slice(html.indexOf('<aside id="drawer"'), html.indexOf('</aside>'));
const items = [...drawer.matchAll(/<button[^>]*class="drawer-item[^"]*"[^>]*>/g)].map(m => m[0]);
t('26 static drawer items', items.length === 26);
t('all items grouped', items.every(x => /data-group="(browse|publish|tools|account|danger)"/.test(x)));
t('all items ordered', items.every(x => /data-order="\d+"/.test(x)));
const byGroup = g => items.filter(x => x.includes(`data-group="${g}"`)).length;
t('browse 6', byGroup('browse') === 6);
t('publish 6 static', byGroup('publish') === 6);
t('tools 7 static', byGroup('tools') === 7);
t('account 3', byGroup('account') === 3);
t('danger 4 last group', byGroup('danger') === 4);
t('injected complaints tools/10', html.includes("btn.setAttribute('data-group','tools');btn.setAttribute('data-order','10')"));
t('injected visits tools/20', html.includes("btn.setAttribute('data-group', 'tools'); btn.setAttribute('data-order', '20')"));
t('both sheets group by data-group', (html.match(/data-group/g) || []).length >= 30
  && html.includes('groups={browse:[],publish:[],tools:[],account:[],danger:[]}'));
t('group headings professional', ['التصفح والأسابيع','النشر والنتائج','الأدوات','الحساب']
  .every(x => html.includes(x)));
t('rollover in danger confirm', html.includes('"تصفير وبدء أسبوع جديد":"سيُصفَّر'));
t('no data-col-only removed', (drawer.match(/data-col-only/g) || []).length >= 10);

// visits label separated
t('visits label separated total/today',
  html.includes('المجموع <bdi dir="ltr" id="drawerVisitsCount">')
  && html.includes('• اليوم <bdi dir="ltr" id="drawerVisitsTodayCount">'));
t('sheet visits label formatted', html.includes('label="زيارات الموقع — المجموع "'));
t('click opens panel', html.includes("if (role() === 'COL1') openVisitsPanel()"));
t('panel COL1 only', html.includes("function openVisitsPanel() {\n    if (role() !== 'COL1') return;"));
t('panel 7 days + countries', html.includes('آخر 7 أيام') && html.includes('البلدان — منذ التفعيل')
  && html.includes('البلدان — اليوم'));
t('no backfill declared', html.includes('لا تُوزَّع رجعياً'));
t('timezone country, no IP API', html.includes('TZ_COUNTRY')
  && !html.includes('ipwho.is') && !html.includes('ipapi.co'));
t('geo kill switch', html.includes("get('visit_geo') === '0'"));
t('geo writes aggregate docs', html.includes("'site_visits_geo', 'all_' + cc")
  && html.includes("dayId() + '_' + cc"));
t('panel cache throttle', html.includes('panelCacheAt < 300000'));
t('missing day not zero', html.includes('لم يُسجَّل'));
console.log(`RESULT ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
