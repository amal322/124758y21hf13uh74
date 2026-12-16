const logicExtraDefaults16=Object.freeze({
 maxStops16:0,maxTrip16:0,maxSiteDevices16:0,maxHours16:0,reserveKm16:0,
 greenFirst16:1,selfFirst16:1,priorityMode16:0,minYield16:0,greenOnly16:0,
 strictReserve16:1,minCover16:0,budget16:0,aiRoutes16:1,reviewDays16:2,
 late16:15,fleet16:50,pay16:4,taxi16:.3,accept16:90,mix17:-1,duty17:0
});
const logicDefs15={
 smallCrew:['Маленькое помещение',1,8,1],mediumCrew:['Среднее помещение',1,8,1],largeCrew:['Большое помещение',2,12,1],
 greenReserve:['Уже снимали',1,8,1],yellowReserve:['Готовы к съёмке',1,8,1],setup:opNumRules15.setup,
 speed:['Скорость такси, км/ч',1,150,1],factor:['Коэффициент пути',1,4,.01],buffer:['Ожидание такси, мин',0,180,1],
 maxStops16:['Выездов на оператора в день',0,999,1],maxTrip16:['Лимит одной поездки, мин',0,1440,1],
 maxSiteDevices16:['Устройств на площадку',0,99999,1],maxHours16:['Часов на устройство за смену',0,24,.01],
 reserveKm16:['Радиус поиска резерва, км',0,99999,.01],greenFirst16:['Сначала места, где уже снимали',0,1,1],
 selfFirst16:['Сначала автономные площадки',0,1,1],priorityMode16:['Стратегия подбора',0,3,1],
 minYield16:['Минимум часов на устройство',0,24,.01],greenOnly16:['Только зелёные в основном плане',0,1,1],
 strictReserve16:['Требовать полный резерв',0,1,1],minCover16:['Минимальное покрытие цели, %',0,100,.01],
 budget16:['Бюджет смены, $',0,1e9,.01],aiRoutes16:['Выбор замены через LLM',0,1,1],
 reviewDays16:['Дней с фактом для анализа',2,3,1],late16:['Порог опоздания, мин',0,1440,1],
 fleet16:['Парк устройств',1,99999,1],pay16:['Ставка оператора, $/ч',0,99999,.01],
 taxi16:['Стоимость такси, $/км',0,99999,.01],accept16:['Ожидаемая приёмка, %',1,100,.01],
 mix17:['Доля устройств для автономного сбора, %',-1,100,1],duty17:['Роли операторов',0,1,1]
};
const logicKeys16=Object.keys(logicDefs15),logicKeysOld16=logicKeys16.filter(k=>!Object.hasOwn(logicExtraDefaults16,k));
// The 9-key and 29-key records are complete sets from previous releases.
// Road and staffing presets remain readable on archived shifts. New shifts use
// the collection mode of each venue and activity, not a fleet-wide proportion.
const logicV10Keys17=logicKeys16.filter(k=>!['mix17','duty17'].includes(k));
const logicRoad17=new Set(['speed','factor','buffer','maxTrip16','reserveKm16']);
const logicEditable17=logicV10Keys17.filter(k=>!logicRoad17.has(k));
const logicInitial15={version:1,source:'Базовая',at:0,reason:'Исходные параметры смены',
 values:{...Object.fromEntries(logicKeysOld16.map(k=>[k,opDefaults15[k]])),...logicExtraDefaults16}};
