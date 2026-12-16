/* Available activity of staff at the venue. One shift per estimate. Do not
   sum headcounts across activities, the same worker can split their time. */
const processRows12=(l,l2=null)=>(l?.processes||[]).filter(p=>l2==null||p.l2===l2);
const processUnits12=p=>p.workers*Math.round(p.hours*100);
const processHours12=p=>processUnits12(p)/100;
function processCapacity12(l,l2=null){
 const rows=processRows12(l,l2);
 return rows.length?rows.reduce((sum,p)=>sum+processUnits12(p),0)/100:null
}
const processID12=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(s);
const processName12=s=>typeof s==='string'&&!!s.trim()&&s.length<=140;
const workersOK12=n=>Number.isSafeInteger(n)&&n>=0&&n<=99999;
const processTimeOK12=h=>Number.isFinite(h)&&h>=0&&h<=24&&Math.abs(h*100-Math.round(h*100))<1e-8;
const processKey12=p=>p.l2+'|'+p.name.toLowerCase().trim().replace(/\s+/g,' ');
function validProcesses12(l){
 if(l.processes===undefined)return true;
 if(!Array.isArray(l.processes)||!Array.isArray(l.cats))return false;
 const ids=new Set(),tasks=new Set();
 for(const p of l.processes){
  if(!p||!processID12(p.id)||ids.has(p.id)||!Number.isInteger(p.l2)||!TAX[p.l2]||!l.cats.includes(p.l2)||
   !processName12(p.name)||tasks.has(processKey12(p))||!workersOK12(p.workers)||!processTimeOK12(p.hours))return false;
  ids.add(p.id);tasks.add(processKey12(p))
 }
 return true
}
function processNumbers12(workers,hours){
 const w=String(workers??'').trim(),h=String(hours??'').trim().replace(',','.');
 return {
  workers:/^\d+$/.test(w)&&workersOK12(+w)?+w:null,
  hours:/^(?:\d+|\d*\.\d{1,2})$/.test(h)&&processTimeOK12(+h)?+h:null
 }
}
function processRead12(d,cats){
 const rows=[],tasks=new Set();
 for(const key of Object.keys(d).filter(k=>k.startsWith('prName12_'))){
  const id=key.slice('prName12_'.length),name=String(d[key]).trim(),category=String(d['prL212_'+id]??'');
  const l2=Number(category);
  if(!processID12(id)||!processName12(name))return {field:key,error:'Введите название процесса до 140 символов.'};
  if(!/^\d+$/.test(category)||!TAX[l2]||!cats.includes(l2))return {field:'prL212_'+id,error:'Выберите категорию L2 из покрытия локации.'};
  const {workers,hours}=processNumbers12(d['prStaff12_'+id],d['prHours12_'+id]);
  if(workers==null)return {field:'prStaff12_'+id,error:'Укажите целое число работников площадки от 0 до 99 999.'};
  if(hours==null)return {field:'prHours12_'+id,error:'Укажите от 0 до 24 часов на работника за смену, максимум два знака после запятой.'};
  const p={id,l2,name,workers,hours},task=processKey12(p);
  if(tasks.has(task))return {field:key,error:'Такой процесс уже есть в этой L2. Объедините записи или уточните название операции.'};
  tasks.add(task);rows.push(p)
 }
 return {rows}
}
const processWork12=p=>count(p.workers,'работник','работника','работников')+' × '+number(p.hours)+' ч';
const processTotal12=h=>h==null?'—':number(h)+' ч';
function processBlock12(l){
 const rows=processRows12(l);
 if(!rows.length)return '<div class="block processSite12">'+lineTitle('Процессы за смену')+
  btn('editProcesses12',l.id,ico('plus',14)+'Указать работников и часы','txt link')+'</div>';
 const title=lineTitle('Процессы за смену','<strong>'+processTotal12(processCapacity12(l))+'</strong>'+ib('editProcesses12',l.id,'pencil','Изменить процессы и часы'));
 return '<div class="block processSite12">'+title+rows.map(p=>
  '<div class="processLine12"><div><b translate="no">'+esc(p.name)+'</b><small>'+esc(TAX[p.l2][1])+'</small>'+(l.collectionByL2?modeBadge11(l,p.l2):'')+'</div>'+
  '<div><b>'+processTotal12(processHours12(p))+'</b><small>'+processWork12(p)+'</small></div></div>').join('')+
  '<small>Доступные часы работников площадки за одну смену.</small></div>'
}
function processCategoryOptions12(cats,l2){
 return opts(cats.map(c=>[c,TAX[c][1]]),l2??(cats.length===1?cats[0]:''),'Выберите L2')
}
function processEditorRow12(cats,p={}){
 const key=p.id||id();
 return '<div class="processRow12" data-row="'+esc(key)+'">'+
  '<div class="prHead12">'+inp('prName12_'+key,p.name,'Название процесса','maxlength="140" aria-label="Название процесса"')+
  ib('removeProcess12',key,'x','Убрать процесс')+'</div>'+
  '<select name="prL212_'+key+'" class="prCat12" aria-label="Категория L2 процесса">'+processCategoryOptions12(cats,p.l2)+'</select>'+
  field('Работников',inp('prStaff12_'+key,p.workers,'0','inputmode="numeric" maxlength="5" class="prWorkers12" autocomplete="off"'))+
  field('Часов на одного',inp('prHours12_'+key,p.hours==null?'':String(p.hours).replace('.',','),'0','inputmode="decimal" maxlength="6" class="prHours12" autocomplete="off"'))+
  '<div class="prVolume12"><span>Всего</span><b>'+(p.id?processTotal12(processHours12(p)):'—')+'</b></div></div>'
}
function processEditor12(l){
 return '<div class="formblock prEditor12">'+lineTitle('Процессы за смену','<span id="prTotal12" role="status">'+processTotal12(processCapacity12(l))+'</span>')+
  '<input type="hidden" name="prPresent12" value="1">'+
  '<p>Укажите работников самой площадки. Если человек занят в нескольких процессах, разделите его часы между ними.</p>'+
  '<div id="prRows12">'+processRows12(l).map(p=>processEditorRow12(l.cats,p)).join('')+'</div>'+
  btn('addProcess12','',ico('plus',14)+'Добавить процесс','txt link','Добавить процесс')+
  '<small id="prNoCats12">Сначала добавьте L1 и L2 выше.</small></div>'
}
function processRecalc12(){
 const rows=$$('.processRow12',menu);
 let total=0,missing=false;
 for(const row of rows){
  const p=processNumbers12($('.prWorkers12',row).value,$('.prHours12',row).value);
  const complete=p.hours!=null&&p.workers!=null;
  $('.prVolume12 b',row).textContent=complete?processTotal12(processHours12(p)):'—';
  if(complete)total+=processUnits12(p);else missing=true
 }
 $('#prTotal12',menu).textContent=missing?'Заполните часы и состав':processTotal12(rows.length?total/100:null)
}
function processSync12(){
 const block=$('.prEditor12',menu);if(!block)return;
 const cats=edit.cats;
 for(const select of $$('.prCat12',block))select.innerHTML=processCategoryOptions12(cats,select.value===''?null:+select.value);
 $('[data-act=addProcess12]',block).disabled=!cats.length;
 $('#prNoCats12',block).hidden=!!cats.length
}
function processInUse12(l2){
 const block=$('.prEditor12',menu);
 const select=block&&$$('.prCat12',block).find(el=>el.value===String(l2));
 if(!select)return false;
 siteFormError(select.name,'У этой L2 есть процессы. Сначала перенесите их в другую категорию или уберите.');
 return true
}
function processChange12(a,el){
 if(fly!=='loc')return;
 const body=$('#prRows12',menu);if(!body)return;
 if(a==='addProcess12'){
  if(!edit.cats.length)return;
  body.insertAdjacentHTML('beforeend',processEditorRow12(edit.cats));
  const row=body.lastElementChild;
  $('input',row).focus({preventScroll:true});
  row.scrollIntoView({block:'nearest'})
 }else if(a==='removeProcess12'){
  const row=el.closest('.processRow12');
  if($('input',row).value.trim()&&el.dataset.confirmed!=='1'){
    return askInline('Убрать процесс «'+$('input',row).value.trim()+'» из локации? После сохранения он исчезнет из текущего подбора.','Удалить процесс',()=>{el.dataset.confirmed='1';processChange12(a,el)})
  }
  row.remove()
 }
 else return;
 inForm=true;clearCheck5();processRecalc12();
 const err=$('.err',menu);if(err)err.hidden=true
}
function processCSV12(l){
 return processRows12(l).map(p=>TAX[p.l2][1]+' / '+p.name+' · '+processWork12(p)+' = '+processTotal12(processHours12(p))).join(' | ')
}


