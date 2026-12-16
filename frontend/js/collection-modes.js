/* Each L2 at a venue inherits the default collection settings unless the
   local team explicitly specifies different supervision or yield. */
const modeDefs11={
 high:['A · Самостоятельно > 5 ч','Партнёр работает самостоятельно. Одно устройство записывает более 5 часов за смену.','zap'],
 short:['B · Самостоятельно < 5 ч','Партнёр работает самостоятельно. Одно устройство записывает менее 5 часов за смену.','clock-3'],
 assisted:['C · С сопровождением','Оператор остаётся на площадке и следит за записью всю смену.','user-round'],
 unknown:['Не указан','Для самостоятельного сбора укажите часы. Если оператор остаётся на площадке, выберите C.','circle-dashed']
};
// Keep the stored dispatch bands unchanged. In older plans 'high' also
// covered exactly five hours. That case is independent but has no A/B class.
const partnerDefs28={...modeDefs11,boundary:['Без класса · ровно 5 ч','Партнёр работает самостоятельно. При ровно 5 часах класс A или B не назначается.','circle-dashed']};
function partnerClass28(l,i){
 const mode=modeKey11(l,i);
 return mode==='high'&&collection19(l,i)?.hours===5?'boundary':mode
}
const partnerJob28=j=>j.partnerClass==='boundary'&&j.mode==='high'?partnerDefs28.boundary[0]:
 j.mode==='high'&&!j.partnerClass?'Самостоятельно · уточнить класс':modeDefs11[j.mode]?.[0]||'Класс не указан';
