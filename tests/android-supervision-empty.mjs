import fs from 'node:fs';
const s=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
let n=0,f=0; const t=(c,m)=>{n++; if(!c){f++; console.log('FAIL',m)}};
// TDZ regression: __html assignment write must be after map join, never inside callback
const mapAt=s.indexOf('const __html = rows.map');
const joinAt=s.indexOf('}).join("");',mapAt);
const writeAt=s.indexOf('tbody.__nafHtml !== __html');
t(mapAt>0,'map exists'); t(writeAt>joinAt,'write after join (no TDZ)');
t(s.slice(mapAt,joinAt).indexOf('__nafHtml')===-1,'no __nafHtml inside callback');
// simulate pattern
const rows=[1,2,3]; const __html=rows.map(r=>`<tr>${r}</tr>`).join('');
t(__html.includes('<tr>3</tr>'),'simulated rows render');
t(s.includes('top-header-opaque-v1'),'opaque header layer');
t(s.includes('20261221-android-sup-fix'),'sw bump');
t((s.match(/__nafHtml=null/g)||[]).length===2,'reset empty');
t(!s.includes('rgba(10,26,56,.92)'),'opaque');
console.log(`android-supervision-empty ${n-f}/${n}`); process.exit(f?1:0);
