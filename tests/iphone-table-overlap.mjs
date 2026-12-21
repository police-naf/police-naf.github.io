import fs from 'fs';const s=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
let n=0,f=0;const t=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};
t(s.includes('sup-table-ios-v2'),'v2 layer');
t(/thead tr:nth-child\(2\) th\{[^}]*top:39px !important/.test(s),'row2 offset wins stage74');
t(/thead tr:first-child th\{[^}]*top:0 !important/.test(s),'row1 top0');
t(s.includes('tbody.__nafHtml !== __html'),'render fingerprint guard');
t(s.includes('w.scrollLeft=sx'),'scroll preserved');
t((s.match(/sup-rankdate-input off-date-input/g)||[]).length===1,'officer date overlay');
t(s.includes('::-webkit-calendar-picker-indicator{opacity:0'),'no picker button');
t(s.includes('.sup-rankdate.is-empty>span{color:#f87171'),'red empty');
t(s.includes('.sup-rankdate.is-set>span{color:#4ade80'),'green set');
t(!/border-inline-end:3px solid var\(--accent\) !important\}\nhtml\.naf-ios body table\.sup-table input/.test(s),'single meeting line');
console.log(`${n-f}/${n}`);process.exit(f?1:0)
