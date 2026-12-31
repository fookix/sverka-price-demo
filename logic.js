'use strict';
const Sverka=(()=>{
const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}),rub=k=>fmt.format(k/100)+' ₽',text=x=>String(x??'').trim(),cash=x=>{let s=text(x).replace(/(?:руб\.?|RUB|₽)$/i,'').trim();if(!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.]\d{1,2})?$/.test(s))return null;s=s.replace(/[ \u00a0\u202f]/g,'').replace(',','.');let [a,b='']=s.split('.');let v=Number(a)*100+Number(b.padEnd(2,'0'));return Number.isSafeInteger(v)&&v<=9999999999999?v:null};
const unit=x=>{const a=text(x).toLowerCase().replace(/[.\s]+/g,'');return ({'штука':'шт','штуки':'шт','штук':'шт','килограмм':'кг','метр':'м','пара':'пар','комплект':'компл','упаковка':'уп','упак':'уп'})[a]||a};
function csv(src){src=src.replace(/^\uFEFF/,'');const first=src.split(/[\r\n]/)[0],counts=['\t',';',','].map(sep=>{let q=false,n=0;for(const c of first){if(c==='"')q=!q;else if(!q&&c===sep)n++}return{sep,n}}).sort((a,b)=>b.n-a.n);if(!counts[0].n)throw Error('Не найдены колонки. Используйте запятую, точку с запятой или табуляцию.');const sep=counts[0].sep,rows=[];let r=[],v='',quote=false,start=true,closed=false,line=1;for(let i=0;i<src.length;i++){const c=src[i];if(quote){if(c==='"'){if(src[i+1]==='"'){v+='"';i++}else{quote=false;closed=true}}else v+=c;continue}if(c==='"'){if(!start)throw Error('Лишняя кавычка в CSV, запись '+line+'.');quote=true;start=false;continue}if(c===sep){r.push(v);v='';closed=false;start=true;continue}if(c==='\r'||c==='\n'){if(c==='\r'&&src[i+1]==='\n')i++;r.push(v);rows.push(r);if(rows.length>5001)throw Error('Предел: 5 000 строк с товарами.');r=[];v='';closed=false;start=true;line++;continue}if(closed&&c.trim())throw Error('Неожиданный текст после кавычек в CSV.');v+=c;start=false}if(quote)throw Error('В CSV не закрыты кавычки.');if(r.length||v||closed)rows.push([...r,v]);if(rows.length){const expected=rows[0].length;for(let j=1;j<rows.length;j++){const row=rows[j];if(row.some(k=>text(k))&&row.length!==expected)throw Error('CSV, запись '+(j+1)+': колонок '+row.length+' вместо '+expected+'. Проверьте разделитель. Десятичную запятую в CSV с запятыми нужно заключить в кавычки.')}}return rows}
function xml(s){const doc=new DOMParser().parseFromString(s,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Повреждён XML внутри XLSX.');return doc}
async function xlsx(buf){const bytes=new Uint8Array(buf),v=new DataView(buf),u16=n=>v.getUint16(n,true),u32=n=>v.getUint32(n,true),dec=new TextDecoder();let end=bytes.length-22;while(end>=Math.max(0,bytes.length-65557)&&u32(end)!==0x06054b50)end--;if(end<0||u32(end)!==0x06054b50)throw Error('Это не читаемый XLSX.');let p=u32(end+16),files=new Map(),bytesRead=0;const count=u16(end+10);if(count>1200)throw Error('Книга слишком сложная. Сохраните лист как CSV.');for(let i=0;i<count;i++){if(u32(p)!==0x02014b50)throw Error('Повреждён каталог XLSX.');const l=u16(p+28),name=dec.decode(bytes.slice(p+46,p+46+l));files.set(name,{method:u16(p+10),cs:u32(p+20),sz:u32(p+24),off:u32(p+42)});p+=46+l+u16(p+30)+u16(p+32)}
async function load(path){const f=files.get(path);if(!f)return null;if(f.sz>8e6||bytesRead+f.sz>12e6)throw Error('Лист слишком большой. Предел: 5 000 строк и 8 МБ на лист.');const start=f.off+30+u16(f.off+26)+u16(f.off+28),packed=bytes.slice(start,start+f.cs);let b;if(f.method===0)b=packed;else if(f.method===8){if(typeof DecompressionStream==='undefined')throw Error('Браузер не читает сжатый XLSX. Сохраните прайс как CSV.');const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[];let n=0;for(;;){const e=await reader.read();if(e.done)break;n+=e.value.length;if(n>f.sz||n>8e6){await reader.cancel();throw Error('Книга слишком большая.')}chunks.push(e.value)}b=new Uint8Array(n);let j=0;for(const part of chunks){b.set(part,j);j+=part.length}}else throw Error('Неизвестный тип сжатия XLSX.');if(b.length!==f.sz)throw Error('Повреждён файл XLSX.');bytesRead+=b.length;return xml(dec.decode(b))}
const wb=await load('xl/workbook.xml'),rels=await load('xl/_rels/workbook.xml.rels'),sh=wb?.getElementsByTagName('sheet')[0];if(!sh||!rels)throw Error('В книге не найден первый лист.');const relation=sh.getAttribute('r:id'),rel=[...rels.getElementsByTagName('Relationship')].find(x=>x.getAttribute('Id')===relation);if(!rel||!(rel.getAttribute('Type')||'').endsWith('/worksheet'))throw Error('Первый лист книги не содержит таблицу.');const target=rel.getAttribute('Target')||'',path=target.startsWith('/')?target.slice(1):'xl/'+target;const sheet=await load(path),sx=await load('xl/sharedStrings.xml'),styles=await load('xl/styles.xml');if(!sheet)throw Error('Не удалось открыть лист.');const ss=sx?[...sx.getElementsByTagName('si')].map(n=>[...n.getElementsByTagName('t')].map(t=>t.textContent).join('')):[],nf=new Map(styles?[...styles.getElementsByTagName('numFmt')].map(n=>[n.getAttribute('numFmtId'),n.getAttribute('formatCode')]):[]),fx=styles?[...(styles.getElementsByTagName('cellXfs')[0]?.children||[])].map(n=>nf.get(n.getAttribute('numFmtId'))||''):[];const rows=[];for(const rr of sheet.getElementsByTagName('row')){let ri=Number(rr.getAttribute('r'))||rows.length+1;if(ri>5001)throw Error('Предел: 5 000 строк с товарами. Уберите форматирование пустых строк в конце.');let out=[];for(const c of rr.getElementsByTagName('c')){let ref=(c.getAttribute('r')||'').match(/^[A-Z]+/)?.[0]||'A';let ci=0;for(let a of ref)ci=ci*26+a.charCodeAt(0)-64;if(ci>128)throw Error('Предел: 128 колонок.');const t=c.getAttribute('t'),raw=c.getElementsByTagName('v')[0]?.textContent||'';let val=t==='inlineStr'?[...c.getElementsByTagName('t')].map(x=>x.textContent).join(''):t==='s'?ss[Number(raw)]||'':t==='e'?'#ОШИБКА':raw;const mask=fx[Number(c.getAttribute('s')||0)]||'';if((t===null||t==='n')&&/^0{2,}$/.test(mask)&&/^\d+$/.test(val))val=val.padStart(mask.length,'0');out[ci-1]=val}rows[ri-1]=out}return rows}
async function readFile(file){if(!file||file.size>5e6)throw Error('Предел для одного файла: 5 МБ.');const buf=await file.arrayBuffer();let data;if(/\.xlsx$/i.test(file.name))data=await xlsx(buf);else if(/\.(csv|tsv|txt)$/i.test(file.name)){let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{s=new TextDecoder('windows-1251').decode(buf)}data=csv(s)}else throw Error('Нужен файл CSV или XLSX.');if(!data[0]||data.length<2||data.length>5001||data[0].length<2||data[0].length>128)throw Error('Нужны заголовки в первой строке и от 1 до 5 000 строк с товарами.');return data}
const guess=head=>{let patterns=[/^(артикул|код|sku|код товара|арт\.?)$/i,/назван|наименов|товар|описан/i,/цена|стоимость|price/i,/единиц|ед[\s.]*изм|^ед\.?$|^unit$/i];return patterns.map(re=>head.findIndex(x=>re.test(text(x))))};
function unpack(data,m){if(m[0]<0||m[2]<0||new Set(m.filter(i=>i>=0)).size!==m.filter(i=>i>=0).length)throw Error('Назначьте разные колонки. Артикул и цена обязательны.');let out=[];for(let i=1;i<data.length;i++){const r=data[i];if(!r||r.every(x=>!text(x)))continue;out.push({code:text(r[m[0]]),title:text(r[m[1]]),titleMapped:m[1]>=0,price:cash(r[m[2]]),raw:text(r[m[2]]),unit:text(r[m[3]]),line:i+1})}if(!out.length)throw Error('В прайсе нет строк с товарами.');return out}
const labels={up:'Дороже',down:'Дешевле',added:'Новое',gone:'Исчезло',flag:'Проверить',same:'Без изменений'};
// Whitespace-only edits are formatting; preserve case in identifiers and material codes.
const comparedTitle=x=>text(x).replace(/\s+/g,' ');
function diff(old,now,assume=false){
 const cache=new Map();
 for(const [k,arr] of [['old',old],['now',now]])arr.forEach(x=>{
   const id=x.code||'\u0000'+k+x.line;
   if(!cache.has(id))cache.set(id,{code:x.code,old:[],now:[]});
   cache.get(id)[k].push(x)
 });
 const out=[];
 for(const d of cache.values()){
   const a=d.old[0],b=d.now[0];
   d.title=b?.title||a?.title||d.code||'Без артикула';
   d.nameChanged=Boolean(d.code&&a&&b&&d.old.length===1&&d.now.length===1&&a.titleMapped!==false&&b.titleMapped!==false&&comparedTitle(a.title)!==comparedTitle(b.title));
   let issue='';
   if(!d.code)issue='Нет артикула: строку нельзя сопоставить.';
   else if(d.old.length>1||d.now.length>1)issue='Артикул повторяется. Неясно, какие строки образуют пару.';
   else if([a,b].some(x=>x&&x.price===null))issue='Цена пуста, отрицательная или записана не в рублях и копейках.';
   else if(a&&b&&unit(a.unit)!==unit(b.unit))issue='Разные единицы измерения. Цены нельзя сравнивать напрямую.';
   else if(a&&b&&!unit(a.unit)&&!assume)issue='Единицы не указаны. Сначала убедитесь, что цена дана за одно и то же количество.';
   if(issue)d.kind='flag';
   else if(!a)d.kind='added';
   else if(!b)d.kind='gone';
   else{
     d.delta=b.price-a.price;
     d.kind=d.delta>0?'up':d.delta<0?'down':d.nameChanged?'flag':'same';
   }
   if(d.nameChanged){
     const warning=a.title&&b.title?'Наименование изменилось. Проверьте соответствие.':'В одном прайсе нет наименования. Проверьте соответствие.';
     issue=[issue,warning].filter(Boolean).join(' ');
   }
   d.issue=issue;
   out.push(d)
 }
 const rank={up:0,down:1,flag:2,added:3,gone:4,same:5};
 return out.sort((a,b)=>rank[a.kind]-rank[b.kind]||Math.abs(b.delta||0)-Math.abs(a.delta||0)||a.code.localeCompare(b.code,'ru'))
}
const safeCSV=x=>{let s=String(x??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
function exportCSV(rows){const join=(r,data=false)=>r.map((x,i)=>data&&i===5&&/^-?\d+(,\d{2})?$/.test(x)?x:safeCSV(x)).join(';');return '\ufeff'+[join(['Артикул','Товар','Статус','Было, руб','Стало, руб','Разница, руб','Ед. было','Ед. стало','Причина проверки','Строки А','Строки Б']),...rows.filter(r=>r.kind!=='same').map(r=>{const a=r.old,b=r.now,value=v=>v.map(x=>x.raw).join(' | ');const title=r.nameChanged?'Было: '+(a[0].title||'Не указано')+'\nСтало: '+(b[0].title||'Не указано'):r.title;return join([r.code,title,labels[r.kind],value(a),value(b),r.delta===undefined?'':(r.delta/100).toFixed(2).replace('.',','),a.map(x=>x.unit).join(' | '),b.map(x=>x.unit).join(' | '),r.issue,a.map(x=>x.line).join(', '),b.map(x=>x.line).join(', ')],true)})].join('\r\n')}
return {diff,guess,unpack,readFile,cash,unit,csv,xlsx,rub,fmt,labels,exportCSV}
})();if(typeof module!=='undefined')module.exports=Sverka;