const partnerKeys28=['high','short','assisted','boundary','unknown'];
const modeOptions11=()=>partnerKeys28.map(k=>[k,partnerDefs28[k][0]]);
const modeBand11=h=>h>=5?'high':'short';
function validCollection19(c){
 if(!c||typeof c!=='object'||Array.isArray(c))return false;
 const {hours:h,type,band}=c;
 if(h!==null&&!(Number.isFinite(h)&&h>=0&&h<=24&&Math.abs(h*100-Math.round(h*100))<1e-7))return false;
 if(type==='assisted')return band==='';
 return type==='self'&&(h===null?['high','short'].includes(band):band==='')
}
function validMode11(l){
 if(l.collection!==undefined&&!validCollection19(l.collection))return false;
 const by=l.collectionByL2;
 return by===undefined||!!by&&typeof by==='object'&&!Array.isArray(by)&&Array.isArray(l.cats)&&
  Object.entries(by).every(([key,c])=>String(+key)===key&&Number.isInteger(+key)&&!!TAX[+key]&&l.cats.includes(+key)&&validCollection19(c))
}
function collection19(l,l2){
 if(l2!=null&&l2!==''&&l?.collectionByL2&&Object.hasOwn(l.collectionByL2,l2))return l.collectionByL2[l2];
 return l?.collection
}
function modeKey11(l,l2){
 // Array.map passes the row index as the second argument. It is not an L2.
 const c=collection19(l,Array.isArray(arguments[2])?null:l2);
 if(!validCollection19(c))return 'unknown';
 return c.type==='assisted'?'assisted':c.hours==null?c.band:modeBand11(c.hours)
}
// A site-level badge must not imply a shared mode if processes differ.
function displayMode19(l,l2){
 if(l2==null&&l?.collectionByL2&&l.cats?.length){
  l2=l.cats[0];
  const mode=modeKey11(l,l2),hours=collection19(l,l2)?.hours;
  if(l.cats.some(i=>modeKey11(l,i)!==mode||collection19(l,i)?.hours!==hours))return 'mixed'
 }
 return l2
}
function modeLabel11(l,l2){
 const i=displayMode19(l,l2);
 if(i==='mixed')return 'По категориям L2';
 const k=partnerClass28(l,i);
 return k==='unknown'?'':partnerDefs28[k][0]
}
const modeRank11=(l,l2)=>Object.keys(modeDefs11).indexOf(modeKey11(l,l2));
function modeMetric11(l,l2){
 const i=displayMode19(l,l2),h=i==='mixed'?null:collection19(l,i)?.hours;
 return h==null?'':number(h)+' ч/устр. за смену'
}
function modeText11(l,l2){
 const i=displayMode19(l,l2);
 if(i==='mixed')return l.cats.map(k=>TAX[k][1]+' · '+modeText11(l,k)).join(' / ');
 return [modeLabel11(l,i)||'Не указан',modeMetric11(l,i)].filter(Boolean).join(' · ')
}
function modeBadge11(l,l2){
 const i=displayMode19(l,l2);
 if(i==='mixed')return '<span class="modeTag11" title="'+esc(modeText11(l))+'">'+ico('layers',13)+'<span>По категориям L2</span></span>';
 const k=partnerClass28(l,i);
 if(k==='unknown')return '';
 const [label,hint,icon]=partnerDefs28[k];
 return '<span class="modeTag11 '+k+'" title="'+esc([hint,modeMetric11(l,i)].filter(Boolean).join(' · '))+'">'+ico(icon,13)+'<span>'+esc(label)+'</span></span>'
}
function modeButton11(l,css,l2){
 const metric=modeMetric11(l,l2);
 const body=modeBadge11(l,l2)||'<span class="modeTag11 unknown">'+ico('circle-dashed',13)+'Не указан</span>';
 return btn('modeEdit11',l.id,'<span>'+body+(metric?'<small>'+esc(metric)+'</small>':'')+'</span>'+(css==='propbtn'?ico('pencil',12):''),css+' modeBtn11','Класс партнёра · '+modeText11(l,l2)+' · '+l.name)
}
function modeRow19(l,i){
 const base=i==null,c=base?l.collection:l.collectionByL2?.[i];
 const k=c?partnerClass28({collection:c}):base?'unknown':'inherit';
 const suffix=base?'':'_'+i,label=base?'Класс партнёра':TAX[i][1];
 const choices=base?modeOptions11():[['inherit','Как на локации'],...modeOptions11().filter(([k])=>k!=='unknown')];
 return '<div class="modeFields11 span2"'+(base?'':' data-mode-l2="'+i+'"')+'>'+
 field(esc(label),sel('collectionMode'+suffix,choices,k,undefined,'aria-label="'+esc(base?label:'Класс партнёра · '+label)+'"'))+
 field(base?'Часов на устройство за смену':'Часов на устройство',inp('collectionHours'+suffix,String(c?.hours??'').replace('.',','),k==='inherit'?'Как на локации':'По желанию',
  'aria-label="Часов на устройство за смену'+(base?'':' · '+esc(label))+'" inputmode="decimal" autocomplete="off" maxlength="8" '+(k==='inherit'?'disabled':'')))+
 '<small class="modeHint11 span2" aria-live="polite">'+(base?esc(partnerDefs28[k][1]):'')+'</small></div>'
}
function modeFields11(l){
 const cats=l.cats||[],custom=!!Object.keys(l.collectionByL2||{}).length;
 return modeRow19(l)+'<details class="modeCats19 span2"'+(custom?' open':cats.length<2?' hidden':'')+'>'+
 '<summary>Класс по категориям L2</summary><p>Для отдельных категорий можно изменить класс и часы. План и симулятор учтут эти отличия.</p>'+
 cats.map(i=>modeRow19(l,i)).join('')+'</details>'
}
function readMode11(d){
 const k=d.collectionMode;
 if(!Object.hasOwn(partnerDefs28,k))return {error:'Выберите класс партнёра из списка.'};
 const raw=String(d.collectionHours??'').trim().replace(',','.');
 const hours=raw===''?null:Number(raw);
 if(hours!==null&&(!/^\d{1,2}(?:\.\d{1,2})?$/.test(raw)||hours>24))return {error:'Укажите от 0 до 24 часов за смену, максимум два знака после запятой.'};
 if(k==='unknown'&&hours===null)return {};
 if(k==='boundary'&&hours!==5)return {error:'Для этого варианта укажите ровно 5 часов.'};
 const self=k!=='assisted';
 if(self&&k!=='unknown'&&hours!==null&&hours!==5&&modeBand11(hours)!==k)return {error:'Часы не соответствуют классу. Уточните среднее или очистите поле часов.'};
 return {collection:{type:self?'self':'assisted',hours,band:self&&hours===null?k:''}}
}
function readModes19(d,cats,old){
 const data=Object.hasOwn(d,'collectionMode')?readMode11(d):{collection:old?.collection};
 if(data.error)return {...data,field:'collectionHours'};
 const by={};
 for(const i of cats){
  const key='collectionMode_'+i,hours='collectionHours_'+i;
  if(!Object.hasOwn(d,key)){
   if(old?.collectionByL2?.[i])by[i]=old.collectionByL2[i];
   continue
  }
  if(d[key]==='inherit')continue;
  const row=readMode11({collectionMode:d[key],collectionHours:d[hours]});
  if(!row.collection)return {error:TAX[i][1]+' · '+(row.error||'Выберите класс или «Как на локации».'),field:hours};
  by[i]=row.collection
 }
 if(Object.keys(by).length)data.collectionByL2=by;
 return data
}
function applyModes19(l,data){
 for(const key of ['collection','collectionByL2']){
  if(data[key])l[key]=data[key];else delete l[key]
 }
}
function modeChanges19(a,b){
 const changes=[];
 const describe=(c,base)=>c?modeText11({collection:c}):base?'Не указан':'Как на локации';
 function compare(name,prev,next,base=false){
  const one=describe(prev,base),two=describe(next,base);
  if(one!==two)changes.push(name+' · '+one+' → '+two)
 }
 compare('Класс партнёра',a.collection,b.collection,true);
 for(const key of uniq([...Object.keys(a.collectionByL2||{}),...Object.keys(b.collectionByL2||{})]))
  compare(TAX[key][1],a.collectionByL2?.[key],b.collectionByL2?.[key]);
 return changes.join(', ')
}
function bindModeRow19(box,select,input,base){
 function sync(event){
  const label=$('.modeHint11',box),inherit=select.value==='inherit';
  if(!base)input.placeholder=inherit?'Как на локации':'По желанию';
  if(event.target===select){
   if(inherit||select.value==='unknown')input.value='';
   if(select.value==='boundary')input.value='5';
   if(['high','short'].includes(select.value)&&Number(input.value.replace(',','.'))===5)input.value=''
  }
  const text=input.value.trim().replace(',','.');
  if(event.target===input&&select.value!=='assisted'&&!inherit){
   if(/^\d{1,2}(?:\.\d{1,2})?$/.test(text)&&+text<=24)select.value=+text===5?'boundary':modeBand11(+text);
   if(base&&!text&&select.value==='boundary')select.value='unknown'
  }
  input.disabled=inherit;
  const {error}=inherit?{}:readMode11({collectionMode:select.value,collectionHours:text});
  label.textContent=error||(base||select.value==='boundary'?partnerDefs28[select.value][1]:'');
  label.classList.toggle('modeWarning11',!!error);
  if(error)input.setAttribute('aria-invalid','true');else input.removeAttribute?.('aria-invalid');
 }
 select.addEventListener('change',sync);
 input.addEventListener('input',sync)
}
function bindMode11(form){
 const select=form?.elements?.collectionMode,input=form?.elements?.collectionHours;
 if(!select||!input)return;
 bindModeRow19(form,select,input,true);
 if(form.querySelectorAll)for(const row of $$('[data-mode-l2]',form))bindModeRow19(row,$('select',row),$('input',row),false)
}
// Keep unsaved category settings when the L1/L2 coverage changes.
function syncModeCats19(cats){
 const box=$('.modeCats19',menu);
 if(!box||!box.querySelectorAll)return;
 for(const row of $$('[data-mode-l2]',box))if(!cats.includes(+row.dataset.modeL2))row.remove();
 for(const i of cats)if(!$('[data-mode-l2="'+i+'"]',box)){
  box.insertAdjacentHTML('beforeend',modeRow19(findLoc(edit.id)||{},i));
  const row=box.lastElementChild;
  bindModeRow19(row,$('select',row),$('input',row),false)
 }
 box.hidden=cats.length<2&&!$$('select',box).some(el=>el.value!=='inherit')
}
function modeError19(form,data){
 const field=form?.elements?.[data.field];
 if(!field)return;
 const details=field.closest?.('.modeCats19');
 if(details)details.open=true;
 const hint=$('.modeHint11',field.closest('.modeFields11'));
 hint.textContent=data.error;hint.classList.add('modeWarning11');
 field.focus()
}
/* Reuse the existing inline edit surface, including its leave guard. */
function modeEdit11(key,el){
 const l=findLoc(key),anchor=el?.closest('.prop,.locrow');
 if(!l||!anchor)return;
 const form=document.createElement('form');
 form.className='rate5 modeEdit11';
 form.setAttribute('aria-label','Класс партнёра · '+l.name);
 form.trigger=el;
 form.innerHTML=modeFields11(l)+'<div class="rate5bottom"><button type="button" class="txt" data-cancel>Отмена</button><button type="submit" class="btn violet">Сохранить</button></div>';
 anchor.after(form);
 bindMode11(form);
 form.addEventListener('input',()=>{form.dirty5=true;clearCheck5()});
 $('[data-cancel]',form).addEventListener('click',dismissRate12);
 form.addEventListener('submit',e=>{
  e.preventDefault();e.stopPropagation();
  const data=readModes19(Object.fromEntries(new FormData(form)),l.cats,l);
  if(data.error)return modeError19(form,data);
  const changes=modeChanges19(l,data);
  if(!changes)return closeInlineRate();
  applyModes19(l,data);
  log('loc',l.id,l.name,'Класс партнёра изменён',changes);
  if(f.mode&&!filtered().some(site=>site.id===l.id))f.mode='';
  groupRows=null;commit('Класс партнёра сохранён')
 });
 form.elements.collectionMode.focus({preventScroll:true});
 form.scrollIntoView({block:'nearest',inline:'nearest'})
}

