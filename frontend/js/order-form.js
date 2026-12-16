function ordOpenForm(o,brief=null,mode='cat',source=null){
 if(o?.plan)return;
 const v=o||{id:'',name:'',requirements:brief&&(brief.l1||brief.topic)?[brief]:[],country:'',city:'',maxRate:null,note:'',locationIds:[]};
 const siteRows=db.locs.slice().filter(l=>l.status!=='red'||v.locationIds.includes(l.id)).sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(l=>
    '<label class="transfer"><input type="checkbox" name="osite" value="'+esc(l.id)+'" '+(v.locationIds.includes(l.id)?'checked':'')+'>'+dotStatus(l.status)+'<span class="clip">'+esc(l.name)+'<small>'+esc([statusNames[l.status],countryName(l.country),l.city,aname(l.agent)].join(' · '))+'</small></span></label>').join('');
 const num=(name,val,label,zero=false)=>field(label,inp(name,val??'','Без лимита','type="number" min="'+(zero?'0':'0.01')+'" max="1000000" step="0.01"'));
 const total=brief?.hours||'';
 const form='<div class="formgrid orderForm7">'+field('Клиент',clientControl9(v.client||source?.client||''),'whole7')+
    '<div id="customerNote9" class="whole7" hidden></div>'+custOutlet10(v.client||source?.client||'')+
    field('Владелец заказа',ownerControl9(v.owner||''))+
    field('Срок сдачи',inp('odue',v.due,'','type="date" max="9999-12-31"'))+'</div>'+
    '<div class="formblock chooseDemand8"><div class="sectitle">Что нужно снять<span id="nreq8"></span></div>'+
    '<div class="split8">'+field('Объём заказа, ч',inp('ototal',total,'Всего часов','type="number" min="0.01" max="103000000" step="0.01"'))+
    field('Распределение',sel('omethod',[['equal','Поровну'],['capacity','По вместимости'],['manual','Вручную']],o?.requirements?.length?'manual':'equal'))+'</div>'+
    '<div id="splitNote8" class="splitNote8" aria-live="polite"></div>'+
    '<div id="ordReqs">'+v.requirements.map((r,i)=>ordRow(r,i)).join('')+'</div>'+
    '<div class="rowTools8">'+btn('ordAdd','',ico('plus',13)+'Вручную','txt link','Добавить требование')+btn('ordLiveMean','','Заполнить средним','txt','Заполнить пустые строки средним числом часов')+btn('ordLiveClearLocks','','Снять фиксацию','txt')+'</div></div>'+
    '<details class="settingsDemand8" '+([v.country,v.city,v.siteLimit,v.hoursPerDevice,v.locationIds.length].some(Boolean)||v.maxRate!=null?'open':'')+'><summary>Ограничения</summary><div class="formgrid">'+
    field('Страна',sel('ocountry',countryChoices,v.country,'Все страны'))+
    field('Город',inp('ocity',v.city,'Все города','maxlength="90" list="ordTowns"')+'<datalist id="ordTowns"></datalist>')+
    num('omax',v.maxRate,'Макс. ставка, $/ч',true)+num('olimit',v.siteLimit,'Лимит на локацию, ч')+
    num('operdevice',v.hoursPerDevice,'Часов на устройство')+'<span class="hint7 deviceHint7">За весь заказ. Учитывает вместимость площадки.</span>'+
    '</div>'+(siteRows?'<details class="ordSites" '+(v.locationIds.length?'open':'')+'><summary>Выбрать локации для всего заказа <span class="qty" id="ordSelected"></span></summary><p class="muted">Оставьте пустым для подбора по всему реестру.</p>'+inp('osearch','','Название, агент или город','type="search" id="pickSearch"')+'<div class="transferList">'+siteRows+'<p class="muted" id="noSites11" hidden>По выбранным условиям локаций нет.</p></div></details>':'')+'</details>'+
    '<details '+(v.note?'open':'')+'><summary>Комментарий для команды</summary><textarea aria-label="Комментарий для команды" name="onote" rows="2" maxlength="1600" placeholder="Дополнительные пожелания клиента">'+esc(v.note)+'</textarea></details>';
 modal('order',v.id?'Изменить заказ':'Новый заказ',form,v.id?'Сохранить':'Создать заказ',true);
 edit={id:v.id,initial:v,mode,query:'',l1:'',all:false,...openBuilderBrief12(v,source),fromLanding:!!source?.fromLanding,initialClient:source?.client||'',mobile:false};
 const pane=$('.window>.pane');
 pane.insertAdjacentHTML('afterend','<div class="pane" id="preview7">'+header('Конструктор',null,null,'<span class="tally" id="qty8"></span>'+btn('ordLiveMobile','','К заказу'+ico('arrow-right',14),'btn violet mobileOnly8'))+
 '<div class="bar deskTabs8"></div><div id="briefBar12"></div><div id="digest8"></div><div id="deskTools8"></div><section class="bodyScroll board7" id="live7"></section></div>');
 $('.dbody',menu).insertAdjacentHTML('afterend','<div id="mobilePlan7" aria-live="polite"></div>');
 $('.dhead',menu).insertAdjacentHTML('afterend',btn('ordLiveMobile','',ico('arrow-left',14)+'Конструктор и подбор','mobileOnly8 txt link'));
 deskMode8(mode);ordRefresh();
 if(mode==='brief'||!v.requirements.length)builderMobile8(true);
 if(source){if(source.data)applyParsed8(source.data,false);inForm=!!(source.text||source.data)}
 openDraftSetup12(o,source);
}
function endEdit7(){clearTimeout(previewTimer7);$('#preview7')?.remove();$('.window')?.classList.remove('pickMobile8')}
function ordRefresh(){
 const c=$('[name="ocountry"]',menu).value;
 $('#ordTowns',menu).innerHTML=opts(uniq(db.locs.filter(l=>!c||l.country===c).map(l=>l.city)).sort());
 orderSiteSearch11();
 const n=$$('[name="osite"]:checked',menu).length,selection=$('#ordSelected',menu);
 if(selection)selection.textContent=n?'· '+n:'';
 $('[data-act="ordAdd"]',menu).disabled=$$('.ordReq',menu).length>=TAX.length;
 updateLive7()
}
function orderChange(x){
 if(x.name==='ol1')$('[name="ol2"]',x.closest('.ordReq')).innerHTML=ordChildOpts(x.value);
 if(x.name==='ol2'&&x.value!==''){
   const row=x.closest('.ordReq'),parent=$('[name="ol1"]',row);
   if(!parent.value){const selected=x.value;parent.value=TAX[selected][0];x.innerHTML=ordChildOpts(parent.value,selected)}
 }
 if(x.name==='ocountry'||x.id==='buildCountry11')return setOrderCountry11(x.value);
 if(x.name==='osite')ordRefresh();
 else if(['ol1','ol2','omethod'].includes(x.name))updateLive7();
 if(x.id==='facet8'){edit.l1=x.value;updateLive7()}
 if(x.id==='allCats8'){edit.all=x.checked;updateLive7()}
}
let previewTimer7;
function orderInput7(x){

 if(fly!=='order')return;
 if(x.id==='deskSearch8'){edit.query=x.value;updateLive7();return}
 if(!menu.contains(x)||!['ohours','ototal','otopic','ocity','omax','olimit','operdevice'].includes(x.name))return;
 if(x.name==='ohours')freeze8(x.closest('.ordReq'),!!x.value);
 clearTimeout(previewTimer7);previewTimer7=setTimeout(updateLive7,80)
}
function readOrder7(d){
 const requirements=$$('.ordReq',menu).map(row=>{
   const sub=$('[name="ol2"]',row).value;
   const r=exactReq7({l1:$('[name="ol1"]',row).value,l2:sub===''?null:Number(sub),topic:$('[name="otopic"]',row)?.value?.trim()||'',hours:Number($('[name="ohours"]',row).value)});
   if(row.dataset?.site)r.siteId=row.dataset.site;
   const source=edit.initial?.requirements[row.dataset?.original];
   if(source&&ordKey(source)===ordKey(r)){r.preferredIds=source.preferredIds||[];r.excludedIds=source.excludedIds||[]}
   return r
 });
 const locationIds=$$('[name="osite"]:checked',menu).map(x=>x.value);
 const nullable=x=>x==null||x===''?null:Number(x);
 return {id:edit.id||'',name:revisedTitle29(orderById7(edit.id),d.oclient,requirements),client:customerName9(d.oclient),owner:ownerName9(d.oowner),...builderBriefFields12(edit),
    stage:edit.initial?.stage||orderById7(edit.id)?.stage||'draft',due:d.odue||'',
    country:d.ocountry,city:d.ocity,maxRate:nullable(d.omax),siteLimit:nullable(d.olimit),hoursPerDevice:nullable(d.operdevice),note:d.onote,locationIds,requirements,
    ...(edit.sourceSlack?{sourceSlack:edit.sourceSlack}:{})}
}
function orderSubmit(d){
 if(fly==='order'&&$('#live7'))updateLive7();
 const o=readOrder7(d);
 if(o.id){
  const current=orderById7(o.id);
  if(!current||current.plan||edit.base12&&edit.base12!==draftRev12(current))return error('Заказ изменился или был удалён. Сохраните черновик и откройте его как копию.');
  o.stage=current.stage||'draft'
 }else o.id=id();
 if(typeof approvalFor16==='function'&&approvalFor16(o))return error('Перед изменением заказа откройте план и нажмите «Изменить план».');
 if(!o.client)return error('Укажите клиента.');
 if(!o.owner)return error('Укажите владельца заказа.');
 if(!o.requirements.length||o.requirements.some(r=>!r.l1&&!fold(r.topic)))return error('Укажите категорию L1 или материал и процесс.');
 if(edit.problem)return error(edit.problem);
 if(outsideCountry11(o).length)return error('Закреплённая локация находится за пределами страны заказа. Измените страну или снимите привязку.');
 if(o.city&&[...o.locationIds,...o.requirements.map(r=>r.siteId).filter(Boolean)].some(k=>fold(findLoc(k)?.city)!==fold(o.city)))return error('Город закреплённой локации не совпадает с городом заказа. Измените город или снимите привязку.');
 if(o.sourceSlack&&db.orders.some(x=>x.id!==o.id&&x.sourceSlack===o.sourceSlack))return error('Для этого сообщения уже есть заказ.');
 if(o.requirements.some(r=>r.siteId&&o.locationIds.length&&!o.locationIds.includes(r.siteId)))return error('Проверьте привязку локаций и общие ограничения.');
 if(new Set(o.requirements.map(ordKey)).size!==o.requirements.length)return error('Объедините часы в одинаковых требованиях или укажите разные процессы.');
 if(!orderValid(o))return error('Проверьте категории, объём часов, стоимость и лимиты.');
 const c=ensureCustomer9(o.client);
 if(!c)return error('Проверьте название клиента.');
 o.client=c.name;o.clientId=c.id;o.name=revisedTitle29(orderById7(o.id),c.name,o.requirements);
 finishDraft12();
 if(edit.fromLanding)blankIntake9();
 const index=db.orders.findIndex(x=>x.id===o.id);
 if(index>=0&&db.orders[index].clientId!==o.clientId)unlinkContracts10(o.id);
 if(index>=0)db.orders.splice(index,1);
 db.orders.unshift(o);
 orderCommit7(o,index<0?'Заказ создан':'Заказ обновлён',[o.client,ordHours(o),ordRegion(o)].filter(Boolean).join(' · '));
 go('orders',{orderId:o.id});
 toast(storable?(index<0?'Заказ создан':'Заказ обновлён'):'Изменения только в этой вкладке. Скачайте копию данных.');
}

