/* Day fact from TF cards. One window turns the card readings of a day into
   hours per point, writes them to «Поле» WorldSense as measured facts and
   runs sync, which carries them to the order lines and finance.
   Rules (Amal, 17.12): up to 16.12 one hour is 22 GB, from 17.12 one hour is
   8.5 GB (devices updated). Cards are not wiped daily, so a day's volume is
   today's reading minus the last reading for that point. «Стройка» (ego
   cameras) keeps its own rate and its day volume is entered as it is.
   Readings are also kept in egox_ops_fin_settings (key cards.log), so the
   next day always has a base to subtract. */
const fact30={state:'idle',day:'',rows:[],ws:null,log:{},bot:[],error:'',paste:'',saved:''};
const factModes30=[['used','Занято на картах, ГБ'],['free256','Свободно, карты 256 ГБ'],['free512','Свободно, карты 512 ГБ'],['dayGb','Объём за день, ГБ'],['dayH','Часы за день']];
const factRate30=(d,loc)=>loc==='stroyka'?4.5:d<'2026-12-17'?22:8.5;
const factR30=(n,p=1)=>Math.round((Number(n)||0)*10**p)/10**p;
const factName30=id=>db.locs.find(l=>l.id===id)?.name||id;
// Numbers of a reading: «96,7 159 120», «512/400» (capacity/free), list
// numbering («1)», «2.»), card numbers («№3») and times are skipped.
function factNums30(text){
 const s=String(text||'').replace(/\d{1,2}:\d{2}/g,' ').replace(/[№#]\s*\d+/g,' ').replace(/(^|\s)\d{1,2}[.)](?=\s)/gm,' ').replace(/(\d),(\d)/g,'$1.$2');
 return [...s.matchAll(/(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?/g)].map(m=>m[2]!==undefined?{cap:Number(m[1]),free:Number(m[2])}:{v:Number(m[1])})
}
// The last reading of a point before the day: the card log first, then the
// last measured «Поле» entry (its stored reading, or hours × that day's rate);
// estimates are not readings and never serve as a base.
function factBase30(loc,day){
 const logDays=Object.keys(fact30.log[loc]||{}).filter(d=>d<day).sort(),ld=logDays.at(-1);
 const ws=(fact30.ws?.value?.days||[]).filter(x=>x.id===loc&&x.d<day&&x.meas&&(Number(x.vol??x.rep)||0)>0).sort((a,b)=>a.d.localeCompare(b.d)),w=ws.at(-1);
 if(ld&&(!w||ld>=w.d))return {gb:Number(fact30.log[loc][ld].gb)||0,from:ld};
 if(w)return {gb:Number(w.gb)>0?Number(w.gb):factR30((Number(w.vol??w.rep)||0)*factRate30(w.d,loc),1),from:w.d};
 return {gb:0,from:''}
}
function factCalc30(r){
 const rate=Number(r.rate)>0?Number(r.rate):factRate30(fact30.day,r.loc),nums=factNums30(r.text);
 const used=nums.map(n=>n.cap!==undefined?Math.max(0,n.cap-n.free):r.mode==='free256'?Math.max(0,256-n.v):r.mode==='free512'?Math.max(0,512-n.v):n.v);
 const total=factR30(used.reduce((a,b)=>a+b,0),1),cards=used.length===1&&Number(r.cards)>1?Number(r.cards):used.length,flags=[];
 const auto=r.loc?factBase30(r.loc,fact30.day):{gb:0,from:''};
 let base=r.fresh?0:r.base!==''&&r.base!=null?Number(r.base)||0:auto.gb,dayGb=0,hours=0;
 if(r.mode==='dayH'){hours=total;dayGb=factR30(total*rate,1)}
 else if(r.mode==='dayGb'){dayGb=total;hours=dayGb/rate}
 else{
  if(total&&total<base){flags.push('На картах меньше, чем в прошлый раз ('+number(factR30(base))+' ГБ): карты меняли — считаю всё как за день.');base=0}
  dayGb=total?factR30(total-base,1):0;hours=dayGb/rate
 }
 hours=factR30(hours,2);
 // Per device, or per card when fewer cards were read than devices worked: one card can't hold more than a day.
 const byCards=r.mode==='used'||r.mode.startsWith('free'),dev=Number(r.dev)||(byCards?cards:0),onCards=byCards&&cards&&cards<dev?cards:dev,perDev=onCards?factR30(hours/onCards,1):0;
 if(perDev>9)flags.push(number(perDev)+' ч на '+(onCards<dev?'карту ('+cards+' карт из '+dev+' устр.)':'устройство')+' — за один день столько не снять: похоже, на картах прошлые дни. Укажите, сколько было на картах до этого.');
 if(!r.fresh&&(r.mode==='used'||r.mode.startsWith('free'))&&total&&!auto.from&&(r.base===''||r.base==null))flags.push('Прошлых показаний нет — весь объём считаю за этот день.');
 return {rate,total,cards,base,auto,dayGb,hours,dev,perDev,flags}
}
function factRowsFor30(day){
 const days=fact30.ws?.value?.days||[],rows=new Map();
 const add=(loc,extra={})=>{if(!loc)return;const r=rows.get(loc)||{loc,mode:loc==='stroyka'?'dayGb':'used',text:'',base:'',rate:'',dev:'',fresh:false,st:'',en:''};rows.set(loc,Object.assign(r,extra))};
 // What «Поле» already holds for the day: shown as entered, so it can be corrected.
 for(const x of days.filter(x=>x.d===day&&(Number(x.vol??x.rep)||0)>0)){
  const log=fact30.log[x.id]?.[day];
  add(x.id,{saved:true,...(log?{mode:log.mode||'used',text:log.text??String(log.gb),dev:x.dev||'',base:log.base??'',st:x.st||'',en:x.en||''}:{mode:'dayH',text:String(factR30(x.vol??x.rep,2)),dev:x.dev||'',st:x.st||'',en:x.en||''})})
 }
 // Points of the last shooting day before it, empty: today's route is usually the same.
 const prev=uniq(days.map(x=>x.d).filter(d=>d<day)).sort().at(-1);
 for(const x of days.filter(x=>x.d===prev))if(!rows.has(x.id))add(x.id,{dev:x.dev||''});
 return [...rows.values()]
}
// Card volumes operators entered in the bot for the day, one entry per point
// (several operators at one point are added up). They fill empty rows; a row
// already written to «Поле» only shows the bot's figure next to it.
function factBotAgg30(){
 const by=new Map;
 for(const r of fact30.bot||[]){
  const loc=botLoc29(r.name);if(!loc)continue;
  const gb=botNum29(r.cardsGb)||botNum29(r.vol_gb),a=by.get(loc)||{loc,gb:0,cards:0,dev:0,st:'',en:'',names:[]};
  a.gb=factR30(a.gb+gb,1);a.cards+=Number(r.cards)||0;a.dev=Math.max(a.dev,Number(r.devices)||0,Number(r.max_devices)||0);
  const st=botTime29(r.started),en=botTime29(r.ended);if(st&&(!a.st||st<a.st))a.st=st;if(en&&en>a.en)a.en=en;a.names.push(r.name);by.set(loc,a)
 }
 return by
}
function factFromBot30(){
 for(const a of factBotAgg30().values()){
  let r=fact30.rows.find(x=>x.loc===a.loc);
  if(!r){if(!a.gb&&!a.dev)continue;r={loc:a.loc,mode:'used',text:'',base:'',rate:'',dev:'',fresh:false,st:'',en:''};fact30.rows.push(r)}
  r.botGb=a.gb;r.botCards=a.cards;r.botName=a.names.sort((x,y)=>x.length-y.length)[0];
  if(!r.st)r.st=a.st;if(!r.en)r.en=a.en;if(a.dev&&(!r.dev||!r.saved))r.dev=String(a.dev);
  if(!r.saved&&!r.text&&a.gb&&a.loc!=='stroyka'){r.text=String(a.gb);r.mode='used';r.cards=a.cards;r.src='bot'}
 }
}
// Tomorrow's plan for the bot from the day's points, in the leader's format.
function factPlan30(){
 const next=new Date(Date.parse(fact30.day+'T12:00:00Z')+864e5),dm=String(next.getUTCDate()).padStart(2,'0')+'/'+String(next.getUTCMonth()+1).padStart(2,'0');
 const lines=fact30.rows.filter(r=>r.loc&&Number(r.dev)>0).map(r=>(r.botName||factName30(r.loc).replace(/\s*[·(].*$/,''))+' '+Number(r.dev)+' '+(r.st&&r.st<'12:00'?r.st:'08:00'));
 return 'План: '+dm+'\n'+lines.join('\n')
}
// Telegram's share sheet: pick @egox_field_bot and send, the bot reads it as the leader's plan.
function factTg30(text){window.open('https://t.me/share/url?url='+encodeURIComponent(text),'_blank','noopener')}
async function factLoad30(day){
 fact30.state='loading';fact30.error='';factPaint30();
 try{
  const [ws,own,bot]=await Promise.all([cloudRpc23('egox_ops_ws_get',{p_keys:['ws3:field']}),cloudRpc23('egox_ops_fin_get',{}),cloudFn23('bot/days?from='+day).catch(()=>null)]);
  fact30.ws=ws['ws3:field'];fact30.log=own.settings?.['cards.log']||{};
  if(!Object.keys(bot29.map||{}).length)bot29.map=own.settings?.['bot.map']||{};
  fact30.bot=(bot?.rows||[]).filter(r=>r.day===day);
  fact30.day=day;fact30.rows=factRowsFor30(day);factFromBot30();fact30.state='ready'
 }catch(e){fact30.state='error';fact30.error=e.message}
}
// prefill: {loc, mode, text, dev} from the bot window.
async function factOpen30(d,prefill){
 if(!onCloud23||cloudUser23?.role!=='owner')return toast('Факт дня вносят владельцы.');
 modal('fact30','Факт дня по картам','<div id="fact30Body"></div>','',true);
 await factLoad30(d||day());
 if(prefill?.loc){
  const r=fact30.rows.find(x=>x.loc===prefill.loc);
  if(r)Object.assign(r,prefill);else fact30.rows.unshift({mode:'used',text:'',base:'',rate:'',dev:'',fresh:false,st:'',en:'',...prefill})
 }
 factPaint30()
}
// A pasted message: a line naming a point starts its block, numbers below
// (or after a colon) are its cards. «свободно» switches the block to free space.
function factParse30(text){
 let cur=null,hit=0;
 for(const raw of String(text||'').split(/\r?\n/)){
  const line=raw.trim();if(!line)continue;
  const [head,...rest]=line.split(':'),letters=(head.match(/\p{L}/gu)||[]).length>=3;
  const loc=letters?botGuess29(head):'';
  if(loc){
   cur=fact30.rows.find(r=>r.loc===loc);
   if(!cur){cur={loc,mode:loc==='stroyka'?'dayGb':'used',text:'',base:'',rate:'',dev:'',fresh:false,st:'',en:''};fact30.rows.push(cur)}
   cur.text='';hit++;
   const dev=head.match(/(\d+)\s*(?:устр|шт|чел|девайс)/i);if(dev)cur.dev=dev[1];
   if(/своб/i.test(line))cur.mode=/512/.test(line)?'free512':'free256';
   if(rest.length)cur.text=rest.join(':').trim();
   continue
  }
  if(!cur)continue;
  if(/своб/i.test(line)){cur.mode=/512/.test(line)?'free512':'free256';continue}
  if(letters)continue;
  cur.text=(cur.text?cur.text+' ':'')+line
 }
 return hit
}
function factReport30(){
 const rows=fact30.rows.map(r=>({r,c:factCalc30(r)})).filter(x=>x.c.hours>0);
 const dev=rows.reduce((a,x)=>a+x.c.dev,0),total=factR30(rows.reduce((a,x)=>a+x.c.hours,0),1);
 return 'Факт '+dt(fact30.day).slice(0,5)+'\nУстройств в работе: '+dev+'\n'+
  rows.sort((a,b)=>b.c.hours-a.c.hours).map(x=>factName30(x.r.loc).replace(/\s*[·(].*$/,'')+' — '+number(factR30(x.c.hours,1))+' ч'+(x.c.dev?' ('+x.c.dev+' устр.)':'')).join('\n')+
  '\nИтого: '+number(total)+' ч'
}
function factCells30(i){
 const r=fact30.rows[i],c=factCalc30(r),set=(k,v)=>{const el=document.getElementById('fact30-'+i+'-'+k);if(el)el.innerHTML=v};
 set('cards',c.cards?String(c.cards):'—');
 set('total',r.mode==='dayH'?'—':c.total?number(c.total):'—');
 set('day',c.dayGb?number(c.dayGb):'—');
 set('hours',c.hours?number(factR30(c.hours,1)):'0');
 set('per',c.perDev?number(c.perDev):'—');
 const row=document.getElementById('fact30-'+i+'-hours')?.closest('.fact30Row');if(row)row.classList.toggle('fact30Bad',c.perDev>12);
 set('flags',c.flags.map(f=>'<span class="late7">'+esc(f)+'</span>').join('<br>'));
 const base=document.querySelector('[data-fact30="'+i+':base"]');
 if(base)base.placeholder=c.auto.from?number(c.auto.gb)+' ('+dt(c.auto.from).slice(0,5)+')':'0';
 const sum=document.getElementById('fact30Sum');if(sum)sum.textContent=factTotals30();
 const rep=document.getElementById('fact30Report');if(rep&&!rep.dataset.edited)rep.value=factReport30();
 const plan=document.getElementById('fact30Plan');if(plan&&!plan.dataset.edited)plan.value=factPlan30()
}
function factTotals30(){
 const c=fact30.rows.map(factCalc30),h=factR30(c.reduce((a,x)=>a+x.hours,0),1),dev=c.filter(x=>x.hours>0).reduce((a,x)=>a+x.dev,0);
 return 'Итого за '+dt(fact30.day).slice(0,5)+': '+number(h)+' ч · '+dev+' устройств · ставка '+number(factRate30(fact30.day,''))+' ГБ = 1 ч'
}
function factPaint30(){
 const box=document.getElementById('fact30Body');if(!box)return;
 if(fact30.state==='loading'){box.innerHTML='<p class="bodytext">Читаю «Поле» и прошлые показания карт…</p>';return}
 if(fact30.state==='error'){box.innerHTML='<p class="bodytext late7">'+esc(fact30.error)+'</p>'+btn('fact30Reload','','Повторить','btn');return}
 const locOpts=v=>db.locs.slice().sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(l=>'<option value="'+esc(l.id)+'"'+(l.id===v?' selected':'')+'>'+esc(l.name)+'</option>').join('');
 const modeOpts=v=>factModes30.map(([k,t])=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+t+'</option>').join('');
 box.innerHTML=
  '<div class="fact30Top"><label>День <input type="date" value="'+esc(fact30.day)+'" data-fact30="day" aria-label="День факта"></label>'+
  '<span class="bodytext">До 16.12 — 22 ГБ = 1 ч, с 17.12 — 8,5 ГБ = 1 ч, Стройка — 4,5 ГБ. Карты не стирают каждый день, поэтому за день = сейчас на картах − прошлые показания.</span></div>'+
  '<details class="fact30Paste"'+(fact30.rows.some(r=>r.text)?'':' open')+'><summary>Вставить сообщение с картами</summary>'+
  '<textarea id="fact30Paste" rows="6" aria-label="Сообщение с объёмами карт" placeholder="Пекарня: 96,7 159 120 …&#10;Мойка (свободно, 512)&#10;207 274 151">'+esc(fact30.paste)+'</textarea>'+
  btn('fact30Parse','','Разобрать по точкам','btn')+'</details>'+
  '<div class="fact30List">'+fact30.rows.map((r,i)=>'<div class="fact30Row">'+
   '<div class="fact30Head"><select data-fact30="'+i+':loc" aria-label="Точка">'+locOpts(r.loc)+'</select>'+btn('fact30Del',String(i),ico('x',14),'ib','Убрать точку')+'</div>'+
   (r.saved||r.src||r.botGb?'<div class="fact30Tag">'+[r.saved?'уже в «Поле»':'',r.src==='bot'?'из бота':'',r.botGb&&r.src!=='bot'?'в боте '+number(r.botGb)+' ГБ':'',r.botCards?r.botCards+' карт в боте':''].filter(Boolean).join(' · ')+'</div>':'')+
   '<div class="fact30In"><select data-fact30="'+i+':mode" aria-label="Что прислали">'+modeOpts(r.mode)+'</select>'+
   '<textarea rows="2" data-fact30="'+i+':text" aria-label="Показания карт" placeholder="Числа через пробел: 210 198 205 или 512/400">'+esc(r.text)+'</textarea></div>'+
   '<div class="fact30Nums">'+
    '<span>Карт <b id="fact30-'+i+'-cards"></b></span><span>На картах <b id="fact30-'+i+'-total"></b> ГБ</span>'+
    (r.mode==='used'||r.mode.startsWith('free')?'<label>Было <input inputmode="decimal" value="'+esc(r.base??'')+'" data-fact30="'+i+':base" aria-label="Было на картах, ГБ"> ГБ</label><label class="fact30Fresh"><input type="checkbox" data-fact30="'+i+':fresh"'+(r.fresh?' checked':'')+'>новые карты</label>':'')+
    '<span>За день <b id="fact30-'+i+'-day"></b> ГБ</span>'+
    '<label><input inputmode="decimal" value="'+esc(r.rate||'')+'" placeholder="'+number(factRate30(fact30.day,r.loc))+'" data-fact30="'+i+':rate" aria-label="ГБ на час"> ГБ = 1 ч</label>'+
    '<label>Устр. <input inputmode="numeric" value="'+esc(r.dev||'')+'" data-fact30="'+i+':dev" aria-label="Устройств"></label>'+
   '</div>'+
   '<div class="fact30Out"><span id="fact30-'+i+'-hours"></span> ч · <span id="fact30-'+i+'-per"></span> ч на устройство (или карту)</div>'+
   '<div class="fact30Flags" id="fact30-'+i+'-flags"></div></div>').join('')+'</div>'+
  '<div class="fact30Add"><select id="fact30AddLoc" aria-label="Добавить точку"><option value="">+ точка</option>'+locOpts('')+'</select>'+btn('fact30Add','','Добавить','btn')+'</div>'+
  '<p class="fact30Sum" id="fact30Sum"></p>'+
  btn('fact30Save','','Записать в «Поле» и пересчитать заказ','btn primary')+
  (fact30.saved?'<p class="bodytext" role="status">'+esc(fact30.saved)+'</p>':'')+
  '<h3 class="bot29H">План на завтра для бота</h3><p class="bodytext">Собран из точек дня. Поправьте и нажмите «Отправить боту»: откроется Telegram, выберите @egox_field_bot. В 19:00 бот разошлёт план операторам.</p>'+
  '<textarea id="fact30Plan" class="bot29Plan" rows="6" aria-label="План на завтра для бота">'+esc(factPlan30())+'</textarea>'+btn('fact30Tg','','Отправить боту','btn primary')+btn('fact30PlanCopy','','Скопировать план','btn')+
  '<h3 class="bot29H">Отчёт за день</h3><textarea id="fact30Report" class="bot29Plan" rows="8" aria-label="Отчёт за день"></textarea>'+btn('fact30Copy','','Скопировать отчёт','btn');
 fact30.rows.forEach((_,i)=>factCells30(i));
 const rep=document.getElementById('fact30Report');if(rep)rep.value=factReport30();
 document.getElementById('fact30Sum').textContent=factTotals30()
}
async function factSave30(){
 const work=fact30.rows.map(r=>({r,c:factCalc30(r)})).filter(x=>x.r.loc&&x.c.hours>0);
 if(!work.length)return toast('Нет точек с часами.');
 // Over 12 h per device in one day is impossible: the cards hold earlier days.
 const bad=work.filter(x=>x.c.perDev>12);
 if(bad.length)return toast('Не записал: '+bad.map(x=>factName30(x.r.loc)+' — '+number(x.c.perDev)+' ч на карту или устройство').join(', ')+'. Укажите, сколько было на картах до этого дня.');
 const day=fact30.day,who=cloudUser23?.name||cloudUser23?.email||'владелец';
 try{
  for(let attempt=0;attempt<3;attempt++){
   const ws=(await cloudRpc23('egox_ops_ws_get',{p_keys:['ws3:field']}))['ws3:field'],field=clone(ws.value);
   const missing=work.filter(x=>!(field.locs||[]).some(l=>l.id===x.r.loc));
   if(missing.length)throw Error('Точек '+missing.map(x=>'«'+factName30(x.r.loc)+'»').join(', ')+' ещё нет в WorldSense. Сначала синхронизируйте.');
   const ids=new Set(work.map(x=>x.r.loc)),old=(field.days||[]).filter(x=>x.d===day&&ids.has(x.id));
   field.days=(field.days||[]).filter(x=>!(x.d===day&&ids.has(x.id)));
   for(const {r,c} of work){
    const prev=old.find(x=>x.id===r.loc)||{},order=field.locs.find(l=>l.id===r.loc)?.order||'50k';
    field.days.push({d:day,id:r.loc,op:who,st:r.st||prev.st||'',en:r.en||prev.en||'',dev:c.dev,hs:[],rep:c.hours,vol:c.hours,est:false,meas:true,eve:false,resp:false,photo:prev.photo||false,order,
     gb:r.mode==='dayGb'||r.mode==='dayH'?undefined:c.total,gbd:c.dayGb,rate:c.rate,cards:c.cards||undefined});
   }
   try{await cloudRpc23('egox_ops_ws_put',{p_key:'ws3:field',p_hash:ws.hash,p_value:field});break}
   catch(e){if(e.status!==409||attempt===2)throw e}
  }
  const own=await cloudRpc23('egox_ops_fin_get',{}),log=clone(own.settings?.['cards.log']||{});
  for(const {r,c} of work){
   log[r.loc]??={};
   log[r.loc][day]={gb:r.mode==='dayGb'||r.mode==='dayH'?c.dayGb:c.total,gbd:c.dayGb,base:r.fresh?0:(r.base===''||r.base==null?null:Number(r.base)),cards:c.cards,rate:c.rate,mode:r.mode,text:r.text,hours:c.hours,at:new Date().toISOString(),by:who}
  }
  await cloudRpc23('egox_ops_fin_set',{p_key:'cards.log',p_value:log});
  const total=factR30(work.reduce((a,x)=>a+x.c.hours,0),1);
  fact30.saved='Записано за '+dt(day).slice(0,5)+': '+work.length+' точек, '+number(total)+' ч. Заказ пересчитывается.';
  toast(fact30.saved);
  await factLoad30(day);factPaint30();
  if(typeof wsSync24==='function')await wsSync24({auto:true});
  fact30.saved='Записано за '+dt(day).slice(0,5)+': '+work.length+' точек, '+number(total)+' ч. '+(sync24.state==='error'?'Синхронизация: '+sync24.error:'Заказ 50k и финансы обновлены.');
  factPaint30()
 }catch(e){toast(e.message)}
}
async function factAct30(a,k){
 if(a==='fact30Open')return factOpen30();
 if(a==='fact30Reload')return factLoad30(fact30.day||day()).then(factPaint30);
 if(a==='fact30Parse'){
  fact30.paste=document.getElementById('fact30Paste')?.value||'';
  const n=factParse30(fact30.paste);factPaint30();
  return toast(n?'Разобрано точек: '+n+'. Проверьте показания и «Было».':'Не нашёл названий точек. Пишите точку отдельной строкой: «Пекарня: 96,7 159 …».')
 }
 if(a==='fact30Add'){
  const loc=document.getElementById('fact30AddLoc')?.value;if(!loc)return;
  if(!fact30.rows.some(r=>r.loc===loc))fact30.rows.push({loc,mode:loc==='stroyka'?'dayGb':'used',text:'',base:'',rate:'',dev:'',fresh:false,st:'',en:''});
  return factPaint30()
 }
 if(a==='fact30Del'){fact30.rows.splice(Number(k),1);return factPaint30()}
 if(a==='fact30Save')return factSave30();
 if(a==='fact30Tg')return factTg30(document.getElementById('fact30Plan')?.value||factPlan30());
 if(a==='fact30PlanCopy'){
  const t=document.getElementById('fact30Plan')?.value||'';
  try{await navigator.clipboard.writeText(t);return toast('План скопирован.')}catch{document.getElementById('fact30Plan')?.select();return toast('Выделите текст и скопируйте.')}
 }
 if(a==='fact30Copy'){
  const t=document.getElementById('fact30Report')?.value||'';
  try{await navigator.clipboard.writeText(t);toast('Отчёт скопирован.')}catch{document.getElementById('fact30Report')?.select();toast('Выделите текст и скопируйте.')}
 }
}
function factInput30(e){
 const key=e.target?.dataset?.fact30;
 if(key===undefined){if(e.target?.id==='fact30Report'||e.target?.id==='fact30Plan')e.target.dataset.edited='1';return}
 if(key==='day'){if(e.type==='change'&&e.target.value)factLoad30(e.target.value).then(factPaint30);return}
 const [i,f]=key.split(':'),r=fact30.rows[Number(i)];if(!r)return;
 r[f]=f==='fresh'?e.target.checked:e.target.value;
 if(f==='text'){r.src='';r.cards=''}
 if(f==='mode'||f==='loc'||f==='fresh'){if(e.type==='change')factPaint30();return}
 factCells30(Number(i))
}
document.addEventListener('input',factInput30);
document.addEventListener('change',e=>{const k=e.target?.dataset?.fact30;if(k==='day'||/:(mode|loc|fresh)$/.test(k||''))factInput30(e)});