const logicSwitch16=new Set(['greenFirst16','selfFirst16','greenOnly16','strictReserve16','aiRoutes16']);
const logicSelect16={
 priorityMode16:[[0,'Баланс'],[1,'Меньше времени в пути'],[2,'Ниже ставка сбора'],[3,'Больше часов сбора']],
 reviewDays16:[[2,'2 дня'],[3,'3 дня']]
};
function logicValue15(v,k){
 if(!Object.hasOwn(logicDefs15,k))return false;
 const [,lo,hi,step]=logicDefs15[k];
 return Number.isFinite(v)&&v>=lo&&v<=hi&&Math.abs(v/step-Math.round(v/step))<1e-7
}
function logicUpgrade16(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return null;
 const n=Object.keys(v).length;
 const keys=n===logicKeysOld16.length?logicKeysOld16:n===logicV10Keys17.length?logicV10Keys17:logicKeys16;
 if(n!==keys.length||!keys.every(k=>Object.hasOwn(v,k)&&logicValue15(v[k],k)))return null;
 return {...logicExtraDefaults16,...v}
}
function logicValid15(v){return !!logicUpgrade16(v)}
function logicForDraft19(values){
 const v=logicUpgrade16(values);
 if(v){v.mix17=logicExtraDefaults16.mix17;v.duty17=logicExtraDefaults16.duty17}
 return v
}
function logicCurrent15(){
 const row=clone(db.logic15?.at(-1)||logicInitial15);
 row.values=logicForDraft19(row.values)||clone(logicInitial15.values);
 return row
}
function logicLogValid15(data){
 return data.logic15===undefined||Array.isArray(data.logic15)&&data.logic15.every((row,i)=>row&&row.version===i+2&&logicValid15(row.values)&&Number.isSafeInteger(row.at)&&row.at>0&&row.at<=8640000000000000&&typeof row.source==='string'&&typeof row.reason==='string')
}
function logicLabel16(k){
 if(k==='greenReserve')return 'Резерв на зелёную';
 if(k==='yellowReserve')return 'Резерв на жёлтую';
 return logicDefs15[k][0]
}
function logicDisplay16(k,v){
 if(k==='mix17')return v===-1?'Авто':number(v)+'% автономно';
 if(k==='duty17')return v?'раздельно':'можно совмещать';
 if(logicSwitch16.has(k))return v?'вкл.':'выкл.';
 if(logicSelect16[k])return logicSelect16[k].find(([n])=>n===v)?.[1]||'—';
 if(v===0&&['maxStops16','maxTrip16','maxSiteDevices16','maxHours16','reserveKm16','budget16'].includes(k))return 'без лимита';
 return Number.isFinite(v)?number(v):'—'
}
function logicDiff15(before,after){
 const a=logicUpgrade16(before)||before,b=logicUpgrade16(after)||after;
 return logicEditable17.filter(k=>a[k]!==b[k]).map(k=>logicLabel16(k)+' · '+logicDisplay16(k,a[k])+' → '+logicDisplay16(k,b[k]))
}
function logicCommit15(values,reason,source='Вручную'){
 const next=logicForDraft19(values);
 if(!next||readError||!storable){toast('Не удалось сохранить правила. Проверьте значения и доступ к хранилищу.');return false}
 const was=logicCurrent15();
 const diff=logicDiff15(was.values,next);
 if(!diff.length){toast('Правила не изменились');return false}
 const entry={at:Date.now(),version:was.version+1,values:next,source:String(source),reason:String(reason||'').trim().slice(0,1200)};
 (db.logic15??=[]).push(entry);persist();
 if(!storable){db.logic15.pop();persist();toast('Недостаточно места для новой версии.');return false}
 toast('Версия '+entry.version+' сохранена для новых смен');return true
}
const logicGroups16=[
 ['sliders-horizontal','Подбор локаций',[
  ['priorityMode16','Учитываем требования заказа и ручной выбор.'],
  ['greenFirst16','Преимущество у площадок с опытом съёмок.'],
  ['selfFirst16','В первую очередь выбираются самостоятельные партнёры. Класс задаётся в карточке локации.'],
  ['greenOnly16','Жёлтые останутся в резерве.'],
  ['minYield16','Заявленная выработка за смену. При 0 фильтр выключен.']
 ]],
 ['users-round','Состав бригады',[
  ['smallCrew','Операторов на выезд.'],['mediumCrew','Операторов на выезд.'],
  ['largeCrew','Учитываем и минимум из карточки площадки.'],
  ['setup','Операторы настраивают устройства параллельно.'],
  ['maxStops16','0 — без дополнительного лимита.'],
  ['late16','Предупреждать о задержках от этого порога. 0 — выключить.']
 ]],
 ['cpu','Устройства и сбор',[
  ['fleet16','По умолчанию для новой смены.'],
  ['maxSiteDevices16','С учётом вместимости и числа работников. 0 — без лимита.'],
  ['maxHours16','Ограничивает план записи. 0 — без лимита.'],
  ['accept16','Прогноз после проверки качества.']
 ]],
 ['shield-check','Резерв и замены',[
  ['greenReserve','Сколько жёлтых подготовить на одну зелёную.'],
  ['yellowReserve','Сколько жёлтых подготовить на одну жёлтую.'],
  ['strictReserve16','При нехватке запретить утверждение. Иначе показать предупреждение.'],
  ['aiRoutes16','При сбое подключённая модель сравнит допустимые замены. Без неё сработают правила.']
 ]],
 ['circle-check-big','Стоимость и согласование',[
  ['pay16','Если в HR нет личной ставки.'],
  ['taxi16','Расходы на переезды операторов.'],
  ['budget16','Сбор, работа команды и дорога. 0 — без лимита.'],
  ['minCover16','Условие утверждения смены. 0 — без проверки.'],
  ['reviewDays16','Через сколько закрытых дней запрашивать советы по правилам.']
 ]]
];
function logicField16(k,hint,v){
 const [label,min,max,step]=logicDefs15[k],id='logic16_'+k;
 const attrs='id="'+id+'" aria-label="'+esc(label)+'" aria-describedby="'+id+'_hint"';
 const control=logicSwitch16.has(k)?'<input name="'+k+'" type="checkbox" role="switch" '+attrs+(v?' checked':'')+'>':
  logicSelect16[k]?sel(k,logicSelect16[k],v,undefined,attrs+' required'):
   inp(k,v,'','type="number" '+attrs+' min="'+min+'" max="'+max+'" step="'+step+'" required');
 const dot=k==='greenReserve'?dotStatus('green'):k==='yellowReserve'?dotStatus('yellow'):'';
 return '<label class="logicField16" for="'+id+'"><span><b>'+dot+esc(label)+'</b><small id="'+id+'_hint">'+esc(hint)+'</small></span>'+control+'</label>'
}
function logicHistory16(current){
 const rows=[logicInitial15,...(db.logic15||[])];
 return rows.map((t,i)=>{
  const diff=i?logicDiff15(rows[i-1].values,t.values):logicEditable17.map(k=>logicLabel16(k)+' · '+logicDisplay16(k,t.values[k]));
  if(i){
   const prior=logicUpgrade16(rows[i-1].values),saved=logicUpgrade16(t.values);
   for(const k of ['mix17','duty17'])if(prior[k]!==saved[k]){
    diff.push('Архив · '+logicLabel16(k)+' · '+logicDisplay16(k,prior[k])+' → '+logicDisplay16(k,saved[k]))
   }
  }
  const now=t.version===current.version;
  return '<details class="logicRev15" '+(now&&i?'open':'')+'><summary>'+ico('chevron-right',14)+'<b>Версия '+t.version+'</b><span>'+esc(t.source)+'</span>'+(now?'<small>Текущая</small>':'')+'<span class="spacer"></span><time>'+(t.at?esc(pretty(t.at)):'')+'</time></summary>'+
   '<div>'+(diff.length?'':'<p>Архивные параметры расчёта.</p>')+diff.map(s=>'<p>'+esc(s)+'</p>').join('')+(t.reason?'<p class="logicWhy15">'+esc(t.reason)+'</p>':'')+(now?'':btn('logic15Revert',t.version,ico('rotate-ccw',14)+'Вернуть эти настройки','txt link'))+'</div></details>'
 }).reverse().join('')
}
function logicFixed16(){
 const items=['Точный GPS, подписанный меморандум и действующее право на сбор для выезда.',
  'Красные площадки исключены из плана и резерва.','Рабочий график HR и занятость оператора в других заказах.',
  'Один процесс на площадку за смену.','Фото площадки до подтверждения старта записи.',
  'Часы записи и принятые клиентом часы учитываются отдельно.'];
 return '<section class="logicStatic16"><h3>'+ico('lock-keyhole',15)+'Обязательные условия</h3><ul>'+items.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul></section>'
}
function logicPage15(){
 const current=logicCurrent15(),v=current.values;
 const sections=logicGroups16.map(([icon,title,items],i)=>
  '<details class="logicGroup16"'+(i===0?' open':'')+'><summary>'+ico('chevron-right',13)+ico(icon,15)+'<b>'+esc(title)+'</b><span>'+items.length+'</span></summary>'+
  '<div>'+items.map(([k,hint])=>logicField16(k,hint,v[k])).join('')+'</div></details>').join('');
 return header('Логика планирования',null,null,'<span class="opTag15">Версия '+current.version+'</span>')+
  '<div class="bodyScroll logic15"><div class="logicWrap15"><main>'+
  '<h2>Правила для новых смен</h2><p>Действуют для всех заказов. Сохранённые смены и их резерв остаются на прежней версии.</p>'+
  '<label class="logicSearch16">'+ico('search',14)+'<input id="logicSearch16" type="search" autocomplete="off" aria-label="Найти правило" placeholder="Найти правило"><span id="logicCount16" aria-live="polite">'+logicEditable17.length+'</span></label>'+
  '<form id="logicForm15" data-version="'+current.version+'">'+sections+
  '<p id="logicEmpty16" hidden>Правила не найдены. Измените запрос.</p>'+
  '<div class="logicSave16"><input type="text" maxlength="300" name="reason" aria-label="Причина изменения правил" placeholder="Причина изменения, если нужна">'+
  '<div class="logicButtons15">'+btn('logic15Reset','','Отменить изменения','txt')+'<span class="spacer"></span><button class="btn violet" type="submit">Сохранить правила</button></div></div></form>'+
  '<h3 id="logicLog15">'+ico('history',16)+'История изменений</h3>'+logicHistory16(current)+'</main>'+
  '<aside><section class="logicExample15" id="logicExample15">'+logicExample15(v)+'</section>'+advicePanel15()+logicFixed16()+'</aside></div></div>'
}
function logicExample15(v){
 return '<b>'+ico('cpu',15)+'Парк на смену · '+count(v.fleet16,'устройство','устройства','устройств')+'</b>'+
  '<p>План и симулятор берут класс партнёра из раздела «Локации» для каждой категории L2.</p>'+
  '<p>Для классов A и B оператор уезжает после настройки. Для класса C он остаётся до конца записи.</p>'
}
function logicRead15(form){
 const values=logicCurrent15().values;
 for(const k of logicEditable17){
  const el=form.elements.namedItem(k);
  values[k]=logicSwitch16.has(k)?Number(el.checked):logicSelect16[k]?Number(el.value):el.valueAsNumber
 }
 return values
}
function logicRestore17(previous){
 const next=logicForDraft19(previous),current=logicCurrent15().values;
 for(const k of logicRoad17)next[k]=current[k];
 return next
}
function logicAction15(a,k){
 if(a==='logic15Open'){go('planning',{opLogic:true});adviceMaybe15();return}
 if(!f.opLogic||view!=='planning')return;
 if(a==='logic15Reset'){
  if($('#logicForm15')?.dataset.dirty==='1')return askInline('Отменить несохранённые изменения правил?','Не сохранять',()=>render(),'discard');
  return render()
 }
 if(a==='logic15Revert'){
  const prev=[logicInitial15,...(db.logic15||[])].find(t=>t.version===+k);
  if(prev)askInline('Использовать правила версии '+prev.version+' для новых смен? В истории останется и текущая версия.','Восстановить',()=>{
   if(logicCommit15(logicRestore17(prev.values),'Возврат к версии '+prev.version,'Восстановление'))render()
  },'restore')
 }
}
function logicFilter16(search){
 const words=fold(search.value).split(' ').filter(Boolean);
 let count=0;
 for(const section of $$('.logicGroup16')){
  const title=$('summary b',section).textContent;
  let shown=0;
  for(const row of $$('.logicField16',section)){
   const key=$('[name]',row).name,text=fold(title+' '+row.textContent+' '+logicLabel16(key));
   row.hidden=!words.every(w=>text.includes(w));
   if(!row.hidden)shown++
  }
  count+=shown;
  $('summary span',section).textContent=shown;
  section.hidden=!shown;
  if(words.length){
   if(section.dataset.wasOpen===undefined)section.dataset.wasOpen=section.open?'1':'0';
   section.open=!!shown
  }else if(section.dataset.wasOpen!==undefined){
   section.open=section.dataset.wasOpen==='1';delete section.dataset.wasOpen
  }
 }
 $('#logicCount16').textContent=count;$('#logicEmpty16').hidden=!!count
}
document.addEventListener('invalid',e=>{
 const group=e.target.closest?.('#logicForm15 .logicGroup16');
 if(!group)return;
 const search=$('#logicSearch16');
 if(search.value){search.value='';logicFilter16(search)}
 group.open=true
},true);
document.addEventListener('input',e=>{
 if(e.target.id==='logicSearch16')return logicFilter16(e.target);
 const form=e.target.closest?.('#logicForm15');if(!form)return;
 const values=logicRead15(form);
 form.dataset.dirty=logicDiff15(logicCurrent15().values,values).length||form.elements.namedItem('reason').value?'1':'0';
 $('#logicExample15').innerHTML=logicValid15(values)?logicExample15(values):'Проверьте диапазон значений.'
});
document.addEventListener('submit',e=>{
 if(e.target.id!=='logicForm15')return;
 e.preventDefault();
 const form=e.target;
 if(+form.dataset.version!==logicCurrent15().version)return toast('Правила изменились. Откройте текущую версию.');
 if(logicCommit15(logicRead15(form),form.elements.namedItem('reason').value))render()
});