function orderMeta9(o,planning=false){
 const info=(icon,x,cls='')=>'<span class="'+cls+'">'+ico(icon,14)+esc(x)+'</span>';
 const late=o.due&&o.due<day()&&(!o.plan||lifeTotals8(o).remaining>0);
 const client=!planning&&o.clientId?btn('custOpen',o.clientId,ico('building-2',14)+'<span class="clip" translate="no">'+esc(o.client)+'</span>','txt metaLink9','Клиент · '+o.client):
  o.client?info('building-2',o.client):'';
 const source=planning?(o.sourceSlack?'<span>'+slackIcon8()+'Из Slack</span>':''):sourceTag8(o);
 return '<div class="meta7 orderMeta9">'+stageControl8(o,planning)+client+
 (o.due?info('calendar-days','До '+dt(o.due),late?'late7':''):'')+info('map-pin',ordRegion(o))+
 (o.maxRate!=null?info('dollar-sign','До '+ordUSD(o.maxRate)+'/ч'):'')+
 (o.locationIds.length?info('list-filter','Выбрано '+sites(o.locationIds.length)):'')+source+'</div>'
}
function orderDetail7(o){
 const plan=orderPlan7(o);
 const actions=ib('ordExport',o.id,'download','Выгрузить подбор в CSV')+
 (o.plan?'':btn('ordEdit',o.id,ico('pencil',14)+'<span>Изменить</span>','txt','Изменить заказ'))+
 ib('ordDuplicate',o.id,'copy','Создать копию заказа','',15)+ib('ordDelete',o.id,'trash-2','Удалить заказ' ,'',15);
 const pending=db.drafts12?.find(d=>d.order?.id===o.id);
 return orderFrame10(o,'details',actions)+'<section class="bodyScroll board7">'+orderMeta9(o)+(typeof feasPanel15==='function'?feasPanel15(o,plan):'')+
 (pending?'<p class="note7">Есть черновик правок. '+btn('resumeDraft12',pending.id,'Продолжить редактирование','txt link')+'</p>':'')+(o.note?'<p class="note7" translate="no">'+esc(o.note)+'</p>':'')+
 planHead7(o,plan)+requirementFilter10(plan)+'<div id="oLines10">'+orderLines10(o,plan)+'</div></section>'
}
function reqName7(r){
 return [r.siteId?findLoc(r.siteId)?.name:'',r.l1?r.l1+(r.l2==null?'':' / '+TAX[r.l2][1]):'',r.topic?'«'+r.topic+'»':''].filter(Boolean).join(' · ')
}
function resources7(o,p){
 const locs=new Map;
 for(const line of p.lines)for(const m of line.matches){
  if(!m.hours)continue;
  const l=m.loc,row=locs.get(l.id)||{l,h:0,usd:0};
  row.h+=Math.round(m.hours*100);row.usd+=Math.round(m.cost*100);locs.set(l.id,row)
 }
 const entries=[...locs.values()];
 const devices=h=>Math.ceil(h/Math.round(o.hoursPerDevice*100));
 const joint=[];
 if(entries.length)for(const other of db.orders){
   if(other.id===o.id||other.stage!=='active')continue;
   const shared=uniq(orderPlan7(other).lines.flatMap(line=>line.matches.filter(m=>m.hours&&locs.has(m.loc.id)).map(m=>m.loc.name)));
   if(shared.length)joint.push('<p class="overlap7">'+ico('calendar-clock',14)+'<span>В расчёте заказа «'+esc(other.name)+'» также есть '+esc(shared.join(', '))+'. Проверьте даты до выезда.</span></p>')
 }
 const n=o.hoursPerDevice?entries.reduce((s,x)=>s+devices(x.h),0):0;
 const limits=[o.siteLimit?'До '+hr7(o.siteLimit)+' на локацию':'Лимит часов на локацию не задан',o.hoursPerDevice?hr7(o.hoursPerDevice)+' на устройство за весь заказ':'Для расчёта устройств задайте часы на устройство'].join('. ')+'.';
 const info='<p>'+limits+'</p><p>Сначала идут площадки с прошлой съёмкой, проверенным правом на сбор и точным GPS. Внутри группы учитываются ручной приоритет и стоимость. Лимит площадки общий для всех требований.</p>'+
 '<p>Сценарий одного заказа по текущим данным. Устройства и площадки не бронируются. Срок сдачи не задаёт график съёмок.</p>';
 const table=!entries.length?'':'<div class="resTable7">'+entries.map(({l,h,usd})=>'<div><span>'+esc(l.name)+'<small>'+esc(aname(l.agent))+'</small></span><span>'+hr7(h/100)+'</span><span>'+(o.hoursPerDevice?devices(h)+' из '+number(l.cap)+' устр.':'До '+l.cap+' устр.')+'</span><span>'+ordUSD(usd/100)+'</span></div>').join('')+'</div>';
 return joint.join('')+'<details class="calc7"><summary>Расчёт и ресурсы'+(entries.length?' <span>· '+sites(entries.length)+(n?' · '+count(n,'устройство','устройства','устройств'):'')+'</span>':'')+'</summary>'+
 (p.hours>p.gap?'<p>Прямые затраты на сбор по ставкам L1 / L2 или базовой ставке. Основа '+ordUSD(p.readyCost)+', резерв '+ordUSD(p.reserveCost)+'. Логистика и прочие расходы не включены.</p>':'')+
 table+info+'</details>'
}
function planHead7(o,p){
 const picked7=(p.readyHours+p.reserveHours),cost=p.readyCost+p.reserveCost;
 const stat=(t,h,cls,sub='')=>'<div class="'+cls+'"><span>'+t+'</span><b>'+h+'</b>'+sub+'</div>';
 const pct=n=>(n*100/p.hours)+'%';
 return '<div class="stats7"><div class="figures7">'+stat('Заказ',hr7(p.hours),'total7')+stat('Основа',hr7(p.readyHours),p.readyHours?'main7':'')+
 stat('Резерв',hr7(p.reserveHours),p.reserveHours?'reserve7':'')+stat('Не хватает',hr7(p.gap),p.gap?'late7':'')+
 stat('Стоимость сбора',picked7?'≈ '+ordUSD(cost):'—','price7',picked7?'<small>'+ordUSD(cost/picked7)+'/ч · за '+hr7(picked7)+'</small>':'')+'</div>'+
 '<div class="meter7" role="img" aria-label="Основа '+hr7(p.readyHours)+', резерв '+hr7(p.reserveHours)+', не хватает '+hr7(p.gap)+'"><i style="width:'+pct(p.readyHours)+'"></i><i style="width:'+pct(p.reserveHours)+'"></i></div>'+
 (p.reserveHours?'<p class="warn7">'+ico('info',14)+'<span>Резерв требует проверки и включён в оценку стоимости.</span></p>':'')+
 (!o.siteLimit&&!o.hoursPerDevice&&picked7?'<p class="limitHint7">Объём на локацию не ограничен.</p>':'')+
 resources7(o,p)+'</div>'
}
function ordRequirement(o,r){
 const p=orderPlan7(o),l=p.lines.find(x=>x.r===r||ordKey(x.r)===ordKey(r));
 return l?lineView7(o,l,false):''
}
function noMatch7(o,r){
 if(o.maxRate!=null){
  const priced=orderMatches({...o,maxRate:null},r).filter(m=>m.rate!=null);
  if(priced.length)return 'Ставки по этому запросу начинаются от '+ordUSD(Math.min(...priced.map(m=>m.rate)))+'/ч. Лимит заказа — '+ordUSD(o.maxRate)+'/ч.'
 }
 if(o.locationIds.length&&orderMatches({...o,locationIds:[]},r).length)return 'Совпадения есть за пределами выбранного списка локаций.';
 if(o.city||o.country){
  const others=orderMatches({...o,city:'',country:''},r);
  if(others.length)return 'Есть совпадения в других городах — '+esc(uniq(others.map(m=>m.loc.city)).slice(0,4).join(', '))+'.'
 }
 if(r.excludedIds?.length&&orderMatches(o,{...r,excludedIds:[]}).length)return 'Все совпадения исключены вручную.';
 return 'Нет совпадений по этим условиям.'
}
function lineView7(o,line,live){
 const {r,index,matches}=line;
 const label=reqName7(r);
 const excluded=(r.excludedIds||[]).map(findLoc).filter(Boolean);
 const lead='<div class="lineHead7">'+ico('layers',15)+'<b>'+esc(label)+'</b><span class="spacer"></span><span>'+hr7(line.hours)+'</span>'+
 (line.gap?'<span class="late7">Не хватает '+hr7(line.gap)+'</span>':'')+'</div>';
 function group(bucket,name){
   const rows=matches.filter(m=>m.bucket===bucket);if(!rows.length)return '';
   const hours=bucket==='main'?line.readyHours:bucket==='reserve'?line.reserveHours:0;
   return '<div class="subTitle7 '+bucket+'">'+name+'<span>'+rows.length+'</span><span class="spacer"></span>'+
   (hours?'<em>'+hr7(hours)+' · '+ordUSD(bucket==='main'?line.readyCost:line.reserveCost)+'</em>':'')+'</div>'+
   rows.map(m=>candidate7(m,index,live,!!o.plan)).join('')
 }
 const no=matches.length?'':'<div class="ordMiss">'+noMatch7(o,r)+' '+(live||o.plan?'':btn('ordEdit',o.id,'Изменить условия','txt link'))+'</div>';
 return '<section class="line7">'+lead+(matches.length?group('main','Основные площадки')+group('reserve','Резерв')+
   group('idea','Смежные процессы и гипотезы')+group('blocked','Ограничения'):no)+
 (excluded.length?'<div class="skipped7"><span>Исключены вручную</span>'+excluded.map(l=>live||o.plan?'<span translate="no">'+esc(l.name)+'</span>':btn('ordUndo',JSON.stringify([index,l.id]),ico('undo-2',13)+esc(l.name),'txt','Вернуть · '+l.name)).join('')+'</div>':'')+'</section>'
}
function candidate7(m,index,live,locked=false){
 const l=m.loc,key=JSON.stringify([index,l.id]),eligible=['main','reserve'].includes(m.bucket);
 const name='<span class="locTitle7">'+dotStatus(l.status)+'<b translate="no">'+esc(l.name)+'</b></span>';
 const address=[l.city,aname(l.agent),typeof levelLabel9==='function'?levelLabel9(l):''].filter(Boolean).join(' · ');
 const place='<span class="site7">'+name+'<small>'+esc(address)+'</small>'+(!live&&l.address?'<small translate="no">'+esc(l.address)+'</small>':'')+modeBadge11(l,m.cat)+'</span>';
 const why='<span class="reason7">'+esc(TAX[m.cat]?.[1]||'Без категории')+ctxNote(m.hit)+workDetails12(m.work)+
 '<small>'+esc(m.ready?'Съёмка, право на сбор и GPS подтверждены':m.reasons.join(' · '))+'</small></span>';
 const pricing='<span class="amount7">'+(m.hours?'<b>'+hr7(m.hours)+'</b>':'—')+'<small>'+(m.limit!=null&&eligible?'лимит '+hr7(m.limit):l.cap+' устр.')+'</small></span>'+
 '<span class="amount7">'+(m.hours?'<b>'+ordUSD(m.cost)+'</b>':'—')+'<small>'+(m.rate==null?'Ставка не задана':ordUSD(m.rate)+'/ч')+'</small></span>';
 const controls=live||locked?'':'<div class="choose7">'+(eligible?ib('ordPrefer',key,m.preferred?'pin-off':'pin',(m.preferred?'Снять приоритет · ':'Дать приоритет · ')+l.name,m.preferred?'important7':'',15,'aria-pressed="'+m.preferred+'"'):'')+
 ib('ordExclude',key,'circle-minus','Исключить · '+l.name,'',15)+'</div>';
 return '<div class="candidate7"><div class="candidateBody7">'+place+why+pricing+'</div>'+controls+'</div>'
}

