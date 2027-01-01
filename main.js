'use strict';
(()=>{
const $=id=>document.getElementById(id), E=(tag,cl,txt)=>{const el=document.createElement(tag);if(cl)el.className=cl;if(txt!==undefined)el.textContent=txt;return el},S=Sverka;
const sampleA=[['Артикул','Название','Цена, ₽','Ед.'],['ВН-416','Винт М4 × 16','240','100 шт'],['ШБ-12','Шайба М12','310','100 шт'],['БТ-830','Болт М8 × 30','480','100 шт'],['ГК-08','Гайка М8','155','100 шт'],['ЗК-416','Заклёпка 4 × 16','390','100 шт'],['АН-10','Анкер М10','620','10 шт'],['ШП-610','Шпилька М6','87,50','м'],['КЛ-06','Кольцо 6 мм','92','100 шт']];
const sampleB=[sampleA[0],['ГК-08','Гайка М8','155','100 шт'],['БТ-830','Болт М8 × 30','552','100 шт'],['ВН-416','Винт М4 × 16','252','100 шт'],['АН-10','Анкер М10','68','шт'],['ШБ-12','Шайба М12','280','100 шт'],['ШП-610','Шпилька М6','87,50','м'],['КЛ-06','Кольцо 8 мм','92','100 шт'],['ВН-520','Винт М5 × 20','290','100 шт']];
let old=[],now=[],all=[],filter='changes',query='',limit=40,sample=true,expanded=null;
let files=[null,null],names=[],maps=[null,null],ver=[0,0],reading=[false,false],pending=false;
const rowLabel=n=>n+' '+(n%100>=11&&n%100<=14?'строк':n%10===1?'строка':n%10>=2&&n%10<=4?'строки':'строк');
const filters={changes:'Изменения',flag:'Проверить',up:'Дороже',down:'Дешевле',added:'Новое',gone:'Исчезло',same:'Без изменений',all:'Все'};
const matches=(r,k)=>k==='all'||(k==='changes'?r.kind!=='same':k==='flag'?r.kind==='flag'||r.nameChanged:r.kind===k);
const before=r=>r.old[0]?.title||'Не указано',after=r=>r.now[0]?.title||'Не указано';
function desc(r){let a=r.old[0];if(r.kind==='flag')return r.nameChanged&&r.delta===0?'Проверьте соответствие':'Нужна проверка';if(r.delta===undefined||r.delta===0)return S.labels[r.kind];let sign=r.delta>0?'+':'−',v=sign+S.rub(Math.abs(r.delta)),percent=a.price===0?'':(' · '+sign+S.fmt.format(Math.round(Math.abs(r.delta)/a.price*1000)/10)+'%');return v+percent}
function price(x){return x.price===null?(x.raw||'Цена пуста'):S.rub(x.price)}
function setError(message=''){const e=$('error');e.textContent=message;e.hidden=!message}
function announce(s){$('announce').textContent=s}
function setData(o,n,isEx,assume=false){
  old=o;now=n;all=S.diff(o,n,assume);sample=isEx;filter=all.some(r=>r.kind!=='same')?'changes':'same';query='';$('query').value='';limit=40;expanded=null;
  $('sourceA').textContent=sample?'Прайс А':names[0];$('sourceB').textContent=sample?'Прайс Б':names[1];
  $('rowsA').textContent='('+rowLabel(o.length)+')';$('rowsB').textContent='('+rowLabel(n.length)+')';
  $('mode').textContent=sample?'Данные примера':'Ваши файлы';$('mode').classList.toggle('live',!sample);
  const changed=all.filter(r=>r.kind!=='same').length,flag=all.filter(r=>matches(r,'flag')).length;
  $('totalText').replaceChildren(E('strong','',changed+' из '+all.length),document.createTextNode(' позиций с расхождениями'));
  const reportDesc=$('reportDesc');reportDesc.textContent=flag?('Проверить вручную: '+flag):'Нет строк, требующих проверки';reportDesc.classList.toggle('needs-check',flag>0);
  $('exampleNote').textContent=(sample?'Цены и артикулы примера вымышлены. ':'')+'Сравниваются цены в рублях за указанную единицу, а не стоимость заказа.'+(all.some(r=>r.nameChanged&&r.delta)?' Переименование может одновременно относиться к изменению цены и к ручной проверке.':'');
  $('reset').hidden=sample;renderList();
}
function makeCell(cl){const td=E('td',cl);td.setAttribute('role','cell');return td}
function priceCell(arr,heading,cl){
  const td=makeCell('value '+cl);
  td.append(E('span','mobile-label',heading));
  if(!arr.length){td.append(E('span','price missing','—'),E('small','source-line','Нет позиции'));return td}
  if(arr.length>1){td.append(E('b','price',rowLabel(arr.length)),E('small','source-line','Повтор артикула'));return td}
  const x=arr[0];
  td.append(E('span','price'+(x.price===null?' invalid':''),x.price===null?'Не распознана':S.rub(x.price)),E('small','source-line',(x.unit||'Без единицы')+' · стр. '+x.line));
  return td;
}
function contextSide(refs,arr,heading){
  const part=E('section','context-side');part.append(E('h3','',heading));
  if(!refs.length){part.append(E('p','context-empty','Позиция отсутствует'));return part}
  const selected=new Set(refs),indexes=new Map(arr.map((x,i)=>[x,i])),show=new Set();
  for(const r of refs){const i=indexes.get(r);if(i===undefined)continue;show.add(i);if(i>0)show.add(i-1);if(i+1<arr.length)show.add(i+1);}
  const table=E('table','context-table');const head=E('thead'),hrow=E('tr');
  for(const label of ['Стр.','Артикул / наименование','Цена · ед.']){const th=E('th','',label);th.scope='col';hrow.append(th)}
  head.append(hrow);table.append(head);const body=E('tbody');table.append(body);
  let last=-1;for(const i of [...show].sort((a,b)=>a-b)){
    if(last>=0&&i>last+1){const tr=E('tr','context-gap'),td=E('td','','…');td.colSpan=3;tr.append(td);body.append(tr)}
    const x=arr[i],tr=E('tr',selected.has(x)?'source-match':'');const line=E('td','',String(x.line)),product=E('td',''),value=E('td','context-value');
    product.append(E('b','mono',x.code||'Без артикула'),E('small','',x.title||'Без наименования'));
    value.append(E('span','',price(x)),E('small','',x.unit||'Без единицы'));
    tr.append(line,product,value);body.append(tr);last=i;
  }
  part.append(table);return part;
}
function expansion(r,i){
  const tr=E('tr','context-row');tr.id='context-'+i;const td=E('td','context-cell');td.colSpan=5;
  td.append(E('p','context-title','Исходные строки · выделена проверяемая позиция'));
  const c=E('div','context-grid');c.append(contextSide(r.old,old,'А / Старый прайс'),contextSide(r.now,now,'Б / Новый прайс'));td.append(c);tr.append(td);return tr;
}
function renderList(){
  const f=$('filters');f.replaceChildren();
  const mainKeys=['changes','flag','up'],secondaryKeys=['down','added','gone','same','all'],counts=new Map(Object.entries(filters).map(([key])=>[key,all.filter(x=>matches(x,key)).length]));
  function choose(key){filter=key;limit=40;expanded=null;renderList();const target=mainKeys.includes(key)?$('filters').querySelector('[data-filter="'+key+'"]'):$('filters').querySelector('.extra-summary');target?.focus({preventScroll:true});announce(filters[key]+': '+counts.get(key))}
  const makeFilter=key=>{
    const b=E('button','filter'+(key==='flag'?' flag-filter':''));b.type='button';b.dataset.filter=key;b.setAttribute('aria-pressed',String(filter===key));b.append(E('span','filter-label',filters[key]),E('span','count',counts.get(key)));b.onclick=()=>choose(key);return b;
  };
  for(const key of mainKeys)f.append(makeFilter(key));
  const extra=E('details','extra-filter'),summary=E('summary','extra-summary'),active=secondaryKeys.includes(filter);
  summary.setAttribute('aria-label',active?'Другие фильтры, выбран '+filters[filter]:'Другие фильтры');
  if(active){summary.classList.add('secondary-active');summary.append(E('span','extra-label',filter==='same'?'Без изм.':filters[filter]),E('span','count',counts.get(filter)));}else summary.append(E('span','extra-label','Ещё'));
  summary.append(E('span','disclosure-mark','⌄'));extra.append(summary);
  const options=E('div','extra-menu');for(const key of secondaryKeys)options.append(makeFilter(key));extra.append(options);f.append(extra);
  const needle=query.trim().toLocaleLowerCase('ru');
  const visible=all.filter(r=>matches(r,filter)).filter(r=>!needle||[r.code,r.title,...r.old.map(x=>x.title),...r.now.map(x=>x.title)].join(' ').toLocaleLowerCase('ru').includes(needle));
  const target=$('rows');target.replaceChildren();
  for(const r of visible.slice(0,limit)){
    const i=all.indexOf(r),tr=E('tr','ledger-row'+(r.issue?' flagged':'')+(r===expanded?' expanded':''));tr.dataset.rowIndex=i;tr.setAttribute('role','row');
    const code=makeCell('code'), toggle=E('button','context-toggle');toggle.type='button';toggle.setAttribute('aria-label','Исходные строки: '+r.title+' ('+(r.code||'без артикула')+')');toggle.setAttribute('aria-expanded',String(r===expanded));if(r===expanded)toggle.setAttribute('aria-controls','context-'+i);toggle.title='Показать строки из исходных прайсов';toggle.append(E('span','chevron',r===expanded?'−':'+'),E('span','mono code-label',r.code||'Без артикула'));
    toggle.onclick=()=>{expanded=r===expanded?null:r;renderList();$('rows').querySelector('[data-row-index="'+i+'"] .context-toggle')?.focus({preventScroll:true});announce((expanded?'Открыты':'Скрыты')+' исходные строки: '+r.title)};
    code.append(toggle);
    const name=makeCell('name');if(r.nameChanged){name.append(E('span','from-title','Было: '+before(r)),E('b','to-title','Стало: '+after(r)));}else name.append(E('b','title',r.title));
    const status=makeCell('status '+r.kind),badge=E('span','result-label',desc(r));status.append(badge);
    if(r.issue)status.append(E('span','issue',desc(r)==='Проверьте соответствие'?r.issue.replace(/\s*Проверьте соответствие\.$/,''):r.issue));
    tr.append(code,name,priceCell(r.old,'А · Было, ₽','old'),priceCell(r.now,'Б · Стало, ₽','new'),status);target.append(tr);
    if(expanded===r)target.append(expansion(r,i));
  }
  if(!visible.length){const tr=E('tr','no-result'),td=E('td','emptymsg',needle?'Нет строк с таким артикулом или наименованием.':'В этой группе нет позиций.');td.colSpan=5;tr.append(td);target.append(tr)}
  $('clearQuery').hidden=!query;
  $('export').disabled=!all.some(x=>x.kind!=='same');
  $('more').replaceChildren();if(visible.length>limit){const b=E('button','more','Показать ещё · осталось '+(visible.length-limit));b.type='button';b.onclick=()=>{const oldLimit=limit;limit+=40;renderList();const first=visible[oldLimit];$('rows').querySelector('[data-row-index="'+all.indexOf(first)+'"] .context-toggle')?.focus({preventScroll:true})};$('more').append(b)}
  $('rowfoot').textContent='Показано '+Math.min(limit,visible.length)+' из '+visible.length;
}
document.addEventListener('click',e=>{const a=$('filters').querySelector('.extra-filter[open]');if(a&&!a.contains(e.target))a.open=false});
document.addEventListener('keydown',e=>{const a=$('filters').querySelector('.extra-filter[open]');if(a&&e.key==='Escape'){a.open=false;a.querySelector('summary').focus({preventScroll:true})}});
$('query').addEventListener('input',e=>{query=e.target.value;limit=40;expanded=null;renderList()});
$('clearQuery').onclick=()=>{$('query').value='';query='';limit=40;expanded=null;renderList();$('query').focus()};
function example(){setData(S.unpack(sampleA,[0,1,2,3]),S.unpack(sampleB,[0,1,2,3]),true)}
function exportFile(){let data=S.exportCSV(all),url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'})),a=E('a');a.href=url;a.download='Сверка — изменения.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);announce('Выгрузка CSV подготовлена')}
function showMapping(show){$('mapping').hidden=!show;$('toggleMapping').setAttribute('aria-expanded',String(show));$('toggleMapping').textContent=show?'Скрыть колонки':'Колонки'}
function fileSection(i){
  const slot=$('pick'+(i?'B':'A')),map=$('map'+(i?'B':'A'));
  const label=E('label','pick-action','Выбрать файл'),input=E('input','sr');
  input.type='file';input.accept='.csv,.tsv,.txt,.xlsx';input.setAttribute('aria-label',i?'Выбрать новый прайс':'Выбрать старый прайс');label.append(input);
  const name=E('span','filename','Не выбран');name.id=i?'fileNameB':'fileNameA';slot.replaceChildren(label,name);
  map.replaceChildren(E('p','map-empty','Выберите файл.'));
  input.onchange=async()=>{
    const f=input.files[0];if(!f)return;
    const token=++ver[i];reading[i]=true;files[i]=null;maps[i]=null;pending=true;map.replaceChildren(E('p','map-empty','Читаем файл…'));setError();name.textContent='Читаем '+f.name+'…';enable();
    try{
      const grid=await S.readFile(f);if(token!==ver[i])return;
      files[i]=grid;names[i]=f.name;maps[i]=S.guess(grid[0]);map.replaceChildren();name.textContent=f.name+' · строк: '+(grid.length-1);
      ['Артикул','Название','Цена в рублях','Единица'].forEach((t,j)=>{
        const lab=E('label','',t),select=E('select');select.setAttribute('aria-label',t+' · '+(i?'новый':'старый')+' прайс');const empty=E('option','',j===1||j===3?'Не указана':'Выберите колонку');empty.value='-1';select.append(empty);
        grid[0].forEach((col,k)=>{const op=E('option','',String(col||'Колонка '+(k+1)));op.value=k;select.append(op)});select.value=maps[i][j];lab.append(select);map.append(lab);
        select.onchange=()=>{maps[i][j]=Number(select.value);pending=true;setError();enable()};
      });
      showMapping(true);
    }catch(err){if(token!==ver[i])return;name.textContent=f.name+' · не прочитан';map.replaceChildren(E('p','map-empty','Файл не прочитан. Выберите другой.'));setError(err.message||'Файл не прочитан.')}
    finally{if(token===ver[i]){reading[i]=false;input.value='';enable()}}
  };
}
function enable(){
  $('import').dataset.empty=String(!files.some(Boolean)&&!reading.some(Boolean)&&!pending);
  $('compare').disabled=reading.some(Boolean)||!files.every(Boolean)||!maps.every(m=>m&&m[0]>=0&&m[2]>=0);
  $('toggleMapping').disabled=!files.some(Boolean);$('assumeLine').hidden=!maps.some(m=>m&&m[3]<0);
  if($('assumeLine').hidden)$('assumeUnit').checked=false;
  if(pending)$('importStatus').textContent='Новая сверка не запущена. Ниже — предыдущий отчёт.';
  else $('importStatus').textContent=sample?'Выберите два файла для своей сверки.':'Ниже результат по этим файлам.';
}
function startImport(){
  files=[null,null];names=[];maps=[null,null];ver=ver.map(x=>x+1);reading=[false,false];pending=false;
  for(let i=0;i<2;i++)fileSection(i);
  $('assumeUnit').checked=false;showMapping(false);setError();enable()
}
$('assumeUnit').onchange=()=>{pending=true;enable()};
$('toggleMapping').onclick=()=>showMapping($('mapping').hidden);
$('compare').onclick=()=>{
  try{
    const a=S.unpack(files[0],maps[0]), b=S.unpack(files[1],maps[1]);setData(a,b,false,!$('assumeLine').hidden&&$('assumeUnit').checked);pending=false;showMapping(false);setError();enable();$('reportTitle').focus({preventScroll:true});announce('Готово. Сравнены оба прайса.');
  }catch(e){setError(e.message)}
};
$('reset').onclick=()=>{example();startImport();window.scrollTo({top:0});announce('Показан пример')};
$('export').onclick=exportFile;
example();startImport();
})();
