/* A draft may have an incomplete customer, unset hours and partial requirements.
   Keep it out of matching, scheduling and customer records until submission. */
let recentTimer12,restoring12=false;
function activeDraft12(){
 return fly==='order'?edit?.draftId12||'':view==='orders'&&intakeShown9()?draftIntake9.key||'':''
}
function recentEntries12(){
 const drafts=db.drafts12||[],editing=new Set(drafts.map(d=>d.order?.id).filter(Boolean));
 const rows=drafts.map(d=>{
  const o=d.order, h=o?.requirements?.reduce((n,r)=>n+Math.round(r.hours*100),0)/100;
  const title=(o?.client||d.client||'').trim()||String(o?.briefDoc?.overview||o?.briefText||d.text||d.file||'').trim().split('\n')[0].slice(0,66)||o?.requirements?.map(shortReq8).find(Boolean)||'Новый заказ';
  const desc=o?.sourceSlack?'Slack':o?.briefFile||d.file?'Файл':o?.briefText||d.text?'Текст':'Конструктор';
  return {kind:'draft',at:d.at,id:d.id,title:title+(h>0?' · '+hr7(h):''),subtitle:(o?.id?'Правки':'Черновик')+' · '+desc}
 });
 const dates=new Map;
 for(const ev of db.events||[])if(ev.type==='order'&&!dates.has(ev.id))dates.set(ev.id,Date.parse(ev.at));
 for(const o of db.orders)if(!o.plan&&o.stage!=='active'&&!editing.has(o.id)){
  rows.push({kind:'order',id:o.id,title:o.name,subtitle:orderStages7[o.stage||'draft'],at:dates.get(o.id)||0})
 }
 return rows.sort((a,b)=>b.at-a.at)
}
function validDrafts12(x){
 if(x.drafts12===undefined)return true;
 const list=x.drafts12,txt=(s,n)=>typeof s==='string'&&s.length<=n, key=s=>txt(s,120)&&/^[a-z0-9_-]+$/i.test(s);
 const refs=arr=>Array.isArray(arr)&&arr.every(key);
 const num=v=>v==null||Number.isFinite(v);
 if(!Array.isArray(list)||new Set(list.map(d=>d?.id)).size!==list.length)return false;
 return list.every(d=>{
  if(!d||!key(d.id)||!Number.isSafeInteger(d.at)||d.at<0)return false;
  if(d.kind==='intake')return d.order==null&&txt(d.text,100000)&&txt(d.client,120)&&txt(d.file,500)&&(d.original===undefined||txt(d.original,100000));
  const o=d.order;
  if(d.kind!=='form'||!o||o.plan!=null||!['draft','review',undefined].includes(o.stage)||o.id!==''&&!key(o.id)||!refs(o.locationIds)||!Array.isArray(o.requirements)||o.requirements.length>TAX.length)return false;
  if(!validSource8(o)||!validBriefDoc9(o)||!txt(o.client,120)||!txt(o.owner,120)||!txt(o.note,1600)||!txt(o.city,90)||!txt(o.due,20)||!(o.country===''||allCodes.includes(o.country))||![o.siteLimit,o.maxRate,o.hoursPerDevice].every(num))return false;
  if(!['cat','loc','brief','calc'].includes(d.mode)||!['manual','capacity','equal'].includes(d.method)||!txt(d.total,100)||!Array.isArray(d.flags)||d.flags.length!==o.requirements.length||!txt(d.base||'',100))return false;
  return o.requirements.every((r,i)=>r&&typeof r.l1==='string'&&(!r.l1||TAX.some(t=>t[0]===r.l1))&&(r.l2==null||Number.isInteger(r.l2)&&TAX[r.l2]?.[0]===r.l1)&&txt(r.topic,140)&&Number.isFinite(r.hours)&&(!r.siteId||key(r.siteId))&&refs(r.preferredIds||[])&&refs(r.excludedIds||[])&&d.flags[i]&&['','L1','L2','one'].includes(d.flags[i].bulk));
 })
}
function draftRev12(o){
 if(!o?.id)return '';
 // An edit must not overwrite a changed or launched order when it is resumed.
 const s=JSON.stringify({...o,stage:undefined});let h=0;
 for(let i=0;i<s.length;i++)h=(Math.imul(h,31)+s.charCodeAt(i))|0;
 return s.length+'-'+h
}
function draftBy12(k){return k&&(db.drafts12||[]).find(d=>d.id===k)}
function updateDraft12(d,key){
 if(!d&&!key)return true;
 const last=draftBy12(key);
 if(d&&last&&storable&&JSON.stringify({...d,at:0})===JSON.stringify({...last,at:0}))return true;
 const rows=db.drafts12||[],idx=key?rows.findIndex(x=>x.id===key):-1;
 if(d&&!validDrafts12({drafts12:[d]}))return false;
 if(!d&&idx<0)return true;
 if(idx!==-1)rows.splice(idx,1);
 if(d)rows.unshift(d);
 db.drafts12=rows;persist();
 refreshRecent12();
 return storable
}
function writeIntake12(){
 const d=draftIntake9;
 if(!d.text.trim()&&!d.client.trim()&&!d.file){
  if(d.key)updateDraft12(null,d.key);
  delete d.key;return
 }
 d.key=d.key||id();
 const ok=updateDraft12({id:d.key,at:Date.now(),kind:'intake',client:d.client,text:d.text,file:d.file.slice(0,500),same:!!d.file&&d.text===d.original,...(d.file&&d.text!==d.original?{original:d.original}:{})},d.key);
 const message=$('#initialNote9');
 if(!ok&&message)message.textContent='Не удалось сохранить черновик. Сохраните копию данных.'
}
function captureForm12(){
 const o=orderFields8(),form=$('#modal',menu),rows=$$('.ordReq',menu);
 // Read unnormalised values as well, e.g. a process equal to a category name.
 const flags=rows.map((row,i)=>{
   const v=name=>$('[name="'+name+'"]',row).value;
   const r=o.requirements[i],sub=v('ol2');
   r.l1=v('ol1');r.l2=sub===''?null:Number(sub);r.topic=v('otopic');
   return {blank:v('ohours')==='',locked:row.dataset.frozen==='true',bulk:row.dataset.add11||'',expanded:!$('.entryFields8',row).hidden}
 });
 const value=k=>form.elements[k].value;
 o.client=value('oclient');o.owner=value('oowner');o.note=value('onote');o.city=value('ocity');
 return {id:edit.draftId12||id(),at:Date.now(),kind:'form',order:o,total:value('ototal'),method:value('omethod'),mode:edit.mode,flags,base:edit.base12||''}
}
function writeForm12(force=false){
 if(fly!=='order'||!edit||restoring12||!$('#ordReqs',menu))return false;
 if(!inForm&&!force)return true;
 const d=captureForm12(),o=d.order;
 const empty=!o.id&&!o.requirements.length&&!o.briefText&&!o.briefDoc?.overview&&!o.client.trim()&&!o.owner.trim()&&!o.city&&!o.due&&!o.locationIds.length&&!o.country&&!o.note&&!d.total&&o.siteLimit==null&&o.hoursPerDevice==null&&o.maxRate==null;
 if(empty){
  if(force){toast('Добавьте клиента, описание или требования.');return false}
  if(edit.draftId12)updateDraft12(null,edit.draftId12);
  return true
 }
 edit.draftId12=d.id;
 const ok=updateDraft12(d,d.id);
 const key=$('[data-act="ordLivePark12"]',menu);
 if(key){
  key.classList.toggle('draftFail12',!ok);
  key.title=ok?'Черновик сохранён на этом устройстве. Закрыть конструктор.':'Не удалось сохранить черновик. Проверьте свободное место в браузере.'
 }
 if(!ok)toast('Не удалось сохранить черновик. Проверьте поля и хранилище браузера.');
 return ok
}
function scheduleDraft12(){
 if(restoring12)return;
 clearTimeout(recentTimer12);recentTimer12=null;
 if(fly==='order'&&inForm){
  const current=edit;recentTimer12=setTimeout(()=>{recentTimer12=null;if(current===edit)writeForm12()},220)
 }else if(!fly&&intakeShown9()){
  const current=draftIntake9;recentTimer12=setTimeout(()=>{recentTimer12=null;if(current===draftIntake9)writeIntake12()},220)
 }
}
function finishDraft12(){
 if(recentTimer12)clearTimeout(recentTimer12);recentTimer12=null;
 if(edit?.draftId12)db.drafts12=(db.drafts12||[]).filter(d=>d.id!==edit.draftId12)
}
function openDraftSetup12(o,source){
 clearTimeout(recentTimer12);recentTimer12=null;
 const d=source?.resume12;
 edit.draftId12=d?.id||(source?.fromLanding?draftIntake9.key:'')||'';
 edit.prior12=draftBy12(edit.draftId12)||d||null;
 edit.base12=d?.base||draftRev12(o);
 const foot=$('.dfoot',menu);
 foot?.insertAdjacentHTML('afterbegin',btn('ordLivePark12','',ico('save',14)+'<span>В черновики</span>','txt draftSave12','Сохранить черновик и закрыть'));
 if(!d){
  if(source?.text||source?.data||source?.client||o&&!o.id){inForm=true;scheduleDraft12()}
  return
 }
 const fields=$('#modal',menu).elements;
 fields.ototal.value=d.total;fields.omethod.value=d.method;
 $$('.ordReq',menu).forEach((row,i)=>{
   const p=d.flags[i];
   freeze8(row,!!p.locked);
   if(p.blank)$('[name="ohours"]',row).value='';
   if(p.bulk){row.dataset.add11=p.bulk;row.dataset.req11=ordKey(o.requirements[i]);row.dataset.hours11=String(o.requirements[i].hours||0)}
   $('.entryFields8',row).hidden=!p.expanded;
   $('.entryLabel8',row).setAttribute('aria-expanded',String(!!p.expanded))
 });
 inForm=false;ordRefresh()
}
function restoreDraft12(k,copy=false){
 let d=draftBy12(k);
 if(!d)return toast('Этот черновик уже закрыт.');
 if(fly==='order'&&activeDraft12()===k)return;
 if(d.kind==='intake'){
  draftIntake9={key:k,client:d.client,text:d.text,file:d.file,original:d.same?d.text:(d.original??d.text),seq:draftIntake9.seq+1};
  go('orders',{ordersPage:'new'});$('#newText9')?.focus();return
 }
 const o=clone(d.order),original=orderById7(o.id);
 if(o.id&&!copy&&(original?.plan||!original||d.base!==draftRev12(original))){
  return askInline('Заказ с тех пор изменился. Открыть правки как отдельный заказ?','Открыть копию',()=>restoreDraft12(k,true))
 }
 if(original&&!copy)o.stage=original.stage;
 if(copy){o.id='';o.stage='draft';delete o.sourceSlack;d={...d,base:'',order:o}}
 if(![...o.locationIds,...o.requirements.flatMap(r=>[r.siteId,...r.preferredIds||[],...r.excludedIds||[]]).filter(Boolean)].every(findLoc))return toast('Проверьте недостающие площадки в базе локаций.');
 restoring12=true;
 try{
  blankIntake9();
  go('orders',o.id?{orderId:o.id}:{ordersPage:'new'});
  ordOpenForm(o,null,d.mode,{resume12:d});
  refreshRecent12()
 }finally{restoring12=false}
}
function removeDraft12(k){
 const d=draftBy12(k);if(!d)return;
 askInline('Удалить черновик из недавних? Сохранённые заказы останутся в реестре.','Удалить черновик',()=>{
  if(fly==='order'&&edit?.draftId12===k){
   clearTimeout(recentTimer12);recentTimer12=null;
   if(edit.fromLanding)blankIntake9();
   closeFloat()
  }
  if(draftIntake9.key===k)blankIntake9();
  const ok=updateDraft12(null,k);
  if(!fly)render();toast(ok?'Черновик удалён':'Изменения только в этой вкладке.')
 })
}
function leaveEditor12(next,park=false){
 const current=edit;
 const close=()=>{
  clearTimeout(recentTimer12);recentTimer12=null;
  if(current.fromLanding)blankIntake9();
  closeFloat();
  if(next)next();
  else render();
 };
 const save=()=>{
  if(edit!==current)return;
  updateLive7();
  if(!writeForm12(true))return;
  close();toast('Черновик сохранён в «Недавних»')
 };
 if(park)return save();
 if(!inForm)return close();
 if(next&&writeForm12()){close();return}
 askInline('Закрыть конструктор? Несохранённые правки будут потеряны.','Не сохранять',()=>{
  if(edit!==current)return;
  if(edit.draftId12)updateDraft12(edit.prior12||null,edit.draftId12);
  close()
 },'discard',{label:'Сохранить черновик',action:save})
}
function flushDraft12(){
 clearTimeout(recentTimer12);recentTimer12=null;
 if(fly==='order'&&inForm)writeForm12();
 else if(!fly&&intakeShown9()&&$('#launch9'))writeIntake12()
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('pagehide',flushDraft12);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushDraft12()});

