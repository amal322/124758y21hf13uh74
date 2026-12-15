// The order overview, parser workspace and original attachment/message are
// independent. In particular, correcting a Slack request never changes its source.
function openBuilderBrief12(v,source=null){
 const sourceSlack=v.sourceSlack||source?.id||'',filename=v.briefFile||source?.file||'';
 const uploaded=source?.fromLanding&&filename&&typeof draftIntake9!=='undefined'&&draftIntake9.file===filename?draftIntake9.original:undefined;
 const original=v.briefText??source?.original??uploaded??source?.text??'';
 const message=sourceSlack&&[...offline8,...messages8].find(m=>m.id===sourceSlack);
 const channel12=sourceSlack?String(v.briefChannel||message?.channel||'').slice(0,160):'';
 return {sourceSlack,filename,channel12,overview12:v.briefDoc?.overview,
  origin12:sourceSlack||filename?original:undefined,brief:v.briefInput??v.briefText??source?.text??''}
}
function builderBriefFields12(ed){
 const working=ed.brief??'',briefText=ed.origin12??working;
 const briefDoc=ed.overview12===undefined?ed.initial?.briefDoc:{...ed.initial?.briefDoc,overview:ed.overview12};
 return {briefText,...(briefDoc?{briefDoc}:{}),...(briefText!==working?{briefInput:working}:{}),
  ...(ed.filename?{briefFile:ed.filename}:{}),...(ed.sourceSlack&&ed.channel12?{briefChannel:ed.channel12}:{})}
}
function briefContext12(o){
 if(!o.sourceSlack)return o.briefFile?'<span class="briefFile12 clip" title="'+esc(o.briefFile)+'">'+ico('paperclip',13)+esc(o.briefFile)+'</span>':'';
 const [team,channel,ts]=o.sourceSlack.split(':'),url=slackHref8(o.sourceSlack);
 const title=o.briefChannel||(team!=='FILE'?channel:'');
 const day=+ts>0&&+ts<3e10?dt(new Date(+ts*1000).toISOString().slice(0,10)):'';
 const label=['Slack',title?'#'+title.replace(/^#+/,''):'',day].filter(Boolean).join(' · ');
 const text='<span class="clip">'+esc(label)+'</span>';
 return url?'<a class="briefSlack12" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" title="Открыть сообщение в Slack">'+text+ico('arrow-up-right',13)+'</a>':'<span class="briefSlack12">'+text+'</span>'
}
function briefStrip12(o,opened,original=false){
 const overview=pageValues9(o).overview,hasSource=!!o.briefText?.trim();
 const open=opened??!!(overview.trim()||hasSource),source=open&&original&&hasSource;
 const heading=ico(open?'chevron-down':'chevron-right',14)+ico('file-text',14)+(open||overview.trim()||hasSource?'Бриф заказа':'Добавить бриф');
 const toggle=btn('ordLiveBriefPanel12','',heading,'briefToggle12','','aria-expanded="'+open+'" aria-controls="briefContent12"');
 const switcher=hasSource?btn('ordLiveBriefSource12','',source?'К брифу':'Исходник','briefSwitch12','','aria-pressed="'+source+'"'):'';
 const preview=!open&&overview?'<span class="briefPeek12 clip">'+esc(overview.slice(0,160))+'</span>':'';
 const body=source?'<pre tabindex="0" aria-label="Исходный запрос">'+esc(o.briefText)+'</pre>':
  '<textarea id="briefOverview12" rows="2" maxlength="'+pageLimit9+'" aria-label="Бриф заказа" placeholder="Что нужно собрать и какие условия важны для клиента?">\n'+esc(overview)+'</textarea>';
 return '<div class="briefHead12">'+toggle+preview+'<div class="spacer"></div>'+briefContext12(o)+switcher+'</div>'+
  '<div id="briefContent12" '+(open?'':'hidden')+'>'+(open?body:'')+'</div>'
}
function refreshBrief12(){
 const el=$('#briefBar12');if(!el||fly!=='order')return;
 if(edit.seeSource12===undefined&&edit.sourceSlack&&edit.overview12===undefined&&edit.origin12?.length>pageLimit9)edit.seeSource12=true;
 const o={...builderBriefFields12(edit),sourceSlack:edit.sourceSlack,note:$('[name=onote]',menu)?.value||''};
 el.innerHTML=briefStrip12(o,edit.openBrief12,edit.seeSource12)
}
function briefEditor8(){
 return '<div class="paste8"><div class="title8"><h3>Требования клиента</h3><div class="spacer"></div>'+
  '<label class="btn fileLabel8">'+ico('paperclip',14)+'Выбрать файл<input id="file8" type="file" accept="'+briefAccept8+'"></label></div>'+
  '<div class="drop8"><textarea rows="8" id="briefText8" maxlength="100000" aria-label="Текст заказа" placeholder="Вставьте запрос или перетащите сюда файл&#10;&#10;Например&#10;Клиент — название компании&#10;Ремонт авто — 80 ч&#10;Перетяжка мебели — 40 ч">'+esc(edit.brief)+'</textarea>'+
  '<small id="attachment8">'+(edit.filename?esc(edit.filename):edit.sourceSlack?'Копия для разбора. Исходное сообщение Slack сохранится.':'PDF с текстом, DOCX, XLSX, CSV, TSV, TXT, MD или JSON · до 8 МБ')+'</small></div>'+
  '<div class="actions8">'+btn('ordLiveBriefLocal','',ico('scan-text',14)+'Разобрать локально',integr8.llm?'btn':'btn violet')+
  btn('ordLiveBriefModel','',ico('sparkles',14)+'Разобрать через LLM',integr8.llm?'btn violet':'btn')+'</div>'+
  '<p class="hint7">'+(integr8.llm?'При выборе LLM текст выше и категории отправятся в OpenAI.':'Локальный разбор работает без сети. Для LLM откройте «Подключения» в главном меню слева.')+'</p>'+
  '<div role="status" class="parseNote8"></div><div id="parsed8"></div></div>'
}
function intakeInput8(x){
 if(x.id==='briefOverview12'&&fly==='order'){
  edit.overview12=x.value;edit.openBrief12=true;inForm=true;clearCheck5();return
 }
 if(x.name==='onote'&&fly==='order'&&edit.overview12===undefined)refreshBrief12();
 if(x.id==='briefText8'&&fly==='order'){
  edit.brief=x.value;edit.parsed=null;edit.seq=(edit.seq||0)+1;inForm=true;
  $('.parseNote8').textContent='';$('#attachment8').textContent=[edit.filename,number(x.value.length)+' символов',edit.origin12!==undefined?'Оригинал сохранится отдельно':''].filter(Boolean).join(' · ');
  showParsed8();refreshBrief12()
 }
 if(x.id==='inboxSearch8')renderInbox8()
}
function noteBrief8(text){
 const note=$('.parseNote8');if(note)note.textContent=text
}
function showParsed8(){
 const box=$('#parsed8');if(!box)return;
 const p=edit.parsed;
 if(!p){box.innerHTML='';return}
 const rows=p.requirements.map(r=>'<div class="parsedRow8"><span>'+esc(shortReq8(r))+'</span><b>'+(r.hours==null?'Уточнить часы':hr7(r.hours))+'</b></div>').join('');
 const title=[p.client,p.due?dt(p.due):'',p.totalHours?hr7(p.totalHours):''].filter(Boolean).join(' · ');
 const actions=edit.applied?btn('ordLiveMode','calc','Проверить подбор'+ico('arrow-right',14),'btn violet')+btn('ordLiveMode','cat','Добавить категории','txt'):
  (p.requirements.length?btn('ordLiveBriefAppend','','Добавить строки','btn violet'):'')+btn('ordLiveBriefReplace','','Заменить поля и строки','btn');
 box.innerHTML='<div class="parsedHeader8">'+esc(edit.applied?'Поля заполнены · проверьте заказ':'Результат разбора')+'</div>'+
 (title?'<p>'+esc(title)+'</p>':'')+rows+p.warnings.map(m=>'<p class="warnText8">'+esc(m)+'</p>').join('')+
 '<div class="actions8">'+actions+'</div>'
}
function applyParsed8(p,append=false){
 const form=$('#modal'),e=form.elements,rows=$('#ordReqs');
 const prior=append?orderFields8().requirements:[];
 const keys=new Set(prior.map(ordKey)),next=p.requirements.filter(r=>!keys.has(ordKey(r)));
 if(append&&!next.length){noteBrief8('Эти требования уже есть в заказе.');return}
 if(next.length+prior.length>TAX.length){noteBrief8('Разделите заказ на части. В одном заказе до '+TAX.length+' требований.');return}
 if(!append){
  for(const [field,value] of Object.entries({oclient:e.oclient.value.trim()||p.client,odue:p.due,ocountry:p.country,ocity:p.city,omax:p.maxRate,olimit:p.siteLimit,operdevice:p.hoursPerDevice,onote:p.note,ototal:p.totalHours})){
   e[field].value=value??''
  }
  $$('.ordSites input[type=checkbox]',form).forEach(c=>c.checked=false);
  $('.settingsDemand8',form).open=!!(p.country||p.city||p.maxRate!=null||p.siteLimit||p.hoursPerDevice);
  if(p.note)$('[name=onote]',form).closest('details').open=true;
  rows.innerHTML='';
  e.omethod.value=p.totalHours&&next.some(r=>r.hours==null)?'equal':'manual'
 }else{
  e.ototal.value='';e.omethod.value='manual'
 }
 rows.insertAdjacentHTML('beforeend',next.map(r=>ordRow(r,-1,r.hours!=null)).join(''));
 edit.parsed=p;edit.applied=true;inForm=true;ordRefresh();showParsed8();refreshBrief12();
 noteBrief8(append?(next.length+' добавлено. Пропущено повторов — '+(p.requirements.length-next.length)+'.'):'')
}
async function briefAct8(a){
 if(a==='ordLiveBriefPanel12'||a==='ordLiveBriefSource12'){
  const showSource=a==='ordLiveBriefSource12';
  edit.openBrief12=showSource||$('#briefContent12').hidden;
  edit.seeSource12=showSource&&!edit.seeSource12;
  refreshBrief12();
  ($('#briefContent12 pre')||$('#briefOverview12')||$('.briefToggle12'))?.focus({preventScroll:true});return
 }
 if(a==='ordLiveBriefAppend')return applyParsed8(edit.parsed,true);
 if(a==='ordLiveBriefReplace'){
  if(!edit.parsed)return;
  const draft=edit,data=edit.parsed;
  return askInline('Заменить требования и поля текущего черновика?', 'Заменить',()=>{if(edit===draft)applyParsed8(data,false)})
 }
 const useModel=a==='ordLiveBriefModel',text=edit.brief.trim();
 if(!text)return noteBrief8('Вставьте текст или выберите файл.');
 if(useModel&&!integr8.llm)return noteBrief8('Подключите модель в разделе «Подключения» слева. Для работы без ключа выберите локальный разбор.');
 const draft=edit,seq=edit.seq=(edit.seq||0)+1;
 const current=()=>fly==='order'&&edit===draft&&seq===draft.seq;
 edit.parsed=null;showParsed8();
 noteBrief8(useModel?'Разбираем запрос через LLM…':'Читаем требования…');
 try{
  const p=useModel?normalizeBrief8((await api8('parse',{text})).result):parseBrief8(text);
  if(!current())return;
  const chosen=$('#modal').elements.oclient.value.trim();
  if(chosen&&p.client&&customerKey9(chosen)!==customerKey9(p.client))p.warnings.unshift('В тексте указан другой клиент — '+p.client+'. Оставили выбранную компанию. Проверьте поле «Клиент».');
  edit.parsed=p;edit.applied=false;
  const existing=orderFields8();
  const occupied=!!(existing.id||existing.requirements.length||existing.due||existing.note||existing.maxRate!=null||existing.hoursPerDevice||existing.siteLimit||existing.country||existing.city||existing.locationIds.length||$('#modal').elements.ototal.value);
  if(!occupied)applyParsed8(p,false);
  noteBrief8(useModel?'Разобрано через LLM.':'Разобрано локально.');showParsed8()
 }catch(err){if(current())noteBrief8(err.message||'Не удалось разобрать файл.')}
}
async function readIntakeFile8(x,dropFile=null){
 const file=dropFile||x.files?.[0];if(!file)return;x.value='';
 if(x.id==='slackFile8')return loadSlackFile8(file);
 if(fly!=='order'||edit.mode!=='brief')return;
 const current=edit,seq=edit.seq=(edit.seq||0)+1;
 noteBrief8('Читаем файл…');
 try{
  const text=await readBriefFile8(file);
  if(edit!==current||edit.seq!==seq)return;
  edit.filename=file.name;edit.brief=text;inForm=true;edit.parsed=null;scheduleDraft12();
  if(!edit.sourceSlack)edit.origin12=text;
  edit.seeSource12=false;refreshBrief12();
  if(!$('#briefText8'))return;
  $('#briefText8').value=text;$('#attachment8').textContent=file.name+' · '+number(text.length)+' символов';
  noteBrief8('Файл прочитан. Выберите способ разбора.');showParsed8()
 }catch(err){if(edit===current&&edit.seq===seq)noteBrief8(err.message||'Не удалось прочитать файл.')}
}
for(const event8 of ['dragover','dragleave','drop'])document.addEventListener(event8,e=>{
 const box=e.target.closest?.('.drop8');if(!box)return;
 e.preventDefault();box.classList.toggle('over8',event8==='dragover');
 if(event8==='drop')readIntakeFile8($('#file8'),e.dataTransfer.files?.[0])
})

const integr8={auto10:false,models:{},available:false,connected:false,llm:false,channels:[],errors:[],model:'gpt-5.4-mini',days:7,
 telegram:false,telegramBot:'',telegramPaired:[],telegramError:'',telegramQueue:0,telegramPending:0,telegramLastSync:0};
let messages8=[],offline8=[],page8=0,more8=false,busy8=false,syncTimer8,filterInbox8='',apiErr8='',statusStamp8='';
const slackIcon8=()=>ico('hash',15);
const trainingLocked8=()=>typeof trainingMode16==='function'&&trainingMode16();
const localMode8=()=>!trainingLocked8()&&(onCloud23||typeof location!=='undefined'&&location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname));
function ordersNav8(){
 return btn('ordGetPage','slack',slackIcon8()+'Входящие Slack<span id="incoming8" class="nc">'+(messages8.length+offline8.length||'')+'</span>','navline '+(f.ordersPage==='slack'?'sel':''))
}
