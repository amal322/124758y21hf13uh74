/* The crew travels to the site. Site workers and devices are counted separately. */
const roomSizes13={small:'Маленькое',medium:'Среднее',large:'Большое'};
const siteSize13=l=>typeof l?.roomSize==='string'&&Object.hasOwn(roomSizes13,l.roomSize)?roomSizes13[l.roomSize]:'';
function validRoom13(l){
 if(l.roomSize===undefined||l.roomSize==='')return l.crew===undefined;
 return !!siteSize13(l)&&(l.crew===undefined||Number.isSafeInteger(l.crew)&&l.crew<=99999&&(l.roomSize==='large'?l.crew>=2:l.crew===1))
}
function siteCrew13(l){
 if(!siteSize13(l)||!validRoom13(l))return null;
 return l.roomSize==='large'?(l.crew??2):1
}
const crewCaption13=n=>n===null?'Состав не указан':count(n,'оператор','оператора','операторов');
const siteOperators13=l=>crewCaption13(siteCrew13(l));
const roomText13=l=>siteSize13(l)?siteSize13(l)+' · '+siteOperators13(l):'';
function roomButton13(l,css){
 const body=siteSize13(l)?esc(siteSize13(l))+'<small>'+esc(siteOperators13(l))+'</small>':'<span class="muted">Не указано</span>';
 return btn('editRoom13',l.id,'<span>'+body+'</span>'+(css==='propbtn'?ico('pencil',12):''),css+' roomBtn13','Размер помещения и наши операторы · '+(roomText13(l)||'Указать')+' · '+l.name)
}
function roomHint13(size){
 if(size==='large')return 'На выезд нужны минимум два наших оператора. Работников площадки укажите в процессах.';
 if(size)return 'На выезд нужен один наш оператор. Работников площадки укажите в процессах.';
 return 'Выберите размер помещения, чтобы определить, сколько операторов отправить на выезд.'
}
function roomFields13(l){
 const large=l.roomSize==='large';
 return '<div class="modeFields11 roomFields13 span2">'+
 field('Размер помещения',sel('roomSize',Object.entries(roomSizes13),l.roomSize,'Не указан','aria-label="Размер помещения"'))+
 field('Наши операторы на выезд',inp('crew',siteCrew13(l)??'','—','type="number" step="1" max="99999" inputmode="numeric" aria-label="Наши операторы на выезд" '+(large?'min="2" required':'min="1" disabled')))+
 '<small class="roomHint13 span2" aria-live="polite">'+roomHint13(l.roomSize)+'</small></div>'
}
function readRoom13(d){
 if(d.roomSize==='')return {roomSize:''};
 if(!siteSize13(d))return {field:'roomSize',error:'Выберите размер помещения из списка.'};
 const raw=String(d.crew??'').trim();
 const room={roomSize:d.roomSize,crew:d.roomSize==='large'?Number(raw):1};
 if(!validRoom13(room)||d.roomSize==='large'&&!/^\d+$/.test(raw))return {field:'crew',error:'Укажите целое число операторов от 2 до 99 999.'};
 return room
}
function applyRoom13(l,data){
 if(data.roomSize){l.roomSize=data.roomSize;l.crew=data.crew}
 else{delete l.roomSize;delete l.crew}
}
function bindRoom13(form){
 const select=form?.elements?.roomSize,input=form?.elements?.crew;
 if(!select||!input)return;
 const hint=$('.roomHint13',form);
 let largeCrew=select.value==='large'?input.value:'2';
 function display(){
  const {error}=readRoom13({roomSize:select.value,crew:input.value});
  hint.textContent=error||roomHint13(select.value);
  hint.classList.toggle('invalid',!!error);
  if(error)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid')
 }
 select.addEventListener('change',()=>{
  const large=select.value==='large';
  input.value=large?largeCrew:(select.value?'1':'');
  input.disabled=!large;input.required=large;input.min=large?'2':'1';
  display()
 });
 input.addEventListener('input',()=>{
  if(select.value==='large')largeCrew=input.value;
  display()
 })
}
function roomEditor13(key,el){
 const l=findLoc(key),anchor=el?.closest('.prop,.locrow');
 if(!l||!anchor)return;
 const form=document.createElement('form');
 form.className='rate5 roomEdit13';
 form.noValidate=true;
 form.setAttribute('aria-label','Размер помещения и состав выезда · '+l.name);
 form.trigger=el;
 form.innerHTML=roomFields13(l)+'<div class="rate5bottom"><button type="button" class="txt" data-cancel>Отмена</button><button type="submit" class="btn violet">Сохранить</button></div>';
 anchor.after(form);
 bindRoom13(form);
 form.addEventListener('input',()=>{form.dirty5=true;clearCheck5()});
 $('[data-cancel]',form).addEventListener('click',dismissRate12);
 form.addEventListener('submit',e=>{
  e.preventDefault();e.stopPropagation();
  const data=readRoom13(Object.fromEntries(new FormData(form)));
  if(data.error){
   const hint=$('.roomHint13',form);
   hint.textContent=data.error;hint.classList.add('invalid');
   form.elements[data.field].focus();return
  }
  const before=roomText13(l);
  if(before===roomText13(data))return closeInlineRate();
  applyRoom13(l,data);
  log('loc',l.id,l.name,'Помещение и состав выезда', (before||'Не указано')+' → '+(roomText13(l)||'Не указано'));
  if(f.roomSize&&f.roomSize!==(l.roomSize||'unknown'))f.roomSize='';
  if(f.crew&&f.crew!==String(siteCrew13(l)??'unknown'))f.crew='';
  groupRows=null;commit('Параметры выезда сохранены')
 });
 form.elements.roomSize.focus({preventScroll:true});
 form.scrollIntoView({block:'nearest',inline:'nearest'})
}

