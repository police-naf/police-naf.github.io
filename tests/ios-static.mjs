import fs from 'fs';const s=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
let n=0,f=0;const t=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};
const i=s.indexOf('ios-static-v3');t(i>s.indexOf('sup-table-ios-v2'),'ios static layer last');
const L=s.slice(i);
t(/sticky-names-enabled table\.sup-table td\.sticky-name-col,\nhtml\.naf-ios body table th\.sticky-name-col/.test(L),'ios pinned name covered');
t(L.includes('position:static !important'),'ios static');
t(!/html\.naf-ios[^{]*\{[^}]*position:sticky/.test(L),'ios no sticky in layer');
t(L.includes('-webkit-mask-image:none !important')&&L.includes('backdrop-filter:none !important')&&L.includes('transform:none !important')&&L.includes('filter:none !important'),'no mask/blur/transform');
t(L.includes('background:var(--bg-elevated) !important')&&L.includes('background:var(--bg-card) !important'),'solid backgrounds');
t(L.includes('::-webkit-calendar-picker-indicator')&&L.includes('display:none !important'),'date no button');
t(L.includes('.off-date-input:not(.sup-rankdate-input)'),'officer date solid readable');
t(s.includes('body .table-wrap table.sup-table thead tr:first-child th{position:sticky'),'android sticky header kept');
t(s.includes('body .table-wrap.sticky-names-enabled table.sup-table th.sticky-name-col,body .table-wrap.sticky-names-enabled table.sup-table td.sticky-name-col{position:sticky'),'android sticky name kept');
console.log(`${n-f}/${n}`);process.exit(f?1:0)