/* One country limit for search, order coverage, cost and the saved request. */
function builderCountry11(o){
 const active=UZregions();
 const rows=active.map(c=>[c,countryName(c)]);
 const other=countryChoices.filter(([c])=>!active.includes(c));
 return '<select id="buildCountry11" aria-label="Страна заказа" title="Страна для подбора и расчёта всего заказа">'+
   opts(rows,o.country,'Все страны')+'<optgroup label="Другие страны">'+opts(other,o.country)+'</optgroup></select>'
}
function outsideCountry11(o){
 if(!o.country)return [];
 const fixed=uniq([...o.locationIds,...o.requirements.map(r=>r.siteId).filter(Boolean)]);
 return fixed.map(findLoc).filter(l=>l&&l.country!==o.country)
}
function orderSiteSearch11(){
 const q=fold($('#pickSearch',menu)?.value),c=$('[name=ocountry]',menu)?.value;
 const rows=$$('.ordSites .transfer',menu);let n=0;
 for(const row of rows){
  const input=$('[name=osite]',row),other=c&&findLoc(input.value)?.country!==c;
  row.hidden=(!input.checked&&other)||!fold(row.textContent).includes(q);
  row.classList.toggle('wrongCountry11',!!other);
  if(!row.hidden)n++
 }
 const hint=$('#noSites11',menu);if(hint)hint.hidden=!!n
}
function orderScope11(o){
 const select=$('#buildCountry11');
 if(select)select.value=o.country;
 const tools=$('#deskTools8');if(!tools)return;
 let note=$('#conflictCountry11');
 const mismatch=outsideCountry11(o);
 if(!mismatch.length){note?.remove();return}
 if(!note){
  tools.insertAdjacentHTML('beforeend','<div id="conflictCountry11" role="status"></div>');
  note=$('#conflictCountry11')
 }
 note.innerHTML='<span>'+ico('circle-alert',13)+'За пределами выбранной страны — '+esc(mismatch.slice(0,2).map(l=>l.name).join(', '))+(mismatch.length>2?' и ещё '+(mismatch.length-2):'')+'. Измените страну или снимите привязку.</span>'+btn('ordLiveAllCountries','','Все страны','txt link')
}
function setOrderCountry11(code){
 const control=$('[name=ocountry]',menu),city=$('[name=ocity]',menu);
 if(!control||!city||code&&!allCodes.includes(code))return;
 control.value=code;
 // A deliberate change of geography must not leave an incompatible city hidden.
 const same=code&&db.locs.some(l=>l.country===code&&fold(l.city)===fold(city.value));
 if(!same)city.value='';
 inForm=true;clearCheck5();const err=$('.err',menu);if(err)err.hidden=true;
 ordRefresh()
}

